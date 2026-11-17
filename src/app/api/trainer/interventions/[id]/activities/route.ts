import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getDb, hasDb } from "@/db/client";
import { interventionActivities } from "@/db/schema";
import type { InterventionActivityType, InterventionActivity } from "@/types/domain";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const intervention = db.getIntervention(id);
  if (!intervention) {
    return NextResponse.json({ error: "Intervention not found" }, { status: 404 });
  }

  const activities = db.listInterventionActivities(id);
  const progressList = db.listInterventionActivityProgress(id);

  const activitiesWithProgress = activities.map((act) => ({
    ...act,
    progress: progressList.find((p) => p.activityId === act.id),
  }));

  return NextResponse.json({ activities: activitiesWithProgress });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const intervention = db.getIntervention(id);
  if (!intervention) {
    return NextResponse.json({ error: "Intervention not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const {
      title,
      description,
      type = "COURSE",
      targetId,
      targetTitle,
      orderIndex,
      durationMinutes = 60,
      weight = 1,
      isRequired = true,
      minPassScore,
      dueDate,
      instructions,
    } = body;

    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const existingActivities = db.listInterventionActivities(id);
    const newOrderIndex =
      typeof orderIndex === "number" ? orderIndex : existingActivities.length + 1;

    const activityId = `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newActivity: InterventionActivity = {
      id: activityId,
      interventionId: id,
      title,
      description,
      type: type as InterventionActivityType,
      targetId,
      targetTitle,
      orderIndex: newOrderIndex,
      durationMinutes: Number(durationMinutes) || 60,
      weight: Number(weight) || 1,
      isRequired: isRequired !== false,
      isMandatory: isRequired !== false,
      minPassScore: minPassScore ? Number(minPassScore) : undefined,
      passingScore: minPassScore ? Number(minPassScore) : undefined,
      dueDate,
      deadline: dueDate,
      instructions,
    };

    db.addInterventionActivity(newActivity);

    // Initial progress record
    db.upsertInterventionActivityProgress({
      id: `prog-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      interventionId: id,
      activityId,
      employeeId: intervention.employeeId,
      status: "NOT_STARTED",
      progressPercent: 0,
      lastUpdated: new Date().toISOString(),
    });

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        await mysqlDb.insert(interventionActivities).values({
          id: newActivity.id,
          interventionId: id,
          title: newActivity.title,
          type: newActivity.type,
          targetId: newActivity.targetId ?? null,
          targetTitle: newActivity.targetTitle ?? null,
          instructions: newActivity.instructions ?? null,
          orderIndex: newActivity.orderIndex,
          durationMinutes: newActivity.durationMinutes,
          deadline: newActivity.deadline ? new Date(newActivity.deadline) : null,
          isMandatory: Boolean(newActivity.isMandatory),
          passingScore: newActivity.passingScore ?? null,
          externalUrl: newActivity.externalUrl ?? null,
        });
      } catch (err) {
        console.warn("[InterventionActivitiesAPI] MySQL insert error:", err);
      }
    }

    return NextResponse.json(newActivity, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Invalid payload" }, { status: 400 });
  }
}
