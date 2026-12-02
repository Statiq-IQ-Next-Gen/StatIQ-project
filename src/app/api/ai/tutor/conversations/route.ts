import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { 
  getConversationsForUser, 
  createConversation,
  clearAllConversations
} from "@/lib/tutor-store";
import { randomUUID } from "node:crypto";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });

  const userId = session.id || session.email;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const convs = await getConversationsForUser(userId);

  return NextResponse.json({
    conversations: convs.map(c => ({
      id: c.id,
      title: c.title,
      updatedAt: c.updatedAt,
      messageCount: c.messages.length,
    }))
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });

  const userId = session.id || session.email;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = randomUUID();
  const title = "New Conversation";

  const conversation = await createConversation(id, title, userId);

  return NextResponse.json({
    conversation: {
      id: conversation.id,
      title: conversation.title,
      updatedAt: conversation.updatedAt,
    }
  });
}

export async function DELETE() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });

  const userId = session.id || session.email;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await clearAllConversations(userId);

  return NextResponse.json({ success: true, message: "All conversations cleared." });
}

