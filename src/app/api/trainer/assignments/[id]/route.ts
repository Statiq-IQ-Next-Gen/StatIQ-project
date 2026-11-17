import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { db } from "@/db/store";
import { getAssignmentDetailAnalytics } from "@/lib/services/assignment-service";
import { getDb, hasDb } from "@/db/client";
import { assignments } from "@/db/schema";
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
  const detail = getAssignmentDetailAnalytics(id);
  if (!detail) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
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
  const existing = db.getAssignment(id);
  if (!existing) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  }

  try {
    const patch = await request.json();
    const updated = db.updateAssignment(id, patch);

    // MySQL sync if connected
    if (hasDb()) {
      try {
        const sqlDb = getDb();
        const updatePayload: Record<string, any> = {};
        if (patch.title !== undefined) updatePayload.title = patch.title;
        if (patch.description !== undefined) updatePayload.description = patch.description;
        if (patch.instructions !== undefined) updatePayload.instructions = patch.instructions;
        if (patch.status !== undefined) updatePayload.status = patch.status;
        if (patch.deadline !== undefined) updatePayload.deadline = new Date(patch.deadline);
        if (patch.passingMarks !== undefined) updatePayload.passingMarks = patch.passingMarks;
        if (patch.maxMarks !== undefined) updatePayload.maxMarks = patch.maxMarks;
        if (patch.rubric !== undefined) updatePayload.rubric = patch.rubric;

        if (Object.keys(updatePayload).length > 0) {
          updatePayload.updatedAt = new Date();
          await sqlDb.update(assignments).set(updatePayload).where(eq(assignments.id, id));
        }
      } catch (dbErr) {
        console.warn("MySQL sync warning for assignment patch:", dbErr);
      }
    }

    db.addAssignmentActivityLog({
      id: `asg-log-${Date.now()}`,
      assignmentId: id,
      action: "ASSIGNMENT_UPDATED",
      details: `Assignment "${updated?.title}" updated by trainer.`,
      actorId: session.id || "usr-trainer",
      actorName: session.name || "Trainer",
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({ assignment: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update assignment" }, { status: 400 });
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
  const deleted = db.deleteAssignment(id);
  if (!deleted) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  }

  if (hasDb()) {
    try {
      const sqlDb = getDb();
      await sqlDb.delete(assignments).where(eq(assignments.id, id));
    } catch (dbErr) {
      console.warn("MySQL delete warning for assignment:", dbErr);
    }
  }

  return NextResponse.json({ success: true, message: "Assignment deleted successfully" });
}
