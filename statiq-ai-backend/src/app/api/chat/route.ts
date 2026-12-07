import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readJsonBody } from "@/lib/http/read-json-body";
import { z } from "zod";

const bodySchema = z.object({ question: z.string().trim().min(1).max(1_000) });

/**
 * Legacy chat endpoint has no approved retrieval service. Fail closed instead
 * of sending an ungrounded prompt to the self-hosted model.
 */
export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsedBody = await readJsonBody(request, 8 * 1024);
  if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  if (!bodySchema.safeParse(parsedBody.value).success) {
    return NextResponse.json({ error: "Question must contain 1 to 1000 characters." }, { status: 400 });
  }
  return NextResponse.json({
    status: "insufficient_evidence",
    error: "This chat route has no approved knowledge retrieval configured, so it cannot generate a factual answer.",
  }, { status: 503 });
}
