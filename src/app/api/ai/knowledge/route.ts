import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { generateRagTutorResponse } from "@/lib/ai/chroma-rag";
import { readJsonBody } from "@/lib/http/read-json-body";
import { consumeRateLimit } from "@/lib/http/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !(session.id || session.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limit = consumeRateLimit(`knowledge:${session.id || session.email}`, 10, 60_000);
  if (!limit.allowed) return NextResponse.json({ status: "rate_limited", error: "Please wait before asking another document question." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  const body = await readJsonBody(request, 8 * 1024);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  const question = typeof body.value.question === "string" ? body.value.question.trim() : "";
  if (!question || question.length > 1000) {
    return NextResponse.json({ error: "Question must contain 1 to 1000 characters." }, { status: 400 });
  }
  try {
    const result = await generateRagTutorResponse(question, [], false, session.id || session.email || "");
    return NextResponse.json({
      mode: "document_knowledge",
      answer: result.answer,
      grounded: result.grounded,
      sources: result.sources,
      notice: "Document knowledge responses are separate from live official API data.",
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "CHROMA_NOT_CONFIGURED" || code === "NEXTGEN_NOT_CONFIGURED") {
      return NextResponse.json({ status: "not_configured", error: "Grounded document analysis is not configured." }, { status: 503 });
    }
    if (code === "LOCAL_MODEL_UNAVAILABLE") {
      return NextResponse.json({ status: "unavailable", error: "The private Qwen model is loading or unavailable. Please try again shortly." }, { status: 503 });
    }
    console.error("[ai-knowledge] request failed", { errorType: error instanceof Error ? error.name : "unknown" });
    return NextResponse.json({ status: "unavailable", error: "The knowledge service could not complete this request." }, { status: 503 });
  }
}
