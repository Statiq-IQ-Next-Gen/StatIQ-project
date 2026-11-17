import { notFound } from "next/navigation";
import { db } from "@/db/store";
import { SecureQuizRunner } from "@/components/secure-assessment/secure-quiz-runner";
import { getDb, hasDb } from "@/db/client";
import { assessments } from "@/db/schema";
import { eq } from "drizzle-orm";

export default async function AssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let assessment: any = null;
  if (hasDb()) {
    try {
      const mysqlDb = getDb();
      const [asm] = await mysqlDb.select().from(assessments).where(eq(assessments.id, id)).limit(1);
      if (asm) assessment = asm;
    } catch (err) {
      console.error("Error fetching assessment from MySQL:", err);
    }
  }

  if (!assessment) {
    assessment = db.getAssessment(id);
  }

  if (!assessment) notFound();

  const questions = db
    .listQuestions(assessment.id)
    .filter((q) => q.status === "published")
    .map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: q.options,
      difficulty: q.difficulty,
    }));

  return (
    <div className="space-y-6 animate-fade-up max-w-5xl mx-auto pb-12 w-full">
      <SecureQuizRunner
        assessmentId={assessment.id}
        initialQuestions={questions}
        timeLimitMinutes={assessment.timeLimitMinutes || 15}
      />
    </div>
  );
}
