import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getDb, hasDb } from "@/db/client";
import { interventionActivities } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; activityId: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id, activityId } = await params;
  const activity = db.getInterventionActivity(activityId);
  if (!activity || activity.interventionId !== id) {
    return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const {
      title,
      description,
      type,
      targetId,
      targetTitle,
      orderIndex,
      weight,
      isRequired,
      minPassScore,
      dueDate,
      instructions,
    } = body;

    const patch: Record<string, any> = {};
    if (title) patch.title = title;
    if (description !== undefined) patch.description = description;
    if (type) patch.type = type;
    if (targetId !== undefined) patch.targetId = targetId;
    if (targetTitle !== undefined) patch.targetTitle = targetTitle;
    if (typeof orderIndex === "number") patch.orderIndex = orderIndex;
    if (typeof weight === "number") patch.weight = weight;
    if (typeof isRequired === "boolean") patch.isRequired = isRequired;
    if (minPassScore !== undefined) patch.minPassScore = minPassScore;
    if (dueDate !== undefined) patch.dueDate = dueDate;
    if (instructions !== undefined) patch.instructions = instructions;

    const updated = db.updateInterventionActivity(activityId, patch);

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        const dbPatch: Record<string, any> = {};
        if (title) dbPatch.title = title;
        if (description !== undefined) dbPatch.description = description;
        if (type) dbPatch.type = type;
        if (targetId !== undefined) dbPatch.targetId = targetId;
        if (targetTitle !== undefined) dbPatch.targetTitle = targetTitle;
        if (typeof orderIndex === "number") dbPatch.orderIndex = orderIndex;
        if (typeof weight === "number") dbPatch.weight = weight;
        if (typeof isRequired === "boolean") dbPatch.isRequired = isRequired ? 1 : 0;
        if (minPassScore !== undefined) dbPatch.minPassScore = minPassScore;
        if (dueDate !== undefined) dbPatch.dueDate = dueDate ? new Date(dueDate) : null;
        if (instructions !== undefined) dbPatch.instructions = instructions;

        await mysqlDb
          .update(interventionActivities)
          .set(dbPatch)
          .where(
            and(
              eq(interventionActivities.id, activityId),
              eq(interventionActivities.interventionId, id)
            )
          );
      } catch (err) {
        console.warn("[InterventionActivityAPI] MySQL update error:", err);
      }
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Invalid payload" }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; activityId: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id, activityId } = await params;
  const activity = db.getInterventionActivity(activityId);
  if (!activity || activity.interventionId !== id) {
    return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  }

  db.removeInterventionActivity(activityId);

  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      await mysqlDb
        .delete(interventionActivities)
        .where(
          and(
            eq(interventionActivities.id, activityId),
            eq(interventionActivities.interventionId, id)
          )
        );
    } catch (err) {
      console.warn("[InterventionActivityAPI] MySQL delete error:", err);
    }
  }

  return NextResponse.json({ success: true, deletedId: activityId });
}
