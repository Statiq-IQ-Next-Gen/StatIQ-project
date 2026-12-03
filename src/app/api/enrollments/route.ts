import { db } from "@/db/store";
import { getDb, hasDb } from "@/db/client";
import { courses as coursesTable, enrollments as enrollmentsTable, learningProgress } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { fail, ok } from "@/lib/api/http";
import { getSession } from "@/lib/auth/session";
import { getIGOTProvider } from "@/lib/integrations/igot";
import { mapMySqlCourseRowToDomain, resolveMySqlEmployeeIdByUserId } from "@/lib/courses/mysql-catalogue";

export async function GET() {
  const session = await getSession();
  if (!session) return ok({ enrollments: [], enrolledCourseIds: [] });

  if (hasDb()) {
    const empId = await resolveMySqlEmployeeIdByUserId(session.id);
    if (!empId) return ok({ enrollments: [], enrolledCourseIds: [] });
    const mysqlDb = getDb();
    const rows = await mysqlDb
      .select({
        id: enrollmentsTable.id,
        employeeId: enrollmentsTable.employeeId,
        courseId: enrollmentsTable.courseId,
        status: enrollmentsTable.status,
        enrolledAt: enrollmentsTable.enrolledAt,
        completedAt: enrollmentsTable.completedAt,
        progressPercent: learningProgress.completionPercent,
        learningHours: learningProgress.learningHours,
      })
      .from(enrollmentsTable)
      .leftJoin(learningProgress, eq(learningProgress.enrollmentId, enrollmentsTable.id))
      .where(eq(enrollmentsTable.employeeId, empId))
      .limit(1000);
    return ok({
      enrollments: rows.map((row) => ({
        id: row.id,
        employeeId: row.employeeId,
        courseId: row.courseId,
        status: row.status.toLowerCase(),
        progressPercent: row.progressPercent ?? 0,
        learningHours: Number(row.learningHours ?? 0) || 0,
        enrolledAt: row.enrolledAt.toISOString(),
        completedAt: row.completedAt?.toISOString(),
      })),
      enrolledCourseIds: rows.map((row) => row.courseId),
    });
  }

  const employee = db.resolveEmployeeForSession(session);
  const enrollments = employee ? db.listEnrollments(employee.id) : [];
  return ok({
    enrollments,
    enrolledCourseIds: enrollments.map((e) => e.courseId),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in required.", 401);

  const body = await request.json();
  const courseId = String(body.courseId ?? "");
  const batchId: string | undefined = body.batchId ? String(body.batchId) : undefined;
  if (!courseId) return fail("VALIDATION_ERROR", "courseId is required.", 422);

  if (hasDb()) {
    const mysqlDb = getDb();
    const actualEmpId = await resolveMySqlEmployeeIdByUserId(session.id);
    if (!actualEmpId) return fail("RESOURCE_NOT_FOUND", "Learner profile not linked.", 404);

    const [courseRow] = await mysqlDb
      .select()
      .from(coursesTable)
      .where(eq(coursesTable.id, courseId))
      .limit(1);
    if (!courseRow) return fail("RESOURCE_NOT_FOUND", "Course not found.", 404);
    const domainCourse = mapMySqlCourseRowToDomain(courseRow);

    const [existingEnr] = await mysqlDb
      .select()
      .from(enrollmentsTable)
      .where(and(eq(enrollmentsTable.employeeId, actualEmpId), eq(enrollmentsTable.courseId, courseRow.id)))
      .limit(1);
    if (existingEnr) {
      return ok({
        enrollment: {
          id: existingEnr.id,
          employeeId: existingEnr.employeeId,
          courseId: existingEnr.courseId,
          status: existingEnr.status.toLowerCase(),
          enrolledAt: existingEnr.enrolledAt.toISOString(),
        },
        course: domainCourse,
        alreadyEnrolled: true,
        ...(batchId ? { batchId } : {}),
      });
    }

    if (domainCourse.provider === "igot" && batchId) {
      try {
        const provider = getIGOTProvider();
        await provider.enrollCourse(session.id, domainCourse.externalId ?? courseId, batchId);
      } catch {
        // Non-blocking fallback
      }
    }

    const enrollmentId = randomUUID();
    const now = new Date();
    await mysqlDb.transaction(async (tx) => {
      await tx.insert(enrollmentsTable).values({
        id: enrollmentId,
        employeeId: actualEmpId,
        courseId: courseRow.id,
        status: "IN_PROGRESS",
        enrolledAt: now,
      });
      await tx.insert(learningProgress).values({
        id: `lp_${enrollmentId}`.slice(0, 36),
        enrollmentId,
        completionPercent: 5,
        learningHours: "0.00",
        lastAccessedAt: now,
      });
    });

    return ok({
      enrollment: {
        id: enrollmentId,
        employeeId: actualEmpId,
        courseId: courseRow.id,
        status: "in_progress",
        progressPercent: 5,
        learningHours: 0,
        enrolledAt: now.toISOString(),
      },
      course: domainCourse,
      ...(batchId ? { batchId } : {}),
    });
  }

  const employee = db.resolveEmployeeForSession(session);
  const employeeId = employee?.id || session.employeeId || session.id;
  const course = db.getCourse(courseId);
  if (!course) return fail("RESOURCE_NOT_FOUND", "Course not found.", 404);

  // Check if already enrolled in memory store
  const existing = db.listEnrollments(employeeId).find((e) => e.courseId === course.id);
  if (existing) {
    return ok({
      enrollment: existing,
      course,
      alreadyEnrolled: true,
      ...(batchId ? { batchId } : {}),
    });
  }

  if (course.provider === "igot" && batchId) {
    try {
      const provider = getIGOTProvider();
      const sunbirdCourseId = course.externalId ?? courseId;
      await provider.enrollCourse(session.id, sunbirdCourseId, batchId);
    } catch {
      // Non-blocking fallback
    }
  }

  const enrollment = db.addEnrollment({
    id: `enr-${Date.now()}`,
    employeeId: employeeId,
    courseId: course.id,
    status: "in_progress",
    progressPercent: 5,
    learningHours: 0,
    enrolledAt: new Date().toISOString(),
  });

  db.addNotification({
    id: `ntf-${Date.now()}`,
    userId: session.id,
    type: "course",
    title: "Enrolled",
    body: `You enrolled in ${course.title}`,
    read: false,
    createdAt: new Date().toISOString(),
  });

  return ok({
    enrollment,
    course,
    ...(batchId ? { batchId } : {}),
  });
}
