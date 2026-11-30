import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  int,
  json,
  index,
  unique,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";
import { employees } from "./org";
import { organizations } from "./org";
import { competencies } from "./competency";

export const documents = mysqlTable(
  "documents",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    organizationId: varchar("organization_id", { length: 36 }).notNull(),
    uploadedByEmployeeId: varchar("uploaded_by_employee_id", { length: 36 }),
    title: varchar("title", { length: 500 }).notNull(),
    fileType: varchar("file_type", { length: 20 }).notNull(),
    fileHash: varchar("file_hash", { length: 64 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }),
    sizeBytes: int("size_bytes"),
    storageKey: text("storage_key").notNull(),
    accessScope: varchar("access_scope", { length: 30 }).notNull().default("ORGANIZATION"),
    competencyId: varchar("competency_id", { length: 36 }),
    status: varchar("status", { length: 20 }).notNull().default("UPLOADED"),
    processingError: text("processing_error"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("documents_org_idx").on(t.organizationId),
  config1: index("documents_status_idx").on(t.status),
})
);

export const documentChunks = mysqlTable(
  "document_chunks",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    documentId: varchar("document_id", { length: 36 }).notNull(),
    chunkIndex: int("chunk_index").notNull(),
    content: text("content").notNull(),
    pageNumber: int("page_number"),
    section: varchar("section", { length: 255 }),
    tokenCount: int("token_count"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("document_chunks_document_idx").on(t.documentId),
})
);

export const documentEmbeddings = mysqlTable(
  "document_embeddings",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    chunkId: varchar("chunk_id", { length: 36 }).notNull(),
    embedding: json("embedding"),
    embeddingModel: varchar("embedding_model", { length: 100 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("document_embeddings_chunk_idx").on(t.chunkId),
  config1: unique("document_embeddings_chunk_id_unique").on(t.chunkId),
})
);

export const aiInteractions = mysqlTable(
  "ai_interactions",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    employeeId: varchar("employee_id", { length: 36 }),
    interactionType: varchar("interaction_type", { length: 50 }).notNull(),
    prompt: text("prompt"),
    retrievedChunkIds: json("retrieved_chunk_ids"),
    response: text("response"),
    model: varchar("model", { length: 100 }),
    latencyMs: int("latency_ms"),
    tokensUsed: int("tokens_used"),
    flaggedForInjection: int("flagged_for_injection").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("ai_interactions_employee_idx").on(t.employeeId),
  config1: index("ai_interactions_type_idx").on(t.interactionType),
})
);

export const documentsRelations = relations(documents, ({ many }) => ({
  chunks: many(documentChunks),
}));

export const documentChunksRelations = relations(documentChunks, ({ one }) => ({
  document: one(documents, { fields: [documentChunks.documentId], references: [documents.id] }),
  embedding: one(documentEmbeddings, {
    fields: [documentChunks.id],
    references: [documentEmbeddings.chunkId],
  }),
}));
