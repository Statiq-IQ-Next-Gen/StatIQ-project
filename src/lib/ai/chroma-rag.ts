import { ChromaClient } from "chromadb";
import { createHash } from "node:crypto";
import type { Quantization } from "@chroma-core/default-embed";
import { getNextgenEngineUrl } from "@/lib/nextgen-url";
import embeddingConfig from "./embedding-config.json";
import { inspectStatIQQuestion, POLICY_RESPONSES } from "./domain-policy";

export interface RetrievedDocument {
  id: string;
  title: string;
  publisher: string;
  sourceUrl: string;
  content: string;
  distance?: number;
  page?: number;
  metadata: Record<string, string | number | boolean>;
}

export interface RagResponse {
  answer: string;
  grounded: boolean;
  sourceStatus: "grounded" | "insufficient_evidence" | "out_of_scope" | "prompt_injection" | "unauthorized_data" | "source_unavailable";
  completionStatus: "complete" | "incomplete" | "unknown";
  finishReason: string;
  continuationDepth?: number;
  sources: Array<{
    id: string;
    name: string;
    publisher: string;
    sourceUrl: string;
    page?: number;
    excerpt: string;
    collection: string;
  }>;
}

export const CHROMA_COLLECTION = process.env.CHROMA_COLLECTION?.trim() || "StatlQAi123";
export const CHROMA_EMBEDDING_MODEL = embeddingConfig.modelName;
const CHROMA_HOST = process.env.CHROMA_HOST?.trim() || "";
const CHROMA_PORT = Number(process.env.CHROMA_PORT || 8000);
const MAX_QUERY_CHARS = 1000;
const MAX_RESULTS = 5;
const MAX_DISTANCE = Number(process.env.CHROMA_MAX_DISTANCE || 1.0);
const MAX_CHUNK_CHARS = 1000;
export const DEFAULT_TUTOR_OUTPUT_TOKENS = 768;
const CHROMA_REQUEST_TIMEOUT_MS = 8_000;

let embeddingFunction: InstanceType<typeof import("@chroma-core/default-embed").DefaultEmbeddingFunction> | null = null;

export function getChromaClient(): ChromaClient {
  const production = process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT === "production";
  if (!CHROMA_HOST || (production && !CHROMA_HOST.toLowerCase().endsWith(".railway.internal"))) {
    throw new Error("CHROMA_NOT_CONFIGURED: Set CHROMA_HOST to the private Railway Chroma service.");
  }
  if (!Number.isInteger(CHROMA_PORT) || CHROMA_PORT < 1 || CHROMA_PORT > 65535) {
    throw new Error("CHROMA_PORT must be an integer between 1 and 65535");
  }
  const authToken = process.env.CHROMA_AUTH_TOKEN?.trim();
  if (production && !authToken) {
    throw new Error("CHROMA_NOT_CONFIGURED: Set CHROMA_AUTH_TOKEN for authenticated private Chroma access.");
  }
  return new ChromaClient({
    host: CHROMA_HOST,
    port: CHROMA_PORT,
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    fetchOptions: { signal: AbortSignal.timeout(CHROMA_REQUEST_TIMEOUT_MS) },
  });
}

async function getEmbeddingFunction() {
  if (!embeddingFunction) {
    const { DefaultEmbeddingFunction } = await import("@chroma-core/default-embed");
    embeddingFunction = new DefaultEmbeddingFunction({
      modelName: embeddingConfig.modelName,
      revision: embeddingConfig.revision,
      dtype: embeddingConfig.dtype as Quantization,
    });
  }
  return embeddingFunction;
}

function safeMetadata(value: unknown): Record<string, string | number | boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      ([, item]) => ["string", "number", "boolean"].includes(typeof item),
    ),
  ) as Record<string, string | number | boolean>;
}

function safeCitationUrl(value: string): string {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password || hostname.includes(":") ||
        hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal") ||
        [...url.searchParams.keys()].some((key) => /token|key|secret|auth|password/i.test(key))) return "";
    const octets = hostname.split(".").map(Number);
    if (octets.length === 4 && octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)) {
      if (octets[0] === 10 || octets[0] === 127 || octets[0] === 0 ||
          (octets[0] === 169 && octets[1] === 254) ||
          (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
          (octets[0] === 192 && octets[1] === 168)) return "";
    }
    return url.href.slice(0, 2048);
  } catch {
    return "";
  }
}

