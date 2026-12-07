import { generateRagTutorResponse } from "./chroma-rag";

export interface LocalTutorResult {
  answer: string;
  grounded: boolean;
  sourceStatus: "grounded" | "insufficient_evidence" | "out_of_scope" | "prompt_injection" | "unauthorized_data" | "source_unavailable";
  completionStatus: "complete" | "incomplete" | "unknown";
  finishReason: string;
  continuationDepth: number;
  provider: "local" | "grounded_synthesizer" | "policy";
  engineLabel: string;
  modelUsed: string;
  failoverOccurred: boolean;
  failoverReason?: string;
  sources: Array<{
    id: string;
    name: string;
    type: string;
    publisher: string;
    sourceUrl: string;
    page?: number;
    excerpt: string;
    collection: string;
  }>;
}

export async function askLocalTutor(
  userQuery: string,
  userId: string,
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
  continuationDepth = 0,
): Promise<LocalTutorResult> {
  const response = await generateRagTutorResponse(userQuery, history, false, userId);
  return {
    answer: response.answer,
    grounded: response.grounded,
    sourceStatus: response.sourceStatus,
    completionStatus: response.completionStatus,
    finishReason: response.finishReason,
    continuationDepth,
    provider: response.grounded ? "grounded_synthesizer" : "policy",
    engineLabel: response.grounded ? "Self-hosted Qwen with approved evidence" : "StatIQ policy response",
    modelUsed: process.env.QWEN_MODEL_LABEL || "Local Qwen model",
    failoverOccurred: false,
    sources: response.sources.map((source) => ({ ...source, type: "document" })),
  };
}
