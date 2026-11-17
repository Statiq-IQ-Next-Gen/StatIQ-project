import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getDb, hasDb } from "@/db/client";
import { trainingSchedules } from "@/db/schema";
import type { TrainingSchedule } from "@/types/domain";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const eventType = searchParams.get("type");
  const department = searchParams.get("department");

  let list = db.listSchedules();
  if (eventType && eventType !== "ALL") {
    list = list.filter((s) => s.eventType === eventType);
  }
  if (department && department !== "ALL") {
    list = list.filter((s) => !s.targetDepartment || s.targetDepartment === department);
  }

  return NextResponse.json({ schedules: list });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      title,
      description,
      eventType = "WORKSHOP",
      startDate,
      endDate,
      courseId,
      assessmentId,
      targetDepartment,
      venue = "NSSTA Campus / Virtual",
      maxParticipants = 30,
    } = body;

    if (!title || !startDate) {
      return NextResponse.json({ error: "Title and startDate are required" }, { status: 400 });
    }

    const newSchedule: TrainingSchedule = {
      id: `sch-${Date.now().toString(36)}`,
      title,
      description,
      eventType,
      startDate: new Date(startDate).toISOString(),
      endDate: endDate ? new Date(endDate).toISOString() : new Date(new Date(startDate).getTime() + 3 * 3600000).toISOString(),
      courseId,
      assessmentId,
      targetDepartment,
      trainerId: session.id,
      venue,
      status: "SCHEDULED",
      maxParticipants: Number(maxParticipants),
      createdAt: new Date().toISOString(),
    };

    db.addSchedule(newSchedule);

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        await mysqlDb.insert(trainingSchedules).values({
          id: newSchedule.id,
          title,
          description: description || null,
          eventType,
          startDate: new Date(newSchedule.startDate),
          endDate: new Date(newSchedule.endDate),
          courseId: courseId || null,
          assessmentId: assessmentId || null,
          targetDepartment: targetDepartment || null,
          trainerId: session.id,
          venue,
          status: "SCHEDULED",
          maxParticipants: Number(maxParticipants),
        });
      } catch (err) {
        console.warn("Failed to persist schedule to MySQL:", err);
      }
    }

    return NextResponse.json({ success: true, schedule: newSchedule }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create schedule" }, { status: 500 });
  }
}

