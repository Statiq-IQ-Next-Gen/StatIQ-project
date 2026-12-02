import { notFound, redirect } from "next/navigation";
import { db } from "@/db/store";
import { SecureQuizRunner } from "@/components/secure-assessment/secure-quiz-runner";
import { getDb, hasDb } from "@/db/client";
import { assessmentQuestions, assessments, competencies, employees, questions } from "@/db/schema";
import { and, eq, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { getSession } from "@/lib/auth/session";
import { LearnerWorkspaceState } from "@/components/learner/learner-workspace-state";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";

export default async function AssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect("/unauthorized");
  const { id } = await params;

  if (hasDb()) {
    try {
      const database = getDb();
      const [learner] = await database.select({ organizationId: employees.organizationId })
        .from(employees).where(and(eq(employees.userId, session.id), eq(employees.isSynthetic, false))).limit(1);
      if (!learner) return <LearnerWorkspaceState title="Learner profile unavailable" description="Your profile must be linked before an assessment can be opened." actionHref="/learner/onboarding" actionLabel="Review profile" />;
      const [assessment] = await database.select({ id: assessments.id, title: assessments.title, timeLimitMinutes: assessments.timeLimitMinutes, competencyId: assessments.competencyId })
        .from(assessments).where(eq(assessments.id, id)).limit(1);
      if (!assessment) return <LearnerWorkspaceState title="Assessment not found" description="This assessment is no longer available." actionHref="/learner/assessments" actionLabel="Return to assessments" />;
      const learnerData = await loadMySqlRecommendationData(session.id);
      if (!learnerData) return <LearnerWorkspaceState title="Learner profile unavailable" description="Your profile must be linked before an assessment can be opened." actionHref="/learner/onboarding" actionLabel="Review profile" />;
      if (learnerData.targetRole && !learnerData.competencies.some((competency) => competency.competencyId === assessment.competencyId)) {
        return <LearnerWorkspaceState title="Assessment not available for this goal" description="Choose an assessment mapped to a competency in your selected target role." actionHref="/learner/assessments" actionLabel="Return to assessments" />;
      }
      const creator = alias(employees, "assessment_creator");
      const rows = await database.select({
        id: questions.id,
        prompt: questions.prompt,
        options: questions.options,
        correctOptionId: questions.correctOptionId,
      }).from(assessmentQuestions)
        .innerJoin(assessments, eq(assessments.id, assessmentQuestions.assessmentId))
        .innerJoin(questions, eq(questions.id, assessmentQuestions.questionId))
        .leftJoin(creator, eq(creator.id, assessments.createdByEmployeeId))
        .where(and(
          eq(assessmentQuestions.assessmentId, assessment.id),
          eq(questions.reviewStatus, "APPROVED"),
          eq(questions.competencyId, assessments.competencyId),
          or(isNull(assessments.createdByEmployeeId), eq(creator.organizationId, learner.organizationId)),
        ));
      const validQuestionIds = new Set<string>();
      for (const question of rows) {
        let options: unknown = question.options;
        if (typeof options === "string") {
          try { options = JSON.parse(options); } catch { continue; }
        }
        const answerIndex = /^\d+$/.test(question.correctOptionId) ? Number(question.correctOptionId) : -1;
        if (question.prompt.trim() && Array.isArray(options) && options.length >= 2 && options.every((option) => typeof option === "string" && option.trim()) && answerIndex >= 0 && answerIndex < options.length) validQuestionIds.add(question.id);
      }
      if (validQuestionIds.size < 5) return <LearnerWorkspaceState title="Assessment not ready" description="This assessment needs at least five reviewed, correctly keyed questions before it can be taken. No sample questions will be substituted." actionHref="/learner/assessments" actionLabel="Return to assessments" />;
      return <div className="mx-auto w-full max-w-5xl"><SecureQuizRunner assessmentId={assessment.id} initialQuestions={[]} timeLimitMinutes={assessment.timeLimitMinutes || 15} /></div>;
    } catch {
      console.error("Failed to load reviewed learner assessment.");
      return <LearnerWorkspaceState title="Assessment temporarily unavailable" description="The reviewed question set could not be loaded. Your assessment history was not changed." actionHref="/learner/assessments" actionLabel="Return to assessments" />;
    }
  }
  const assessment = db.getAssessment(id);
  if (!assessment) notFound();

  const demoQuestions = db.listQuestions(assessment.id)
    .filter((q) => q.status === "published")
    .map((q) => ({ id: q.id, prompt: q.prompt, options: q.options, difficulty: q.difficulty }));

  return (
    <div className="space-y-6 animate-fade-up max-w-5xl mx-auto pb-12 w-full">
      <SecureQuizRunner
        assessmentId={assessment.id}
        initialQuestions={demoQuestions}
        timeLimitMinutes={15}
      />
    </div>
  );
}
