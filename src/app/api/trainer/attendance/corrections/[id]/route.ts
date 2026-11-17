import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { reviewAttendanceCorrection } from "@/lib/services/attendance-service";

export async function PATCH(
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
    const { decision, reviewerNotes } = body;

    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return NextResponse.json(
        { error: "decision must be either APPROVED or REJECTED" },
        { status: 400 }
      );
    }

    const reviewed = reviewAttendanceCorrection({
      correctionId: id,
      decision,
      reviewerNotes,
      actor: { id: session.id, name: session.name || "Dr. Rajeshwar Rao" },
    });

    return NextResponse.json(reviewed);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to review correction" },
      { status: 400 }
    );
  }
}
