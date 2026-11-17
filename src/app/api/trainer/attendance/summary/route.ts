import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { getAttendanceDashboardSummary } from "@/lib/services/attendance-service";
import type { AttendanceDateFilter } from "@/lib/services/attendance-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const dateRange = (searchParams.get("dateRange") as AttendanceDateFilter) || "ALL";
  const cohortId = searchParams.get("cohortId") || undefined;
  const courseId = searchParams.get("courseId") || undefined;
  const trainerId = searchParams.get("trainerId") || undefined;
  const trainingMode = searchParams.get("trainingMode") || undefined;
  const registerStatus = searchParams.get("registerStatus") || undefined;

  const summary = getAttendanceDashboardSummary({
    dateRange,
    cohortId,
    courseId,
    trainerId,
    trainingMode,
    registerStatus,
  });

  return NextResponse.json(summary);
}
