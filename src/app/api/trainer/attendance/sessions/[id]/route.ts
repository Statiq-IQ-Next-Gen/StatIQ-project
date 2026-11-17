import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getSessionAttendanceRegister } from "@/lib/services/attendance-service";
import { getDb, hasDb } from "@/db/client";
import { trainingSessions } from "@/db/schema";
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
  const detail = getSessionAttendanceRegister(id);
  if (!detail) {
    return NextResponse.json({ error: "Training session not found" }, { status: 404 });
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
  const existing = db.getTrainingSession(id);
  if (!existing) {
    return NextResponse.json({ error: "Training session not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const {
      title,
      description,
      sessionDate,
      startTime,
      endTime,
      venue,
      trainingMode,
      registerStatus,
      maxParticipants,
    } = body;

    const patch: Record<string, any> = {};
    if (title) patch.title = title;
    if (description !== undefined) patch.description = description;
    if (sessionDate) patch.sessionDate = sessionDate;
    if (startTime) patch.startTime = startTime;
    if (endTime) patch.endTime = endTime;
    if (venue) patch.venue = venue;
    if (trainingMode) patch.trainingMode = trainingMode;
    if (registerStatus) patch.registerStatus = registerStatus;
    if (maxParticipants !== undefined) patch.maxParticipants = Number(maxParticipants);

    const updated = db.updateTrainingSession(id, patch);

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        const dbPatch: Record<string, any> = {};
        if (title) dbPatch.title = title;
        if (description !== undefined) dbPatch.description = description;
        if (sessionDate) dbPatch.sessionDate = new Date(sessionDate);
        if (startTime) dbPatch.startTime = startTime;
        if (endTime) dbPatch.endTime = endTime;
        if (venue) dbPatch.venue = venue;
        if (trainingMode) dbPatch.trainingMode = trainingMode;
        if (registerStatus) dbPatch.registerStatus = registerStatus;
        if (maxParticipants !== undefined) dbPatch.maxParticipants = Number(maxParticipants);
        dbPatch.updatedAt = new Date();

        await mysqlDb
          .update(trainingSessions)
          .set(dbPatch)
          .where(eq(trainingSessions.id, id));
      } catch (err) {
        console.warn("[SessionAPI] MySQL update error:", err);
      }
    }

    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update session" }, { status: 400 });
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
  const existing = db.getTrainingSession(id);
  if (!existing) {
    return NextResponse.json({ error: "Training session not found" }, { status: 404 });
  }

  // Set to CANCELLED rather than destroying history
  const updated = db.updateTrainingSession(id, { registerStatus: "CANCELLED" });

  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      await mysqlDb
        .update(trainingSessions)
        .set({ registerStatus: "CANCELLED", updatedAt: new Date() })
        .where(eq(trainingSessions.id, id));
    } catch (err) {
      console.warn("[SessionAPI] MySQL cancel error:", err);
    }
  }

  return NextResponse.json({ success: true, cancelledSession: updated });
}
