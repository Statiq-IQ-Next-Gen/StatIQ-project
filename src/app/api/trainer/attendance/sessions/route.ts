import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import {
  getEnrichedSessionsList,
  createTrainingSession,
} from "@/lib/services/attendance-service";
import type { AttendanceDateFilter, TrainingMode } from "@/types/domain";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const dateRange = (searchParams.get("dateRange") as any) || "ALL";
  const cohortId = searchParams.get("cohortId") || undefined;
  const courseId = searchParams.get("courseId") || undefined;
  const trainerId = searchParams.get("trainerId") || undefined;
  const trainingMode = searchParams.get("trainingMode") || undefined;
  const registerStatus = searchParams.get("registerStatus") || undefined;
  const search = searchParams.get("search") || undefined;

  const sessions = getEnrichedSessionsList({
    dateRange,
    cohortId,
    courseId,
    trainerId,
    trainingMode,
    registerStatus,
    search,
  });

  return NextResponse.json({ sessions });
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
      cohortId,
      courseId,
      sessionDate,
      startTime = "09:30",
      endTime = "12:30",
      venue = "NSSTA Campus Greater Noida / Hall A",
      trainingMode = "CLASSROOM",
      maxParticipants = 35,
    } = body;

    if (!title || !cohortId || !sessionDate) {
      return NextResponse.json(
        { error: "Title, cohortId, and sessionDate are required" },
        { status: 400 }
      );
    }

    const created = createTrainingSession({
      title: title.trim(),
      description,
      cohortId,
      courseId,
      trainerId: session.id || "usr-trainer",
      trainerName: session.name || "Dr. Rajeshwar Rao",
      sessionDate,
      startTime,
      endTime,
      venue,
      trainingMode: trainingMode as TrainingMode,
      maxParticipants: Number(maxParticipants) || 35,
      actor: { id: session.id, name: session.name || "Dr. Rajeshwar Rao" },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create training session" }, { status: 400 });
  }
}
