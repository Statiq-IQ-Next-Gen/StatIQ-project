import { createHash } from "node:crypto";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

function getEngineUrl() {
  const value = process.env.NEXTGEN_ENGINE_URL?.trim();
  if (!value) {
    if (process.env.NODE_ENV === "production") throw new Error("NEXTGEN_NOT_CONFIGURED");
    return "http://127.0.0.1:8001";
  }
  const url = new URL(value);
  if (process.env.RAILWAY_ENVIRONMENT === "production" &&
      (url.protocol !== "http:" || !url.hostname.endsWith(".railway.internal") || url.username || url.password)) {
    throw new Error("Production NextGen URL must use private Railway networking.");
  }
  return value.replace(/\/+$/, "");
}

export async function createCompletion(messages: ChatMessage[], options: Record<string, unknown> = {}) {
  const token = process.env.NEXTGEN_ENGINE_TOKEN?.trim();
  if ((process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT === "production") && !token) {
    throw new Error("NEXTGEN_NOT_CONFIGURED");
  }
  const userId = typeof options.userId === "string" ? options.userId.trim() : "";
  if (!userId) throw new Error("AUTHENTICATED_USER_REQUIRED");
  const policyContext = options.policyContext;
  if (!policyContext || typeof policyContext !== "object") throw new Error("APPROVED_EVIDENCE_REQUIRED");
  const userKey = createHash("sha256").update(userId).digest("hex");
  const response = await fetch(`${getEngineUrl()}/api/v1/tutor/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-StatIQ-User-Key": userKey, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      messages,
      policy_context: policyContext,
      temperature: typeof options.temperature === "number" ? options.temperature : 0.2,
      max_tokens: typeof options.max_tokens === "number" ? options.max_tokens : 1024,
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
  return { content, modelUsed: body.model || "Self-hosted Qwen" };
}
