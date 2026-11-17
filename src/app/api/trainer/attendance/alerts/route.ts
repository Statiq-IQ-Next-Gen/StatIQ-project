import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { getAttendanceRiskAlerts } from "@/lib/services/attendance-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const alerts = getAttendanceRiskAlerts();
  return NextResponse.json({ alerts });
}
