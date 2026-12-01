/** Legacy pgvector retrieval is disabled; the approved-source RAG path is Chroma-only. */
function unavailable(): never {
  throw new Error("RAG_UNAVAILABLE: The legacy hosted embedding path is disabled; configure private Chroma for document retrieval.");
}

export async function embedText(_text: string): Promise<number[]> { return unavailable(); }
export async function indexDocument(_documentId: string, _extractedText: string): Promise<never> { return unavailable(); }
export async function searchSimilarChunks(_queryText: string, _opts: { limit?: number; organizationId?: string } = {}): Promise<never> { return unavailable(); }
