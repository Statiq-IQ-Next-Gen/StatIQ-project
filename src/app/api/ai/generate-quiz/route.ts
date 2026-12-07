import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { generateMcqsWithAI, validateQuestion } from "@/lib/ai/quiz";
import { getSession } from "@/lib/auth/session";
import { readJsonBody } from "@/lib/http/read-json-body";
import { consumeRateLimit } from "@/lib/http/rate-limit";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.id || session.email;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = consumeRateLimit(`quiz:${userId}`, 6, 60_000);
  if (!limit.allowed) return NextResponse.json({ error: "Please wait before generating more questions." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  try {
    const parsed = await readJsonBody(request, 8 * 1024);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    const body = parsed.value;
    const topic = String(body.topic || "National statistical methods").trim().slice(0, 300);
    const competencyId = String(body.competencyId || "c-stat-methods").trim().slice(0, 100);
    const difficulty = (body.difficulty === "easy" || body.difficulty === "hard") ? body.difficulty : "medium";
    const requestedCount = Number(body.count || 5);
    const count = Number.isInteger(requestedCount) ? Math.max(1, Math.min(requestedCount, 20)) : 5;

    const { retrieveChromaDocuments } = await import("@/lib/ai/chroma-rag");
    const retrievedDocs = await retrieveChromaDocuments(`${topic} ${competencyId}`, 1);
    if (retrievedDocs.length === 0) {
      return NextResponse.json({ status: "insufficient_evidence", error: "The approved knowledge base does not contain enough relevant evidence to generate sourced questions." }, { status: 422 });
    }
    const excerpt = `Publisher: ${retrievedDocs[0].publisher}\nSource URL: ${retrievedDocs[0].sourceUrl}\nTitle: ${retrievedDocs[0].title}\nContent: ${retrievedDocs[0].content}`;

    const questions = await generateMcqsWithAI({
      topic,
      competencyId,
      difficulty,
      count,
      sourceExcerpt: excerpt,
      sourceDocId: retrievedDocs[0].id,
      sourceEvidence: {
        document_id: String(retrievedDocs[0].metadata.document_id),
        title: retrievedDocs[0].title,
        publisher: retrievedDocs[0].publisher,
        source_url: retrievedDocs[0].sourceUrl,
        source_classification: String(retrievedDocs[0].metadata.source_classification),
        content: retrievedDocs[0].content,
      },
      userId,
    });

    const validated = questions.map((question: any) => ({
      ...question,
      validation: validateQuestion(question),
    }));

    // If user is a trainer or admin, persist to question bank
    if (session.role === "TRAINER" || session.role === "ORG_ADMIN" || session.role === "SUPER_ADMIN") {
      db.addQuestions(questions);
    }

    return NextResponse.json({ ok: true, questions: validated });
  } catch (error: any) {
    console.error("[GENERATE_QUIZ_ERROR]", { errorType: error instanceof Error ? error.name : "unknown" });
    return NextResponse.json({ error: "Failed to generate source-backed AI MCQs." }, { status: 503 });
  }
}

