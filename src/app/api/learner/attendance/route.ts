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

  const staffAccess = canAccess(session.role, "trainer");
  if (employeeIdParam && !staffAccess && employeeIdParam !== session.employeeId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const effectiveEmployeeId =
    staffAccess && employeeIdParam
      ? employeeIdParam
      : session.employeeId || "emp-ananya";

  const summary = getLearnerAttendanceSummary(effectiveEmployeeId);
  return NextResponse.json(summary);
}
