import { db } from "@/db/store";
import { getDb, hasDb } from "@/db/client";
import { enrollments, learningProgress, employees } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { fail, ok } from "@/lib/api/http";
import { requireAuth } from "@/lib/auth/rbac";

export async function POST(request: Request) {
  const session = await requireAuth();
  if (!session) return fail("UNAUTHENTICATED", "Sign in required.", 401);
  const employee = db.resolveEmployeeForSession(session);
  const employeeId = employee?.id || session.employeeId || session.id;
  const body = await request.json();
  const courseId = String(body.courseId ?? "");
  const percent = Number(body.percent ?? 0);
  const moduleKey = String(body.moduleKey ?? "default");
  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey) : undefined;
  if (!courseId) return fail("VALIDATION_ERROR", "courseId is required.", 422);

  const row = db.addProgress({
    id: `prg-${Date.now()}`,
    employeeId: employeeId,
    courseId,
    moduleKey,
    percent,
    timeSpentMinutes: Number(body.timeSpentMinutes ?? 0),
    completed: percent >= 100,
    idempotencyKey,
  });

  // Persist directly to MySQL
  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      let actualEmpId = employeeId;
      const [empRecord] = await mysqlDb
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.userId, employeeId))
        .limit(1);

      if (empRecord?.id) actualEmpId = empRecord.id;

      const [enrRecord] = await mysqlDb
        .select()
        .from(enrollments)
        .where(
          and(
            eq(enrollments.employeeId, actualEmpId),
            eq(enrollments.courseId, courseId)
          )
        )
        .limit(1);

      if (enrRecord) {
        if (percent >= 100) {
          await mysqlDb
            .update(enrollments)
            .set({ status: "COMPLETED", completedAt: new Date() })
            .where(eq(enrollments.id, enrRecord.id));
        }

        await mysqlDb
          .insert(learningProgress)
          .values({
            id: `lp_${enrRecord.id}`,
            enrollmentId: enrRecord.id,
            completionPercent: percent,
            lastAccessedAt: new Date(),
          })
          .onDuplicateKeyUpdate({
            set: {
              completionPercent: percent,
              lastAccessedAt: new Date(),
            },
          });
      }
    } catch (err) {
      console.error("Failed to persist learning progress to MySQL:", err);
    }
  }

  return ok(row);
}

export async function GET() {
  const session = await requireAuth();
  if (!session) return fail("UNAUTHENTICATED", "Sign in required.", 401);
  const employee = db.resolveEmployeeForSession(session);
  const employeeId = employee?.id || session.employeeId || session.id;
  return ok(db.listProgress(employeeId));
}
