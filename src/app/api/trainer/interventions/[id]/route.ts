import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getInterventionDetailAnalytics } from "@/lib/services/intervention-service";
import { getDb, hasDb } from "@/db/client";
import { trainingInterventions } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const detail = getInterventionDetailAnalytics(id);
  if (!detail) {
    return NextResponse.json({ error: "Intervention not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const existing = db.getIntervention(id);
  if (!existing) {
    return NextResponse.json({ error: "Intervention not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const {
      status,
      finalScore,
      instructions,
      deadline,
      priority,
      objective,
      expectedOutcome,
    } = body;

    const patch: Record<string, any> = {};
    if (status) patch.status = status;
    if (finalScore !== undefined) patch.finalScore = Number(finalScore);
    if (instructions !== undefined) patch.instructions = instructions;
    if (deadline) patch.deadline = deadline;
    if (priority) patch.priority = priority;
    if (objective) patch.objective = objective;
    if (expectedOutcome) patch.expectedOutcome = expectedOutcome;
    if (status === "COMPLETED") patch.completedAt = new Date().toISOString();
    if (status === "CLOSED") patch.closedAt = new Date().toISOString();

    const updated = db.updateIntervention(id, patch);

    // Audit status change
    if (status && status !== existing.status) {
      db.addInterventionStatusHistory({
        id: `hist-${Date.now()}`,
        interventionId: id,
        previousStatus: existing.status,
        newStatus: status,
        changedBy: session.id || "usr-trainer",
        actorName: session.name || "Dr. Rajeshwar Rao",
        timestamp: new Date().toISOString(),
        reason: "Trainer updated intervention status.",
      });
    }

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        const dbPatch: Record<string, any> = {};
        if (status) dbPatch.status = status;
        if (finalScore !== undefined) dbPatch.finalScore = Number(finalScore);
        if (instructions !== undefined) dbPatch.instructions = instructions;
        if (deadline) dbPatch.deadline = new Date(deadline);
        if (priority) dbPatch.priority = priority;
        if (objective) dbPatch.objective = objective;
        if (expectedOutcome) dbPatch.expectedOutcome = expectedOutcome;
        if (status === "COMPLETED") dbPatch.completedAt = new Date();
        if (status === "CLOSED") dbPatch.closedAt = new Date();
        dbPatch.updatedAt = new Date();

        await mysqlDb
          .update(trainingInterventions)
          .set(dbPatch)
          .where(eq(trainingInterventions.id, id));
      } catch (err) {
        console.warn("Failed to update intervention in MySQL:", err);
      }
    }

    return NextResponse.json({ success: true, intervention: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update intervention" },
      { status: 400 }
    );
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

  const { id } = await params;
  const deleted = db.deleteIntervention(id);
  if (!deleted) {
    return NextResponse.json({ error: "Intervention not found" }, { status: 404 });
  }

  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      await mysqlDb.delete(trainingInterventions).where(eq(trainingInterventions.id, id));
    } catch (err) {
      console.warn("Failed to delete intervention in MySQL:", err);
    }
  }

  return NextResponse.json({ success: true, message: "Intervention deleted successfully" });
}
