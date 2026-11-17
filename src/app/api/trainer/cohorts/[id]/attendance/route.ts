import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import type { CohortAttendance } from "@/types/domain";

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
    const {
      sessionTitle,
      sessionDate = new Date().toISOString(),
      scheduleId,
      attendance = [], // Array of { employeeId, status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" }
    } = body;

    if (!sessionTitle || !sessionTitle.trim()) {
      return NextResponse.json({ error: "Session title is required" }, { status: 400 });
    }

    if (!Array.isArray(attendance) || attendance.length === 0) {
      return NextResponse.json({ error: "No attendance records provided" }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const recordsToSave: CohortAttendance[] = attendance.map((att) => ({
      id: `att-${cohortId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      cohortId,
      scheduleId,
      sessionTitle: sessionTitle.trim(),
      sessionDate: new Date(sessionDate).toISOString(),
      employeeId: att.employeeId,
      status: att.status || "PRESENT",
      recordedBy: session.id,
      recordedAt: nowIso,
    }));

    db.recordCohortAttendance(recordsToSave);

    // Recalculate attendance percent for each affected member
    const allCohortAttendance = db.listCohortAttendance(cohortId);
    const memberIds = new Set(attendance.map((a) => a.employeeId));

    for (const empId of memberIds) {
      const officerAtts = allCohortAttendance.filter((a) => a.employeeId === empId);
      if (officerAtts.length > 0) {
        const presentCount = officerAtts.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
        const percent = Math.round((presentCount / officerAtts.length) * 100);
        db.updateCohortMember(cohortId, empId, { attendancePercent: percent });
      }
    }

    // Activity log
    const presentTotal = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
    db.addCohortActivityLog({
      id: `log-${Date.now().toString(36)}`,
      cohortId,
      action: "ATTENDANCE_RECORDED",
      details: `Attendance marked for session '${sessionTitle}' (${presentTotal}/${attendance.length} present) by ${session.name}.`,
      actorId: session.id,
      actorName: session.name,
      timestamp: nowIso,
    });

    return NextResponse.json({
      success: true,
      recordedCount: recordsToSave.length,
      presentCount: presentTotal,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to record attendance" }, { status: 500 });
  }
}
