import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { getCertificationDashboardSummary } from "@/lib/services/certification-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const cohortId = searchParams.get("cohortId") || undefined;
  const courseId = searchParams.get("courseId") || undefined;
  const departmentId = searchParams.get("departmentId") || undefined;

  const summary = getCertificationDashboardSummary({
    cohortId,
    courseId,
    departmentId,
  });

  return NextResponse.json(summary);
}