/** Retrieve only documents with source metadata sufficient for verifiable citations. */
export async function retrieveChromaDocuments(query: string, topK = 3): Promise<RetrievedDocument[]> {
  const normalizedQuery = query.trim().slice(0, MAX_QUERY_CHARS);
  if (!normalizedQuery) return [];
  if (!Number.isFinite(MAX_DISTANCE) || MAX_DISTANCE <= 0) {
    throw new Error("CHROMA_MAX_DISTANCE must be a positive number");
  }
  const nResults = Math.min(MAX_RESULTS, Math.max(1, Math.floor(Number.isFinite(topK) ? topK : 3)));
  const embedder = await getEmbeddingFunction();
  const collection = await getChromaClient().getCollection({
    name: CHROMA_COLLECTION,
    embeddingFunction: embedder,
  });
  const result = await collection.query({ queryTexts: [normalizedQuery], nResults });
  const documents = result.documents?.[0] ?? [];
  const ids = result.ids?.[0] ?? [];
  const metadatas = result.metadatas?.[0] ?? [];
  const distances = result.distances?.[0] ?? [];
  const retrieved: RetrievedDocument[] = [];

  for (let index = 0; index < documents.length; index += 1) {
    const content = documents[index]?.trim().slice(0, MAX_CHUNK_CHARS);
    const metadata = safeMetadata(metadatas[index]);
    const sourceClassification = typeof metadata.source_classification === "string" ? metadata.source_classification : "";
    const approvedSourceClasses = new Set(["official_publication", "official_methodology", "public_documentation", "project_owned_training"]);
    if (process.env.NODE_ENV === "test" && process.env.CI === "true") approvedSourceClasses.add("test_fixture");
    if (metadata.approved !== true || !approvedSourceClasses.has(sourceClassification)) continue;
    // No role/org ACL filtering exists here; general Tutor retrieval is public-only.
    if (metadata.access_scope !== "public") continue;
    if (typeof metadata.document_id !== "string" || typeof metadata.document_version !== "string" || typeof metadata.content_checksum !== "string") continue;
    if (!/^[a-f0-9]{64}$/i.test(metadata.content_checksum)) continue;
    const title = typeof metadata.title === "string" ? metadata.title.trim().slice(0, 300) : "";
    const publisher = typeof metadata.publisher === "string" ? metadata.publisher.trim().slice(0, 200) : "";
    const sourceUrl = typeof metadata.source_url === "string" ? safeCitationUrl(metadata.source_url.trim()) : "";
    const rawDistance = distances[index];
    const distance = rawDistance == null ? undefined : rawDistance;
    if (!ids[index] || !content || !title || !publisher || !sourceUrl) continue;
    if (distance !== undefined && (!Number.isFinite(distance) || distance > MAX_DISTANCE)) continue;
    const page = typeof metadata.page === "number" && Number.isInteger(metadata.page) && metadata.page > 0
      ? metadata.page
      : undefined;
    retrieved.push({ id: ids[index], title, publisher, sourceUrl, content, distance, page, metadata });
  }
  return retrieved;
}

function makeSources(documents: RetrievedDocument[]) {
  return documents.map((document) => ({
    id: document.id,
    name: document.title,
    publisher: document.publisher,
    sourceUrl: document.sourceUrl,
    page: document.page,
    excerpt: document.content,
    collection: CHROMA_COLLECTION,
  }));
}

