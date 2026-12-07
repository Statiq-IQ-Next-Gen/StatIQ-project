import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import { createHash } from "node:crypto";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type PolicyEvidence =
  | { kind: "document"; approved: true; access_scope: "public" | "authenticated_statiq"; document_id: string; title: string; publisher: string; source_url: string; source_classification: string; version: string; content_checksum: string; content: string; page?: number | null }
  | { kind: "official_data" | "analysis_result"; source: string; retrieved_at: string; source_url: string; dataset_id: string; reference_period: string; mode: "live_authenticated" | "cached_official"; content: string }
  | { kind: "learner_record"; owner_scope: "authenticated_user"; owner_key: string; content: string };
export type PolicyContext = { purpose: "tutor_grounded" | "quiz_generation"; question: string; evidence: PolicyEvidence[] };
const DEFAULT_MAX_OUTPUT_TOKENS = 768;
const MAX_OUTPUT_TOKENS = 1024;

export async function createCompletion(messages: ChatMessage[], options: Record<string, unknown> = {}) {
  const endpoint = getNextgenEngineUrl();
  const token = process.env.NEXTGEN_ENGINE_TOKEN?.trim();
  const production = process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT === "production";
  if (production && !token) throw new Error("NEXTGEN_NOT_CONFIGURED");
  const userId = typeof options.userId === "string" ? options.userId.trim() : "";
  if (!userId) throw new Error("AUTHENTICATED_USER_REQUIRED");
  const policyContext = options.policyContext as PolicyContext | undefined;
  if (!policyContext || !policyContext.question || !Array.isArray(policyContext.evidence)) throw new Error("APPROVED_EVIDENCE_REQUIRED");
  const userKey = createHash("sha256").update(userId).digest("hex");
  const requestedTokens = typeof options.max_tokens === "number" && Number.isFinite(options.max_tokens)
    ? Math.floor(options.max_tokens)
    : DEFAULT_MAX_OUTPUT_TOKENS;
  const response = await fetch(`${endpoint}/api/v1/tutor/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-StatIQ-User-Key": userKey, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      messages,
      policy_context: policyContext,
      temperature: typeof options.temperature === "number" ? options.temperature : 0.2,
      max_tokens: Math.max(1, Math.min(requestedTokens, MAX_OUTPUT_TOKENS)),
      ...(options.response_format ? { response_format: options.response_format } : {}),
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(response.status === 503 ? "LOCAL_MODEL_UNAVAILABLE" : "NEXTGEN_REQUEST_FAILED");
  const body = await response.json() as {
    choices?: Array<{ finish_reason?: unknown; message?: { content?: unknown } }>;
    model?: string;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error("LOCAL_MODEL_EMPTY_RESPONSE");
  const finishReason = body.choices?.[0]?.finish_reason;
  return {
    content,
    modelUsed: body.model || process.env.QWEN_MODEL_LABEL || "Self-hosted Qwen",
    finishReason: typeof finishReason === "string" ? finishReason : "unknown",
    usage: body.usage,
  };
}
