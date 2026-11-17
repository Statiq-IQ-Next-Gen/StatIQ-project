import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";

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
      assessmentId,
      windowStart,
      windowEnd,
      attemptLimit = 2,
    } = body;

    if (!assessmentId) {
      return NextResponse.json({ error: "Assessment ID is required" }, { status: 400 });
    }

    const asm = db.getAssessment(assessmentId);
    if (!asm) {
      return NextResponse.json({ error: "Assessment not found in catalog" }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const startIso = windowStart ? new Date(windowStart).toISOString() : new Date(Date.now() + 7 * 86400000).toISOString();
    const endIso = windowEnd ? new Date(windowEnd).toISOString() : new Date(new Date(startIso).getTime() + 24 * 3600000).toISOString();

    db.addCohortAssessment({
      id: `ca-${cohortId}-${assessmentId}`,
      cohortId,
      assessmentId,
      windowStart: startIso,
      windowEnd: endIso,
      attemptLimit: Number(attemptLimit) || 2,
      assignedAt: nowIso,
      assignedBy: session.id,
    });

    // Create schedule calendar event linked to cohort
    db.addSchedule({
      id: `sch-${Date.now().toString(36)}`,
      title: `Cohort Assessment Window: ${asm.title}`,
      description: `Mandatory benchmark assessment for Cohort "${cohort.name}". Standard Secure Mode enforced.`,
      eventType: "ASSESSMENT_WINDOW",
      startDate: startIso,
      endDate: endIso,
      assessmentId,
      cohortId,
      targetDepartment: cohort.departmentId ? db.getDepartment(cohort.departmentId)?.name : "Statistical Cadre",
      trainerId: session.id,
      venue: "Online Standard Secure Assessment Sandbox",
      status: "SCHEDULED",
      maxParticipants: cohort.capacity,
      createdAt: nowIso,
    });

    // Notify cohort members
    const members = db.listCohortMembers(cohortId);
    for (const m of members) {
      const emp = db.getEmployee(m.employeeId);
      if (emp?.userId) {
        db.addNotification({
          id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          userId: emp.userId,
          type: "ASSESSMENT_SCHEDULED",
          title: `Assessment Scheduled: ${asm.title}`,
          body: `An assessment has been scheduled for your cohort "${cohort.name}". Window opens: ${new Date(startIso).toLocaleDateString()}. Attempt limit: ${attemptLimit}.`,
          read: false,
          createdAt: nowIso,
        });
      }
    }

    db.addCohortActivityLog({
      id: `log-${Date.now().toString(36)}`,
      cohortId,
      action: "ASSESSMENT_SCHEDULED",
      details: `Scheduled benchmark assessment '${asm.title}' with window ${new Date(startIso).toLocaleDateString()} to ${new Date(endIso).toLocaleDateString()} by ${session.name}.`,
      actorId: session.id,
      actorName: session.name,
      timestamp: nowIso,
    });

    return NextResponse.json({ success: true, message: "Assessment assigned to cohort successfully" });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to assign assessment" }, { status: 500 });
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
  const assessmentId = searchParams.get("assessmentId");

  if (!assessmentId) {
    return NextResponse.json({ error: "Assessment ID is required" }, { status: 400 });
  }

  db.removeCohortAssessment(cohortId, assessmentId);

  db.addCohortActivityLog({
    id: `log-${Date.now().toString(36)}`,
    cohortId,
    action: "ASSESSMENT_REMOVED",
    details: `Assessment assignment removed from cohort by ${session.name}.`,
    actorId: session.id,
    actorName: session.name,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({ success: true, message: "Assessment removed from cohort" });
}
