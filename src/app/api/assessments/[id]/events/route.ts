import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { resolveEmployeeId, recordIntegrityViolation } from "@/lib/assessment/secure-session";

const ALLOWED_EVENT_TYPES = new Set([
  "TAB_SWITCH",
  "WINDOW_BLUR",
  "FULLSCREEN_EXIT",
  "COPY_ATTEMPT",
  "PASTE_ATTEMPT",
  "CUT_ATTEMPT",
  "CONTEXT_MENU_ATTEMPT",
  "RESTRICTED_SHORTCUT",
  "SCREEN_CAPTURE_SESSION_DETECTED",
]);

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
    const { attemptId, eventType, metadata, violationLimit } = body;

    if (!attemptId || !eventType || !ALLOWED_EVENT_TYPES.has(eventType)) {
      return NextResponse.json(
        { error: "Invalid integrity event payload." },
        { status: 400 }
      );
    }

    const result = await recordIntegrityViolation(
      attemptId,
      assessmentId,
      employeeId,
      eventType,
      metadata,
      typeof violationLimit === "number" ? violationLimit : 3
    );

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("[api/assessments/events] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to log integrity event." },
      { status: 500 }
    );
  }
}

