import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/db";
import { aiInteractions } from "@/db/schema";
import { createCompletion } from "@/lib/ai/nextgen-client";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/read-json-body";

const bodySchema = z.object({ question: z.string().trim().min(1).max(8_000) });

export async function POST(req: NextRequest) {
  const user = await getSession(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await readJsonBody(req, 16 * 1024);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "Question required." }, { status: 400 });
  }
  const question = parsed.data.question;

  try {
    const startTime = Date.now();
    const completion = await createCompletion([
      { role: "system", content: "You are StatIQ's general statistical learning tutor. No approved source context was retrieved. Explain concepts clearly, do not invent official statistics or citations, and identify unverified or time-sensitive claims." },
      { role: "user", content: question },
    ], { temperature: 0.2, userId: user.userId });
    const answer = `No approved document evidence was retrieved, so this response is general and unverified. ${completion.content}`;
    const latencyMs = Date.now() - startTime;

    // Log the interaction
    await db.insert(aiInteractions).values({
      employeeId: user.employeeId ?? null,
      interactionType: "TUTOR",
      prompt: question,
      retrievedChunkIds: [],
      response: answer,
      model: completion.modelUsed,
      latencyMs,
      tokensUsed: 0,
    });

    return NextResponse.json({ answer, grounded: false, sources: [] });

  } catch (error) {
    console.error("AI Tutor Error:", error);
    return NextResponse.json({ error: "An error occurred while generating the answer." }, { status: 500 });
  }
}
