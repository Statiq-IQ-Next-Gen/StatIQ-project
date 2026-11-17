import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { parseAndValidateLearnersCsv } from "@/lib/services/cohort-service";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { getDb, hasDb } from "@/db/client";
import { cohortMembers, cohortActivityLogs, notifications } from "@/db/schema";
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

  try {
    const body = await request.json();
    const { csvData, action = "preview" } = body;

    if (!csvData || typeof csvData !== "string") {
      return NextResponse.json({ error: "csvData must be a valid CSV string" }, { status: 400 });
    }

    const currentMembers = db.listCohortMembers(cohortId);
    const existingIds = new Set(currentMembers.map((m) => m.employeeId));

    const result = parseAndValidateLearnersCsv(csvData, existingIds);

    // If action is preview, return validation result
    if (action === "preview") {
      return NextResponse.json({
        action: "preview",
        summary: result.summary,
        valid: result.valid,
        errors: result.errors,
      });
    }

    // Action is commit: Perform batch enrollment
    if (result.valid.length === 0) {
      return NextResponse.json(
        { error: "No valid learner records available to enroll." },
        { status: 400 }
      );
    }

    // Check capacity
    if (currentMembers.length + result.valid.length > cohort.capacity) {
      return NextResponse.json(
        {
          error: `Capacity exceeded. Available seats: ${Math.max(
            0,
            cohort.capacity - currentMembers.length
          )}, attempted import: ${result.valid.length}.`,
        },
        { status: 400 }
      );
    }

    const enrolledList: CohortMember[] = [];
    const nowIso = new Date().toISOString();

    for (const item of result.valid) {
      const emp = db.getEmployee(item.employeeId);
      if (!emp) continue;

      const snap = learnerSnapshot(emp);

      const memberRecord: CohortMember = {
        id: `cm-${cohortId}-${emp.id}`,
        cohortId,
        employeeId: emp.id,
        enrolledAt: nowIso,
        enrolledBy: session.id,
        status: "ACTIVE",
        completionPercent: 0,
        readinessScore: Math.round(snap.readiness),
        attendancePercent: 100,
      };

      db.addCohortMember(memberRecord);
      enrolledList.push(memberRecord);

      // Notification
      if (emp.userId) {
        db.addNotification({
          id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          userId: emp.userId,
          type: "COHORT_ENROLLED",
          title: `Bulk Enrolled in Cohort: ${cohort.name}`,
          body: `You have been added to Cohort "${cohort.name}" (${cohort.code}) via official batch import by ${session.name}.`,
          read: false,
          createdAt: nowIso,
        });
      }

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
          console.warn("MySQL bulk import member insert fallback:", err);
        }
      }
    }

    // Activity log
    db.addCohortActivityLog({
      id: `log-${Date.now().toString(36)}`,
      cohortId,
      action: "BULK_LEARNERS_IMPORTED",
      details: `Bulk imported & enrolled ${enrolledList.length} officer(s) from CSV by ${session.name}. (Matched ${result.summary.matchedExisting} existing accounts, ${result.summary.invalidRecords} invalid rows skipped)`,
      actorId: session.id,
      actorName: session.name,
      timestamp: nowIso,
    });

    return NextResponse.json({
      success: true,
      action: "commit",
      enrolledCount: enrolledList.length,
      summary: {
        ...result.summary,
        successfullyEnrolled: enrolledList.length,
      },
      errors: result.errors,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to import learners" }, { status: 500 });
  }
}
