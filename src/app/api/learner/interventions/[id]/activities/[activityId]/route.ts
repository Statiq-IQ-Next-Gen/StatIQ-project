import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { db } from "@/db/store";
import { recordActivityProgress } from "@/lib/services/intervention-service";
import type { InterventionActivityStatus } from "@/types/domain";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; activityId: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, activityId } = await params;
  const intervention = db.getIntervention(id);
  if (!intervention) {
    return NextResponse.json({ error: "Intervention not found" }, { status: 404 });
  }

  const effectiveEmployeeId = session.employeeId || session.id;
  const isTrainer = canAccess(session.role, "trainer");

  if (!isTrainer && intervention.employeeId !== effectiveEmployeeId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      status,
      evidenceNotes,
      notes,
      scoreAchieved,
      score,
      submissionUrl,
      evidenceUrl,
    } = body;

    const result = recordActivityProgress(id, activityId, intervention.employeeId, {
      status: (status as InterventionActivityStatus) || "COMPLETED",
      score: scoreAchieved !== undefined ? Number(scoreAchieved) : score !== undefined ? Number(score) : undefined,
      notes: evidenceNotes || notes,
      evidenceUrl: submissionUrl || evidenceUrl,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update activity progress" },
      { status: 400 }
    );
  }
}
