import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { submitAttendanceCorrection } from "@/lib/services/attendance-service";
import type { AttendanceStatus } from "@/types/domain";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const effectiveEmployeeId = session.employeeId || session.id;

  try {
    const body = await request.json();
    const { sessionId, requestedStatus, reason, supportingRemarks } = body;

    if (!sessionId || !requestedStatus || !reason) {
      return NextResponse.json(
        { error: "sessionId, requestedStatus, and reason are required" },
        { status: 400 }
      );
    }

    const created = submitAttendanceCorrection({
      sessionId,
      employeeId: effectiveEmployeeId,
      requestedStatus: requestedStatus as AttendanceStatus,
      reason,
      supportingRemarks,
      actor: {
        id: effectiveEmployeeId,
        name: session.name || "Statistical Officer",
        role: session.role,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to submit correction request" },
      { status: 400 }
    );
  }
}
