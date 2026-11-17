import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { getDb, hasDb } from "@/db/client";
import { cohortMembers, cohortActivityLogs, notifications } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import type { CohortMember } from "@/types/domain";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id: cohortId } = await params;
  const cohort = db.getCohort(cohortId);
  if (!cohort) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  if (cohort.status === "COMPLETED" || cohort.status === "ARCHIVED" || cohort.status === "CANCELLED") {
    return NextResponse.json(
      { error: `Cannot enroll learners into a ${cohort.status.toLowerCase()} cohort.` },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    // Support single employeeId or array of employeeIds
    const employeeIds: string[] = Array.isArray(body.employeeIds)
      ? body.employeeIds
      : body.employeeId
      ? [body.employeeId]
      : [];

    if (employeeIds.length === 0) {
      return NextResponse.json({ error: "No learners specified for enrollment" }, { status: 400 });
    }

    const currentMembers = db.listCohortMembers(cohortId);
    const existingIds = new Set(currentMembers.map((m) => m.employeeId));

    // Filter out already enrolled
    const newEmployeeIds = employeeIds.filter((empId) => !existingIds.has(empId));

    if (newEmployeeIds.length === 0) {
      return NextResponse.json(
        { error: "All selected officers are already enrolled in this cohort." },
        { status: 409 }
      );
    }

    // Check capacity
    if (currentMembers.length + newEmployeeIds.length > cohort.capacity) {
      return NextResponse.json(
        {
          error: `Capacity exceeded. Available seats: ${Math.max(
            0,
            cohort.capacity - currentMembers.length
          )}, requested: ${newEmployeeIds.length}.`,
        },
        { status: 400 }
      );
    }

    const enrolledList: CohortMember[] = [];
    const nowIso = new Date().toISOString();

    for (const empId of newEmployeeIds) {
      const emp = db.getEmployee(empId);
      if (!emp) continue;

      const snap = learnerSnapshot(emp);

      const memberRecord: CohortMember = {
        id: `cm-${cohortId}-${empId}`,
        cohortId,
        employeeId: empId,
        enrolledAt: nowIso,
        enrolledBy: session.id,
        status: "ACTIVE",
        completionPercent: 0,
        readinessScore: Math.round(snap.readiness),
        attendancePercent: 100,
      };

      db.addCohortMember(memberRecord);
      enrolledList.push(memberRecord);

      // In-app Notification for learner
      if (emp.userId) {
        db.addNotification({
          id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          userId: emp.userId,
          type: "COHORT_ENROLLED",
          title: `Enrolled in Training Cohort: ${cohort.name}`,
          body: `You have been officially enrolled into Cohort "${cohort.name}" (${cohort.code}). Training period: ${new Date(cohort.startDate).toLocaleDateString()} to ${new Date(cohort.endDate).toLocaleDateString()}.`,
          read: false,
          createdAt: nowIso,
        });
      }

      // MySQL insert if available
      if (hasDb()) {
        try {
          const mysqlDb = getDb();
          await mysqlDb.insert(cohortMembers).values({
            id: memberRecord.id,
            cohortId: memberRecord.cohortId,
            employeeId: memberRecord.employeeId,
            enrolledAt: new Date(memberRecord.enrolledAt),
            enrolledBy: memberRecord.enrolledBy,
            status: memberRecord.status,
            completionPercent: memberRecord.completionPercent,
            readinessScore: String(memberRecord.readinessScore),
            attendancePercent: memberRecord.attendancePercent,
          });
        } catch (err) {
          console.warn("MySQL insert cohort member non-blocking fallback:", err);
        }
      }
    }

    // Activity log
    db.addCohortActivityLog({
      id: `log-${Date.now().toString(36)}`,
      cohortId,
      action: "LEARNERS_ENROLLED",
      details: `Enrolled ${enrolledList.length} officer(s) into cohort by ${session.name}.`,
      actorId: session.id,
      actorName: session.name,
      timestamp: nowIso,
    });

    return NextResponse.json({
      success: true,
      enrolledCount: enrolledList.length,
      members: enrolledList,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to enroll learners" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id: cohortId } = await params;
  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId");

  if (!employeeId) {
    return NextResponse.json({ error: "Employee ID is required" }, { status: 400 });
  }

  const emp = db.getEmployee(employeeId);
  const removed = db.removeCohortMember(cohortId, employeeId);

  if (!removed) {
    return NextResponse.json({ error: "Learner was not enrolled in this cohort" }, { status: 404 });
  }

  db.addCohortActivityLog({
    id: `log-${Date.now().toString(36)}`,
    cohortId,
    action: "LEARNER_REMOVED",
    details: `Removed officer ${emp?.name || employeeId} from cohort by ${session.name}. (Learner account and progress preserved)`,
    actorId: session.id,
    actorName: session.name,
    timestamp: new Date().toISOString(),
  });

  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      await mysqlDb
        .delete(cohortMembers)
        .where(and(eq(cohortMembers.cohortId, cohortId), eq(cohortMembers.employeeId, employeeId)));
    } catch (err) {
      console.warn("MySQL remove cohort member fallback:", err);
    }
  }

  return NextResponse.json({
    success: true,
    message: `Learner ${emp?.name || employeeId} removed from cohort successfully`,
  });
}
