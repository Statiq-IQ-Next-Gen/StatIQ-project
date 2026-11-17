import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { verifyLearnerEligibility } from "@/lib/services/certification-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId");
  const courseId = searchParams.get("courseId") || undefined;
  const cohortId = searchParams.get("cohortId") || undefined;

  if (!employeeId) {
    return NextResponse.json({ error: "employeeId parameter is required" }, { status: 400 });
  }

  try {
    const result = verifyLearnerEligibility(employeeId, courseId, cohortId);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to verify eligibility" },
      { status: 500 }
    );
  }
}
