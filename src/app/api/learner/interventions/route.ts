import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { getLearnerInterventions } from "@/lib/services/intervention-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const employeeIdParam = searchParams.get("employeeId");

  const effectiveEmployeeId = canAccess(session.role, "trainer")
    ? employeeIdParam || session.employeeId || "emp-1"
    : session.employeeId || "emp-1";

  const data = getLearnerInterventions(effectiveEmployeeId);
  return NextResponse.json(data);
}
