import { generateRagTutorResponse } from "./chroma-rag";

export interface LocalTutorResult {
  answer: string;
  provider: "local" | "grounded_synthesizer";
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
): Promise<LocalTutorResult> {
  const response = await generateRagTutorResponse(userQuery, history, true, userId);
  return {
    answer: response.answer,
    provider: response.grounded ? "grounded_synthesizer" : "local",
    engineLabel: response.grounded ? "Self-hosted Qwen with retrieved documents" : "Self-hosted Qwen, ungrounded",
    modelUsed: process.env.QWEN_MODEL_LABEL || "Local Qwen model",
    failoverOccurred: false,
    sources: response.sources.map((source) => ({ ...source, type: "document" })),
  };
}
