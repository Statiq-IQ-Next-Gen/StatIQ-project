import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import { createHash } from "node:crypto";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function createCompletion(messages: ChatMessage[], options: Record<string, unknown> = {}) {
  const endpoint = getNextgenEngineUrl();
  const token = process.env.NEXTGEN_ENGINE_TOKEN?.trim();
  const production = process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT === "production";
  if (production && !token) throw new Error("NEXTGEN_NOT_CONFIGURED");
  const userId = typeof options.userId === "string" ? options.userId.trim() : "";
  if (!userId) throw new Error("AUTHENTICATED_USER_REQUIRED");
  const userKey = createHash("sha256").update(userId).digest("hex");
  const requestedTokens = typeof options.max_tokens === "number" && Number.isFinite(options.max_tokens)
    ? Math.floor(options.max_tokens)
    : 256;
  const response = await fetch(`${endpoint}/api/v1/tutor/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-StatIQ-User-Key": userKey, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      messages,
      temperature: typeof options.temperature === "number" ? options.temperature : 0.2,
      max_tokens: Math.max(1, Math.min(requestedTokens, 256)),
      ...(options.response_format ? { response_format: options.response_format } : {}),
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(response.status === 503 ? "LOCAL_MODEL_UNAVAILABLE" : "NEXTGEN_REQUEST_FAILED");
  const body = await response.json() as { choices?: Array<{ message?: { content?: unknown } }>; model?: string };
  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error("LOCAL_MODEL_EMPTY_RESPONSE");
  return { content, modelUsed: body.model || process.env.QWEN_MODEL_LABEL || "Self-hosted Qwen" };
}
