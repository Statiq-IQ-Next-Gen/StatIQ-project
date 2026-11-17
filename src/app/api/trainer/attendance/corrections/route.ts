import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { submitAttendanceCorrection } from "@/lib/services/attendance-service";
import type { CorrectionStatus, AttendanceStatus } from "@/types/domain";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = (searchParams.get("status") as CorrectionStatus) || undefined;
  const sessionId = searchParams.get("sessionId") || undefined;
  const employeeId = searchParams.get("employeeId") || undefined;

  const corrections = db.listAttendanceCorrections({
    status,
    sessionId,
    employeeId,
  });

  return NextResponse.json({ corrections });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { sessionId, employeeId, requestedStatus, reason, supportingRemarks } = body;

    if (!sessionId || !employeeId || !requestedStatus || !reason) {
      return NextResponse.json(
        { error: "sessionId, employeeId, requestedStatus, and reason are required" },
        { status: 400 }
      );
    }

    const created = submitAttendanceCorrection({
      sessionId,
      employeeId,
      requestedStatus: requestedStatus as AttendanceStatus,
      reason,
      supportingRemarks,
      actor: {
        id: session.id,
        name: session.name || "Dr. Rajeshwar Rao",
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
