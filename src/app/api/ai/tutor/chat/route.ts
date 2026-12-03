import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { askLocalTutor } from "@/lib/ai/local-tutor";
import { addMessageToConversation, getConversationById } from "@/lib/tutor-store";
import { readJsonBody } from "@/lib/http/read-json-body";
import { consumeRateLimit } from "@/lib/http/rate-limit";

const MAX_TUTOR_CONTINUATION_DEPTH = 2;
const CONTINUE_TUTOR_MESSAGE = "Continue your previous answer from exactly where it stopped. Do not repeat the content already written. Finish the remaining explanation and code example.";

export async function POST(request: Request) {
  const session = await getSession();
  const userId = session?.id || session?.email;
  if (!session || !userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
  const limit = consumeRateLimit(`tutor:${userId}`, 10, 60_000);
  if (!limit.allowed) return NextResponse.json({ error: "Please wait before sending another tutor question." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;
  const continueResponse = body.continueResponse === true;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!continueResponse && (!message || message.length > 1000)) {
    return NextResponse.json({ error: "Message must contain 1 to 1000 characters." }, { status: 400 });
  }

  if (process.env.NODE_ENV === "production" &&
      (!process.env.NEXTGEN_ENGINE_URL || !process.env.NEXTGEN_ENGINE_TOKEN)) {
    return NextResponse.json({ status: "not_configured", error: "The private NextGen engine is not configured." }, { status: 503 });
  }

  const suppliedId = typeof body.conversationId === "string" ? body.conversationId : "";
  const conversationId = suppliedId || randomUUID();
  if (conversationId.length > 64 || !/^[A-Za-z0-9_-]+$/.test(conversationId)) {
    return NextResponse.json({ error: "Invalid conversation identifier." }, { status: 400 });
  }
  let existing;
  try {
    existing = await getConversationById(conversationId, userId);
  } catch {
    return NextResponse.json({ status: "unavailable", error: "Conversation storage is temporarily unavailable." }, { status: 503 });
  }
  if (existing && existing.userId !== userId) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  const previousMessage = existing?.messages.at(-1);
  if (continueResponse && (
    !previousMessage ||
    previousMessage.role !== "assistant" ||
    previousMessage.completionStatus !== "incomplete" ||
    (previousMessage.continuationDepth ?? 0) >= MAX_TUTOR_CONTINUATION_DEPTH
  )) {
    return NextResponse.json({ error: "This response cannot be continued. Send a new question instead." }, { status: 409 });
  }
  const history = (existing?.messages ?? [])
    .filter((item) => item.role === "user" || item.role === "assistant")
    .slice(-6)
    .map((item) => ({ role: item.role as "user" | "assistant", content: item.content.slice(-1500) }));

  try {
    if (!continueResponse) {
      await addMessageToConversation(conversationId, {
        id: randomUUID(), role: "user", content: message,
      }, userId);
    }
    const tutorResult = await askLocalTutor(
      continueResponse ? CONTINUE_TUTOR_MESSAGE : message,
      userId,
      history,
      continueResponse ? (previousMessage?.continuationDepth ?? 0) + 1 : 0,
    );
    const assistantMsg = {
      id: randomUUID(),
      role: "assistant" as const,
      content: tutorResult.answer,
      provider: tutorResult.provider,
      engineLabel: tutorResult.engineLabel,
      modelUsed: tutorResult.modelUsed,
      failoverOccurred: tutorResult.failoverOccurred,
      failoverReason: tutorResult.failoverReason,
      sources: tutorResult.sources,
      grounded: tutorResult.grounded,
      sourceStatus: tutorResult.sourceStatus,
      completionStatus: tutorResult.completionStatus,
      finishReason: tutorResult.finishReason,
      continuationDepth: tutorResult.continuationDepth,
      isContinuation: continueResponse,
      createdAt: new Date().toISOString(),
    };
    await addMessageToConversation(conversationId, assistantMsg, userId);
    return NextResponse.json({ conversationId, message: assistantMsg });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "";
    if (messageText === "CHROMA_NOT_CONFIGURED") {
      return NextResponse.json({ status: "not_configured", error: "Grounded AI is not configured. A private Chroma service and approved source corpus are required." }, { status: 503 });
    }
    if (messageText === "NEXTGEN_NOT_CONFIGURED") {
      return NextResponse.json({ status: "not_configured", error: "The private NextGen engine or its authentication is not configured." }, { status: 503 });
    }
    if (messageText === "LOCAL_MODEL_UNAVAILABLE") {
      return NextResponse.json({ status: "unavailable", error: "The private Qwen model is loading or unavailable. Please try again shortly." }, { status: 503 });
    }
    if (messageText === "CONVERSATION_NOT_FOUND") {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    console.error("[tutor-chat] request failed", { errorType: error instanceof Error ? error.name : "unknown" });
    return NextResponse.json({ error: "The AI Tutor could not complete this request." }, { status: 503 });
  }
}
