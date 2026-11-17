import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { allocateAssignmentBatch } from "@/lib/services/assignment-service";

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
    const { employeeIds = [], cohortId } = body;

    if ((!employeeIds || employeeIds.length === 0) && !cohortId) {
      return NextResponse.json(
        { error: "Please select at least one learner or a cohort" },
        { status: 400 }
      );
    }

    const result = allocateAssignmentBatch(
      id,
      employeeIds,
      cohortId,
      session.id || "usr-trainer"
    );

    return NextResponse.json({
      success: true,
      allocatedCount: result.allocatedCount,
      assignment: result.assignment,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to allocate assignment" },
      { status: 400 }
    );
  }
}
