import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { getInterventionDetailAnalytics } from "@/lib/services/intervention-service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const detail = getInterventionDetailAnalytics(id);
  if (!detail) {
    return NextResponse.json({ error: "Intervention not found" }, { status: 404 });
  }

  const effectiveEmployeeId = session.employeeId || session.id;
  const isTrainer = canAccess(session.role, "trainer");

  if (
    !isTrainer &&
    detail.intervention.employeeId !== effectiveEmployeeId &&
    detail.learner.id !== effectiveEmployeeId
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(detail);
}
