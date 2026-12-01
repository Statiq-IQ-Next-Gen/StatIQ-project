import { getDb, hasDb } from "@/db/client";
import { tutorConversations, tutorMessages } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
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
  // If memory store is empty and MySQL is available, hydrate from MySQL
  if (tutorStore.size === 0 && hasDb()) {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(tutorConversations)
        .orderBy(desc(tutorConversations.updatedAt));

      for (const row of rows) {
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
              createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
            };
          }),
        };
        tutorStore.set(row.id, conv);
      }
    } catch (err) {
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
    return !userId || inMemory.userId === userId ? inMemory : null;
  }

  if (hasDb()) {
    try {
      const db = getDb();
      const [row] = await db
        .select()
        .from(tutorConversations)
        .where(eq(tutorConversations.id, id))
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
              createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
            };
          }),
        };
        tutorStore.set(id, conv);
        return conv;
      }
    } catch (err) {
      console.error("Fetching tutor conversation from MySQL error:", err);
    }
  }

  return null;
}

export function createConversation(id: string, title: string = "New Conversation", userId: string = "default"): StoredConversation {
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
  tutorStore.set(id, newConv);

  if (hasDb()) {
    getDb()
      .insert(tutorConversations)
      .values({
        id,
        userId,
        title,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onDuplicateKeyUpdate({
        set: { title, updatedAt: new Date() },
      })
      .catch((err) => console.error("MySQL createConversation error:", err));
  }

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
    conv = createConversation(conversationId, title, userId);
  }

  // Update title if it's the first user message
  if (message.role === "user" && (conv.title === "New Conversation" || conv.messages.length === 0)) {
    conv.title = message.content.length > 40 ? message.content.slice(0, 37) + "..." : message.content;
  }

  const fullMsg: StoredMessage = {
    ...message,
    createdAt: message.createdAt || new Date().toISOString(),
  };

  conv.messages.push(fullMsg);
  conv.updatedAt = new Date().toISOString();
  tutorStore.set(conversationId, conv);

  if (hasDb()) {
    try {
      const db = getDb();
      await db
        .insert(tutorConversations)
        .values({
          id: conversationId,
          userId,
          title: conv.title,
          updatedAt: new Date(),
        })
        .onDuplicateKeyUpdate({
          set: {
            title: conv.title,
            updatedAt: new Date(),
          },
        });

      await db.insert(tutorMessages).values({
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
        },
        createdAt: new Date(),
      });
    } catch (err) {
      console.error("Failed to persist tutor message to MySQL:", err);
    }
  }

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


