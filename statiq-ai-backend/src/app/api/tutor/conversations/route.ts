import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSession } from "@/lib/auth/session";
import { db } from "@/db";
import { tutorConversations } from "@/db/schema/tutor";
import { eq, desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session?.userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.userId;

  try {
    const conversations = await db
      .select({
        id: tutorConversations.id,
        title: tutorConversations.title,
        updatedAt: tutorConversations.updatedAt,
      })
      .from(tutorConversations)
      .where(eq(tutorConversations.userId, userId))
      .orderBy(desc(tutorConversations.updatedAt))
      .limit(50);

    return NextResponse.json({ conversations });
  } catch {
    return NextResponse.json({ error: "Failed to load conversations." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session?.userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.userId;

  try {
    const conversationId = randomUUID();
    const createdAt = new Date();
    await db
      .insert(tutorConversations)
      .values({
        id: conversationId,
        userId,
        title: "New Conversation",
        createdAt,
        updatedAt: createdAt,
      });
    const conversation = { id: conversationId, title: "New Conversation", updatedAt: createdAt };

    return NextResponse.json({ conversation });
  } catch {
    return NextResponse.json({ error: "Failed to create conversation." }, { status: 500 });
  }
}
