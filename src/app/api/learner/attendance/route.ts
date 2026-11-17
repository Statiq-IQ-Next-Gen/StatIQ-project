import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { getLearnerAttendanceSummary } from "@/lib/services/attendance-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const employeeIdParam = searchParams.get("employeeId");

  // If trainer or admin, can optionally view specific learner's attendance; otherwise own
  const effectiveEmployeeId = canAccess(session.role, "trainer")
    ? employeeIdParam || session.employeeId || "emp-ananya"
    : session.employeeId || "emp-ananya";

  const summary = getLearnerAttendanceSummary(effectiveEmployeeId);
  return NextResponse.json(summary);
}
