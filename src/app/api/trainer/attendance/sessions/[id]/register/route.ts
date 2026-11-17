import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import {
  getSessionAttendanceRegister,
  saveSessionAttendanceRegister,
} from "@/lib/services/attendance-service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const detail = getSessionAttendanceRegister(id);
  if (!detail) {
    return NextResponse.json({ error: "Training session not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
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

  try {
    const body = await request.json();
    const { records = [], isFinalSubmission = false } = body;

    if (!Array.isArray(records)) {
      return NextResponse.json({ error: "records array is required" }, { status: 400 });
    }

    const result = saveSessionAttendanceRegister({
      sessionId: id,
      records,
      isFinalSubmission: Boolean(isFinalSubmission),
      actor: { id: session.id, name: session.name || "Dr. Rajeshwar Rao" },
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to save attendance register" },
      { status: 400 }
    );
  }
}
