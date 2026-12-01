import { ChromaClient } from "chromadb";
import { generateGeminiContent } from "./gemini-client";

export interface RetrievedDocument {
  id: string;
  title: string;
  source: string;
  content: string;
  score?: number;
  metadata?: Record<string, any>;
}

export interface RagResponse {
  answer: string;
  sources: Array<{
    name: string;
    type: string;
    excerpt: string;
    collection?: string;
  }>;
}

const CHROMA_COLLECTION = process.env.CHROMA_COLLECTION || "StatlQAi123";
const CHROMA_HOST = process.env.CHROMA_HOST?.trim() || "";
const CHROMA_PORT = Number(process.env.CHROMA_PORT || 8000);

let chromaClient: ChromaClient | null = null;

export function getChromaClient(): ChromaClient {
  if (!chromaClient) {
    const production = process.env.NODE_ENV === "production" || process.env.RAILWAY_ENVIRONMENT === "production";
    if (!CHROMA_HOST || (production && ["localhost", "127.0.0.1", "::1"].includes(CHROMA_HOST.toLowerCase()))) {
      throw new Error("CHROMA_NOT_CONFIGURED: Set CHROMA_HOST and CHROMA_PORT to a private Chroma service before enabling grounded AI responses.");
    }
    if (!Number.isInteger(CHROMA_PORT) || CHROMA_PORT < 1 || CHROMA_PORT > 65535) {
      throw new Error("CHROMA_PORT must be an integer between 1 and 65535");
    }
    chromaClient = new ChromaClient({ host: CHROMA_HOST, port: CHROMA_PORT });
  }
  return chromaClient;
}

/**
 * Retrieve previously ingested documents from ChromaDB.
 */
export async function retrieveChromaDocuments(query: string, topK: number = 3): Promise<RetrievedDocument[]> {
  const { DefaultEmbeddingFunction } = await import('@chroma-core/default-embed');
  const embedder = new DefaultEmbeddingFunction();

  const client = getChromaClient();
  const collection = await client.getCollection({
    name: CHROMA_COLLECTION,
    embeddingFunction: embedder
  });

  const results = await collection.query({
    queryTexts: [query],
    nResults: topK,
  });

  if (results.documents && results.documents[0] && results.documents[0].length > 0) {
    const retrieved: RetrievedDocument[] = [];
    const docs = results.documents[0];
    const ids = results.ids[0];
    const metas = results.metadatas ? results.metadatas[0] : [];

    for (let i = 0; i < docs.length; i++) {
      const meta = metas[i] as Record<string, any> || {};
      retrieved.push({
        id: ids[i] || `doc-${i}`,
        title: meta.title || "Official Statistical Manual",
        source: meta.source || "MoSPI National Statistical Office",
        content: docs[i] || "",
        metadata: meta,
      });
    }
    return retrieved;
  }
  
  return [];
}

/**
 * Execute RAG (Chroma Retrieval + Google Gemini Generation)
 */
export async function generateRagTutorResponse(query: string): Promise<RagResponse> {
  const retrievedDocs = await retrieveChromaDocuments(query, 3);

  const contextText = retrievedDocs
    .map((d, i) => `[Document ${i + 1}] Source: ${d.source} | Title: ${d.title}\n${d.content}`)
    .join("\n\n");

  const systemInstruction = `You are the StatIQ National Statistical AI Tutor for India's Official Statistical System (MoSPI, NSSO, CSO, ISS, eSankhyiki).
You guide statistical officers, researchers, and learners using verified official methodologies, price index formulations, national accounts, and sampling designs.

CRITICAL INSTRUCTIONS:
1. Ground your response firmly in the provided verified ChromaDB statistical context.
2. When presenting mathematical formulas (e.g., Laspeyres WPI, Paasche, CPI weights, PLFS multipliers), ALWAYS use clean LaTeX notation with display math \\[ ... \\] for main equations and inline math \\( ... \\) for variables.
3. Use markdown formatting with clean headings (##, ###), bullet points, and markdown tables (| Category | ... |) where applicable.
4. Always maintain high academic and statistical rigor. Never fabricate non-existent formulas or official data.`;

  const prompt = `VERIFIED CHROMADB STATISTICAL CONTEXT:
${contextText}

LEARNER QUERY:
${query}

Please provide a detailed, well-structured, mathematical explanation with official MoSPI context and formulas.`;

  try {
    const answer = await generateGeminiContent(prompt, systemInstruction, "gemini-3.6-flash");

    const sources = retrievedDocs.map((d) => ({
      name: d.title,
      type: "official",
      excerpt: d.source,
      collection: CHROMA_COLLECTION,
    }));

    return { answer, sources };
  } catch (error) {
    console.error("[chroma-rag] Gemini generation failed, using structured fallback:", error);
    throw error;
  }
}
