import { getDb, hasDb } from "@/db/client";
import { tutorConversations, tutorMessages } from "@/db/schema";
import { eq, desc, and, inArray } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface StoredMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  sources?: any[];
  engineLabel?: string;
  provider?: string;
  failoverOccurred?: boolean;
  failoverReason?: string;
  grounded?: boolean;
  sourceStatus?: "grounded" | "insufficient_evidence" | "out_of_scope" | "prompt_injection" | "unauthorized_data" | "source_unavailable";
  completionStatus?: "complete" | "incomplete" | "unknown";
  finishReason?: string;
  continuationDepth?: number;
  isContinuation?: boolean;
  createdAt: string;
}

export interface StoredConversation {
  id: string;
  userId?: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: StoredMessage[];
}

// In-memory persistent server-side store
const globalForTutor = globalThis as unknown as {
  __statiq_tutor_store?: Map<string, StoredConversation>;
};

export const tutorStore = globalForTutor.__statiq_tutor_store || new Map<string, StoredConversation>();
globalForTutor.__statiq_tutor_store = tutorStore;

export async function getConversationsForUser(userId: string = "default"): Promise<StoredConversation[]> {
  if (hasDb()) {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(tutorConversations)
        .where(eq(tutorConversations.userId, userId))
        .orderBy(desc(tutorConversations.updatedAt))
        .limit(50);

      const messages = rows.length ? await db.select().from(tutorMessages)
        .where(inArray(tutorMessages.conversationId, rows.map((row) => row.id)))
        .orderBy(tutorMessages.createdAt) : [];
      const messagesByConversation = new Map<string, typeof messages>();
      for (const message of messages) {
        const existing = messagesByConversation.get(message.conversationId) ?? [];
        existing.push(message);
        messagesByConversation.set(message.conversationId, existing);
      }
      const conversations = rows.map((row) => {
        const conv: StoredConversation = {
          id: row.id,
          userId: row.userId,
          title: row.title,
          createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
          updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
          messages: (messagesByConversation.get(row.id) ?? []).map((m) => {
            const meta = (m.metadata as any) || {};
            return {
              id: m.id,
              role: m.role as any,
              content: m.content,
              sources: meta.sources,
              engineLabel: meta.engineLabel,
              provider: meta.provider,
              failoverOccurred: meta.failoverOccurred,
              failoverReason: meta.failoverReason,
              grounded: meta.grounded,
              sourceStatus: meta.sourceStatus,
              completionStatus: meta.completionStatus,
              finishReason: meta.finishReason,
              continuationDepth: meta.continuationDepth,
              isContinuation: meta.isContinuation,
              createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
            };
          }),
        };
        tutorStore.set(row.id, conv);
        return conv;
      });
      return conversations;
    } catch (err) {
      if (process.env.NODE_ENV === "production") throw new Error("TUTOR_STORE_UNAVAILABLE");
      console.error("Hydrating tutor store from MySQL error:", err);
    }
  }

  const convs: StoredConversation[] = [];
  for (const conv of tutorStore.values()) {
    if (conv.userId === userId) {
      convs.push(conv);
    }
  }
  return convs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function getConversationById(id: string, userId?: string): Promise<StoredConversation | null> {
  const inMemory = tutorStore.get(id);
  if (inMemory) {
    if (userId && inMemory.userId !== userId) return null;
    if (!hasDb() || process.env.NODE_ENV !== "production") return inMemory;
  }

  if (hasDb()) {
    try {
      const db = getDb();
      const [row] = await db
        .select()
        .from(tutorConversations)
        .where(userId
          ? and(eq(tutorConversations.id, id), eq(tutorConversations.userId, userId))
          : eq(tutorConversations.id, id))
        .limit(1);

      if (row) {
        if (userId && row.userId !== userId) return null;
        const msgs = await db
          .select()
          .from(tutorMessages)
          .where(eq(tutorMessages.conversationId, row.id))
          .orderBy(tutorMessages.createdAt);

        const conv: StoredConversation = {
          id: row.id,
          userId: row.userId,
          title: row.title,
          createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
          updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
          messages: msgs.map((m) => {
            const meta = (m.metadata as any) || {};
            return {
              id: m.id,
              role: m.role as any,
              content: m.content,
              sources: meta.sources,
              engineLabel: meta.engineLabel,
              provider: meta.provider,
              failoverOccurred: meta.failoverOccurred,
              failoverReason: meta.failoverReason,
              grounded: meta.grounded,
              sourceStatus: meta.sourceStatus,
              completionStatus: meta.completionStatus,
              finishReason: meta.finishReason,
              continuationDepth: meta.continuationDepth,
              isContinuation: meta.isContinuation,
              createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
            };
          }),
        };
        tutorStore.set(id, conv);
        return conv;
      }
    } catch (err) {
      if (process.env.NODE_ENV === "production") throw new Error("TUTOR_STORE_UNAVAILABLE");
      console.error("Fetching tutor conversation from MySQL error:", err);
    }
  }

  return null;
}

