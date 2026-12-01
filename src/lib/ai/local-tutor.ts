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
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
): Promise<LocalTutorResult> {
  const response = await generateRagTutorResponse(userQuery, history);
  return {
    answer: response.answer,
    provider: response.grounded ? "grounded_synthesizer" : "local",
    engineLabel: response.grounded ? "NextGen External LLM" : "Knowledge base evidence check",
    modelUsed: response.grounded ? process.env.LLM_MODEL_LABEL || "Configured NextGen model" : "none",
    failoverOccurred: false,
    sources: response.sources.map((source) => ({ ...source, type: "document" })),
  };
}
