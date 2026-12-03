import { randomUUID } from "crypto";
import { db } from "@/db/store";
import { getDb, hasDb } from "@/db/client";
import { courses, enrollments, learningProgress } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { fail, ok } from "@/lib/api/http";
import { requireAuth } from "@/lib/auth/rbac";
import { resolveMySqlEmployeeIdByUserId } from "@/lib/courses/mysql-catalogue";

export async function POST(request: Request) {
  const session = await requireAuth();
  if (!session) return fail("UNAUTHENTICATED", "Sign in required.", 401);

  const body = await request.json();
  const courseId = String(body.courseId ?? "");
  const percent = Math.max(0, Math.min(100, Math.round(Number(body.percent ?? 0) || 0)));
  const moduleKey = String(body.moduleKey ?? "default");
  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey) : undefined;
  const timeSpentMinutes = Math.max(0, Number(body.timeSpentMinutes ?? 0) || 0);
  if (!courseId) return fail("VALIDATION_ERROR", "courseId is required.", 422);

  if (hasDb()) {
    const mysqlDb = getDb();
    const actualEmpId = await resolveMySqlEmployeeIdByUserId(session.id);
    if (!actualEmpId) return fail("RESOURCE_NOT_FOUND", "Learner profile not linked.", 404);

    const [courseRecord] = await mysqlDb
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1);
    if (!courseRecord) return fail("RESOURCE_NOT_FOUND", "Course not found.", 404);

    const now = new Date();
    const nextStatus = percent >= 100 ? "COMPLETED" : "IN_PROGRESS";

    await mysqlDb.transaction(async (tx) => {
      let [enrRecord] = await tx
        .select()
        .from(enrollments)
        .where(and(eq(enrollments.employeeId, actualEmpId), eq(enrollments.courseId, courseId)))
        .limit(1);

      if (!enrRecord) {
        const newEnrollmentId = randomUUID();
        await tx.insert(enrollments).values({
          id: newEnrollmentId,
          employeeId: actualEmpId,
          courseId,
          status: nextStatus,
          enrolledAt: now,
          ...(percent >= 100 ? { completedAt: now } : {}),
        });
        [enrRecord] = await tx
          .select()
          .from(enrollments)
          .where(eq(enrollments.id, newEnrollmentId))
          .limit(1);
      } else {
        await tx
          .update(enrollments)
          .set({
            status: nextStatus,
            ...(percent >= 100 ? { completedAt: enrRecord.completedAt ?? now } : {}),
          })
          .where(eq(enrollments.id, enrRecord.id));
      }

      if (enrRecord) {
        const addHours = Number((timeSpentMinutes / 60).toFixed(2));
        const [existingProgress] = await tx
          .select({ learningHours: learningProgress.learningHours })
          .from(learningProgress)
          .where(eq(learningProgress.enrollmentId, enrRecord.id))
          .limit(1);
        const totalHours = ((Number(existingProgress?.learningHours ?? 0) || 0) + addHours).toFixed(2);

        await tx
          .insert(learningProgress)
          .values({
            id: `lp_${enrRecord.id}`.slice(0, 36),
            enrollmentId: enrRecord.id,
            completionPercent: percent,
            learningHours: totalHours,
            lastAccessedAt: now,
          })
          .onDuplicateKeyUpdate({
            set: {
              completionPercent: percent,
              learningHours: totalHours,
              lastAccessedAt: now,
            },
          });
      }
    });

    return ok({
      id: `prg-${actualEmpId}-${courseId}`,
      employeeId: actualEmpId,
      courseId,
      moduleKey,
      percent,
      timeSpentMinutes,
      completed: percent >= 100,
      idempotencyKey,
    });
  }

  const employee = db.resolveEmployeeForSession(session);
  const employeeId = employee?.id || session.employeeId || session.id;
  const row = db.addProgress({
    id: `prg-${Date.now()}`,
    employeeId,
    courseId,
    moduleKey,
    percent,
    timeSpentMinutes,
    completed: percent >= 100,
    idempotencyKey,
  });

  return ok(row);
}

export async function GET() {
  const session = await requireAuth();
  if (!session) return fail("UNAUTHENTICATED", "Sign in required.", 401);

  if (hasDb()) {
    const mysqlDb = getDb();
    const actualEmpId = await resolveMySqlEmployeeIdByUserId(session.id);
    if (!actualEmpId) return ok([]);
    const rows = await mysqlDb
      .select({
        enrollmentId: enrollments.id,
        courseId: enrollments.courseId,
        status: enrollments.status,
        percent: learningProgress.completionPercent,
        learningHours: learningProgress.learningHours,
      })
      .from(enrollments)
      .leftJoin(learningProgress, eq(learningProgress.enrollmentId, enrollments.id))
      .where(eq(enrollments.employeeId, actualEmpId))
      .limit(1000);
    return ok(
      rows.map((row) => ({
        id: row.enrollmentId,
        employeeId: actualEmpId,
        courseId: row.courseId,
        moduleKey: "default",
        percent: row.percent ?? (row.status === "COMPLETED" ? 100 : 0),
        timeSpentMinutes: Math.round((Number(row.learningHours ?? 0) || 0) * 60),
        completed: row.status === "COMPLETED" || (row.percent ?? 0) >= 100,
      })),
    );
  }

  const employee = db.resolveEmployeeForSession(session);
  const employeeId = employee?.id || session.employeeId || session.id;
  return ok(db.listProgress(employeeId));
}