export async function createConversation(id: string, title: string = "New Conversation", userId: string = "default"): Promise<StoredConversation> {
  if (process.env.NODE_ENV === "production" && !hasDb()) throw new Error("TUTOR_STORE_UNAVAILABLE");
  const existing = tutorStore.get(id);
  if (existing) return existing;

  const newConv: StoredConversation = {
    id,
    userId,
    title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [],
  };
  if (hasDb()) {
    try {
      await getDb().insert(tutorConversations).values({
        id,
        userId,
        title,
        createdAt: new Date(),
        updatedAt: new Date(),
      }).onDuplicateKeyUpdate({
        set: { title, updatedAt: new Date() },
      })
    } catch (err) {
      if (process.env.NODE_ENV === "production") throw new Error("TUTOR_STORE_UNAVAILABLE");
      console.error("MySQL createConversation error:", err);
    }
  }

  tutorStore.set(id, newConv);
  return newConv;
}

export async function addMessageToConversation(
  conversationId: string,
  message: Omit<StoredMessage, "createdAt"> & { createdAt?: string },
  userId: string = "default"
): Promise<StoredConversation> {
  let conv = tutorStore.get(conversationId);
  if (conv && conv.userId !== userId) {
    throw new Error("CONVERSATION_NOT_FOUND");
  }
  if (!conv) {
    const title = message.role === "user" ? (message.content.length > 40 ? message.content.slice(0, 37) + "..." : message.content) : "New Conversation";
    conv = await createConversation(conversationId, title, userId);
  }

  const nextTitle = message.role === "user" && (conv.title === "New Conversation" || conv.messages.length === 0)
    ? (message.content.length > 40 ? message.content.slice(0, 37) + "..." : message.content)
    : conv.title;

  const fullMsg: StoredMessage = {
    ...message,
    createdAt: message.createdAt || new Date().toISOString(),
  };

  if (hasDb()) {
    try {
      const db = getDb();
      await db.transaction(async (transaction) => {
        await transaction.insert(tutorConversations).values({
          id: conversationId,
          userId,
          title: nextTitle,
          updatedAt: new Date(),
        }).onDuplicateKeyUpdate({ set: { title: nextTitle, updatedAt: new Date() } });
        await transaction.insert(tutorMessages).values({
          id: message.id || randomUUID(),
          conversationId,
          role: message.role,
          content: message.content,
          metadata: {
            sources: message.sources,
            engineLabel: message.engineLabel,
            provider: message.provider,
            failoverOccurred: message.failoverOccurred,
            failoverReason: message.failoverReason,
            grounded: message.grounded,
            sourceStatus: message.sourceStatus,
            completionStatus: message.completionStatus,
            finishReason: message.finishReason,
            continuationDepth: message.continuationDepth,
            isContinuation: message.isContinuation,
          },
          createdAt: new Date(),
        });
      });
    } catch (err) {
      if (process.env.NODE_ENV === "production") throw new Error("TUTOR_STORE_UNAVAILABLE");
      console.error("Failed to persist tutor message to MySQL:", err);
    }
  }

  conv.title = nextTitle;
  conv.messages.push(fullMsg);
  conv.updatedAt = new Date().toISOString();
  tutorStore.set(conversationId, conv);
  return conv;
}

export async function deleteConversationById(id: string, userId: string): Promise<boolean> {
  const existing = await getConversationById(id);
  if (!existing || existing.userId !== userId) return false;
  if (hasDb()) {
    const db = getDb();
    await db.delete(tutorMessages).where(eq(tutorMessages.conversationId, id));
    await db.delete(tutorConversations).where(and(eq(tutorConversations.id, id), eq(tutorConversations.userId, userId)));
  }
  return tutorStore.delete(id);
}

export async function clearAllConversations(userId: string = "default"): Promise<void> {
  for (const [id, conv] of tutorStore.entries()) {
    if (conv.userId === userId) {
      await deleteConversationById(id, userId);
    }
  }
}


