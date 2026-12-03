import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { recordAssessmentResult } from "@/lib/services/intelligence";
import { resolveEmployeeId, submitSecureAttempt } from "@/lib/assessment/secure-session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const { id: assessmentId } = await context.params;
    const employeeId = await resolveEmployeeId(session);
    const body = await request.json().catch(() => ({}));

    // Standard Secure Mode: attemptId is provided
    if (body.attemptId) {
      // answers can be Record<string, number> or Array<{ questionId, selectedIndex }>
      let answerMap: Record<string, number> = {};
      if (Array.isArray(body.answers)) {
        for (const item of body.answers) {
          if (item?.questionId) {
            answerMap[item.questionId] = item.selectedIndex;
          }
        }
      } else if (typeof body.answers === "object" && body.answers !== null) {
        answerMap = body.answers;
      }

      const result = await submitSecureAttempt(
        body.attemptId,
        employeeId,
        answerMap,
        body.reason || "NORMAL"
      );

      return NextResponse.json(result);
    }

    // Legacy fallback submission
    const result = await recordAssessmentResult({
      employeeId,
      assessmentId,
      answers: body.answers ?? [],
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to submit assessment.";
    console.error("[api/assessments/submit] Error:", message);
    const status = message.includes("already submitted")
      ? 409
      : message.includes("Unauthorized")
        ? 403
        : message.includes("not found")
          ? 404
          : 500;
    return NextResponse.json(
      { error: message },
      { status }
    );
  }
}
