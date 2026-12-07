import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readJsonBody } from "@/lib/http/read-json-body";
import { z } from "zod";

const bodySchema = z.object({
  conversationId: z.string().min(1).max(128),
  message: z.string().trim().min(1).max(1_000),
});

/**
 * This legacy backend route has no approved corpus retrieval. Do not call Qwen
 * with conversation history or learner records as a substitute for evidence.
 */
export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session?.userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await readJsonBody(request, 8 * 1024);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  if (!bodySchema.safeParse(body.value).success) {
    return NextResponse.json({ error: "Conversation ID and a message of 1 to 1000 characters are required." }, { status: 400 });
  }
  return NextResponse.json({
    status: "insufficient_evidence",
    error: "Approved source retrieval is not configured for this chat endpoint. No model request was made.",
  }, { status: 503 });
}
