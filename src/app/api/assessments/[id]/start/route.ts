import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { resolveEmployeeId, startSecureAttempt } from "@/lib/assessment/secure-session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const { id: assessmentId } = await context.params;
    const employeeId = await resolveEmployeeId(session);

    const body = await request.json().catch(() => ({}));
    const violationLimit = typeof body.violationLimit === "number" ? body.violationLimit : 3;

    const result = await startSecureAttempt(assessmentId, employeeId, violationLimit);

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to start secure assessment.";
    console.error("[api/assessments/start] Error:", message);
    const status = message.includes("Unauthorized") || message.includes("organization") ? 403 : message.includes("not found") ? 404 : 409;
    return NextResponse.json(
      { error: message },
      { status }
    );
  }
}