/** Shared grounded generation used by the authenticated tutor and analyst surfaces. */
export async function generateRagTutorResponse(
  query: string,
  _history: Array<{ role: "user" | "assistant"; content: string }> = [],
  _allowGeneralAnswer = false,
  userId?: string,
): Promise<RagResponse> {
  const normalizedQuery = query.trim().slice(0, MAX_QUERY_CHARS);
  if (!normalizedQuery) throw new Error("QUESTION_REQUIRED");
  const scope = inspectStatIQQuestion(normalizedQuery);
  if (scope.decision !== "allowed") {
    return {
      answer: POLICY_RESPONSES[scope.decision], grounded: false, sourceStatus: scope.decision,
      completionStatus: "complete", finishReason: "policy_rejected", sources: [],
    };
  }
  if (scope.requiresLearnerData) {
    return {
      answer: POLICY_RESPONSES.unauthorized_data, grounded: false, sourceStatus: "unauthorized_data",
      completionStatus: "complete", finishReason: "authorization_required", sources: [],
    };
  }
  if (scope.requiresOfficialData) {
    return {
      answer: POLICY_RESPONSES.source_unavailable, grounded: false, sourceStatus: "source_unavailable",
      completionStatus: "complete", finishReason: "official_source_required", sources: [],
    };
  }
  const documents = await retrieveChromaDocuments(normalizedQuery, 3);
  if (!documents.length) {
    return {
      answer: POLICY_RESPONSES.insufficient_evidence,
      grounded: false,
      sourceStatus: "insufficient_evidence",
      completionStatus: "unknown",
      finishReason: "not_generated",
      sources: [],
    };
  }

  let engineUrl: string;
  try {
    engineUrl = getNextgenEngineUrl();
  } catch {
    throw new Error("NEXTGEN_NOT_CONFIGURED");
  }
  const token = process.env.NEXTGEN_ENGINE_TOKEN?.trim();
  const production = process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT === "production";
  if (production && !token) throw new Error("NEXTGEN_NOT_CONFIGURED");
  if (!userId?.trim()) throw new Error("AUTHENTICATED_USER_REQUIRED");

  const evidence = documents.map((document) => ({
    kind: "document",
    approved: true,
    access_scope: String(document.metadata.access_scope),
    document_id: String(document.metadata.document_id),
    title: document.title,
    publisher: document.publisher,
    source_url: document.sourceUrl,
    source_classification: String(document.metadata.source_classification),
    version: String(document.metadata.document_version),
    content_checksum: String(document.metadata.content_checksum),
    content: document.content,
    page: document.page ?? null,
  }));
  let response: Response;
  try {
    response = await fetch(`${engineUrl}/api/v1/tutor/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "X-StatIQ-User-Key": createHash("sha256").update(userId).digest("hex"),
      },
      body: JSON.stringify({
        messages: [{ role: "user", content: normalizedQuery }],
        policy_context: { purpose: "tutor_grounded", question: normalizedQuery, evidence },
        temperature: 0.2,
        max_tokens: DEFAULT_TUTOR_OUTPUT_TOKENS,
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(125_000),
    });
  } catch {
    throw new Error("LOCAL_MODEL_UNAVAILABLE");
  }
  if (!response.ok) {
    if (response.status === 503) throw new Error("LOCAL_MODEL_UNAVAILABLE");
    throw new Error("NEXTGEN_REQUEST_FAILED");
  }
  const body = await response.json().catch(() => null) as {
    choices?: Array<{ finish_reason?: unknown; message?: { content?: unknown } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  } | null;
  const answer = body?.choices?.[0]?.message?.content;
  if (typeof answer !== "string" || !answer.trim()) throw new Error("LOCAL_MODEL_EMPTY_RESPONSE");
  const finishReason = body?.choices?.[0]?.finish_reason;
  const normalizedFinishReason = typeof finishReason === "string" ? finishReason : "unknown";
  const allowedReferences = new Set(documents.map((_, index) => `S${index + 1}`));
  const citations = [...answer.matchAll(/\[S(\d+)\]/g)].map((match) => `S${match[1]}`);
  const citationsValid = citations.every((reference) => allowedReferences.has(reference));
  const citedReferences = new Set(citations);
  const grounded = documents.length > 0 && citationsValid && citedReferences.size > 0;
  return {
    answer: grounded ? answer : POLICY_RESPONSES.insufficient_evidence,
    grounded,
    sourceStatus: grounded ? "grounded" : "insufficient_evidence",
    finishReason: normalizedFinishReason,
    completionStatus: normalizedFinishReason === "stop" ? "complete" : normalizedFinishReason === "length" ? "incomplete" : "unknown",
    sources: makeSources(documents.filter((_, index) => citedReferences.has(`S${index + 1}`))),
  };
}
