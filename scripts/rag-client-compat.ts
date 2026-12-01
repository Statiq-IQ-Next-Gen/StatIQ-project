import { CHROMA_COLLECTION, getChromaClient, retrieveChromaDocuments } from "../src/lib/ai/chroma-rag";
import { DefaultEmbeddingFunction } from "@chroma-core/default-embed";
import type { Quantization } from "@chroma-core/default-embed";
import embeddingConfig from "../src/lib/ai/embedding-config.json";

async function main() {
  const retrievalStarted = performance.now();
  const results = await retrieveChromaDocuments("Which survey design is used in the synthetic fixture?", 3);
  const retrievalMs = Math.round(performance.now() - retrievalStarted);
  const fixture = results.find((result) => result.metadata.document_id === "ci-rag-compat-fixture");
  if (!fixture) throw new Error("Python ingestion result was not retrievable through the production web client");

  const collection = await getChromaClient().getCollection({
    name: CHROMA_COLLECTION,
    embeddingFunction: new DefaultEmbeddingFunction({
      modelName: embeddingConfig.modelName,
      revision: embeddingConfig.revision,
      dtype: embeddingConfig.dtype as Quantization,
    }),
  });
  const stored = await collection.get({ where: { document_id: "ci-rag-compat-fixture" }, include: ["embeddings"] });
  const vector = stored.embeddings?.[0];
  if (!vector || vector.length !== embeddingConfig.dimension) {
    throw new Error(`Expected ${embeddingConfig.dimension}-dimension embeddings from the Python ingestion path`);
  }
  process.stdout.write(JSON.stringify({ retrieved: true, retrievalMs, dimension: vector.length, collection: CHROMA_COLLECTION }) + "\n");
}

void main().catch((error) => {
  process.stderr.write(`Chroma client compatibility failed: ${error instanceof Error ? error.name : "unknown"}\n`);
  process.exitCode = 1;
});
