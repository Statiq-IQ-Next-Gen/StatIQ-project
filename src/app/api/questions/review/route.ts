import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, hasDb } from "@/db/client";
import { questions } from "@/db/schema";
import { db } from "@/db/store";
import { canAccess, getSession } from "@/lib/auth/session";
import { resolveEmployeeId } from "@/lib/assessment/secure-session";

const reviewSchema = z.object({
  id: z.string().min(1).max(64),
  status: z.enum(["APPROVED", "REJECTED", "PENDING_REVIEW", "published", "draft", "rejected"]),
}).strict();

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid question id and review status are required" }, { status: 400 });
  }

  if (hasDb()) {
    const database = getDb();
    const mappedStatus =
      parsed.data.status === "published" ? "APPROVED"
        : parsed.data.status === "draft" ? "PENDING_REVIEW"
          : parsed.data.status === "rejected" ? "REJECTED"
            : parsed.data.status;

    const [existing] = await database
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.id, parsed.data.id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const reviewerEmployeeId = await resolveEmployeeId(session);
    await database
      .update(questions)
      .set({
        reviewStatus: mappedStatus,
        reviewedByEmployeeId: reviewerEmployeeId,
      })
      .where(eq(questions.id, parsed.data.id));

    return NextResponse.json({
      success: true,
      question: { id: parsed.data.id, reviewStatus: mappedStatus, reviewedByEmployeeId: reviewerEmployeeId },
    });
  }

  const question = db.updateQuestionStatus(parsed.data.id, parsed.data.status as "draft" | "published");
  return NextResponse.json({ question });
}
