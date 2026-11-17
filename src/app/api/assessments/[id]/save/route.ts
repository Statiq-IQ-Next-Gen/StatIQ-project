import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { resolveEmployeeId, saveSecureAttemptProgress } from "@/lib/assessment/secure-session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: assessmentId } = await context.params;
    const employeeId = await resolveEmployeeId(session);

    const body = await request.json().catch(() => ({}));
    const { attemptId, answers } = body;

    if (!attemptId || typeof answers !== "object") {
      return NextResponse.json({ error: "Invalid payload: attemptId and answers required." }, { status: 400 });
    }

    const result = await saveSecureAttemptProgress(attemptId, employeeId, answers);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("[api/assessments/save] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to autosave progress." },
      { status: 500 }
    );
  }
}

