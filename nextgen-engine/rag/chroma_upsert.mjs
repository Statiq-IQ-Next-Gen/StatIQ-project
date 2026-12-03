import readline from "node:readline";
import { readFile } from "node:fs/promises";
import { ChromaClient } from "chromadb";
import { DefaultEmbeddingFunction } from "@chroma-core/default-embed";

const config = JSON.parse(await readFile(new URL("../../src/lib/ai/embedding-config.json", import.meta.url), "utf8"));
const host = process.env.CHROMA_HOST?.trim() ?? "";
const port = Number(process.env.CHROMA_PORT ?? "8000");
const collectionName = process.env.CHROMA_COLLECTION?.trim() || "StatlQAi123";
const production = process.env.RAILWAY_ENVIRONMENT === "production" || process.env.NODE_ENV === "production";
if (!host || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid Chroma service configuration");
if (production && !host.toLowerCase().endsWith(".railway.internal")) throw new Error("Production Chroma host must use Railway private DNS");
if (["localhost", "127.0.0.1", "::1"].includes(host.toLowerCase()) && process.env.ALLOW_LOCAL_CHROMA !== "1") throw new Error("Local Chroma requires explicit ALLOW_LOCAL_CHROMA=1");

const token = process.env.CHROMA_AUTH_TOKEN?.trim();
if (production && !token) throw new Error("Production CHROMA_AUTH_TOKEN is required");
const client = new ChromaClient({ host, port, headers: token ? { Authorization: `Bearer ${token}` } : undefined });
const embedder = new DefaultEmbeddingFunction({ modelName: config.modelName, revision: config.revision, dtype: config.dtype });
const collection = await client.getOrCreateCollection({
  name: collectionName,
  metadata: {
    embedding_model: config.modelName,
    embedding_revision: config.revision,
    embedding_dtype: config.dtype,
    embedding_dimension: config.dimension,
  },
  embeddingFunction: embedder,
});
const metadata = collection.metadata ?? {};
for (const [key, expected] of Object.entries({
  embedding_model: config.modelName,
  embedding_revision: config.revision,
  embedding_dtype: config.dtype,
  embedding_dimension: config.dimension,
})) {
  if (metadata[key] !== undefined && metadata[key] !== expected) throw new Error(`Incompatible collection metadata: ${key}`);
}

const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of input) {
  if (!line.trim()) continue;
  try {
    const payload = JSON.parse(line);
    if (!Array.isArray(payload.ids) || !Array.isArray(payload.documents) || !Array.isArray(payload.metadatas) ||
        payload.ids.length === 0 || payload.ids.length !== payload.documents.length || payload.ids.length !== payload.metadatas.length) {
      throw new Error("Invalid upsert batch");
    }
    if (payload.documents.some((document) => typeof document !== "string" || document.length > 1400)) throw new Error("Invalid chunk size");
    await collection.upsert(payload);
    process.stdout.write(JSON.stringify({ ok: true, count: payload.ids.length }) + "\n");
  } catch (error) {
    process.stdout.write(JSON.stringify({ ok: false, error_type: error instanceof Error ? error.name : "unknown" }) + "\n");
    process.stderr.write("Chroma upsert failed\n");
  }
}
