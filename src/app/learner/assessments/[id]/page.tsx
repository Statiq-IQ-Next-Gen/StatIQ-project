import { notFound, redirect } from "next/navigation";
import { db } from "@/db/store";
import { SecureQuizRunner } from "@/components/secure-assessment/secure-quiz-runner";
import { getDb, hasDb } from "@/db/client";
import { assessmentQuestions, assessments, employees, questions } from "@/db/schema";
import { and, eq, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { getSession } from "@/lib/auth/session";
import { LearnerWorkspaceState } from "@/components/learner/learner-workspace-state";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { validateProductionQuestion } from "@/lib/assessment/question-bank";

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
    let errorState: { title: string; description: string; actionHref?: string; actionLabel?: string } | null = null;
    let readyQuiz: { id: string; timeLimitMinutes: number } | null = null;

    try {
      const database = getDb();
      const [learner] = await database.select({ id: employees.id, organizationId: employees.organizationId })
        .from(employees).where(and(eq(employees.userId, session.id), eq(employees.isSynthetic, false))).limit(1);
      if (!learner) {
        errorState = { title: "Learner profile unavailable", description: "Your profile must be linked before an assessment can be opened.", actionHref: "/learner/onboarding", actionLabel: "Review profile" };
      } else {
        const [assessment] = await database.select({
          id: assessments.id,
          title: assessments.title,
          timeLimitMinutes: assessments.timeLimitMinutes,
          competencyId: assessments.competencyId,
          assessmentKind: assessments.assessmentKind,
          targetRoleId: assessments.targetRoleId,
          assignedEmployeeId: assessments.assignedEmployeeId,
        }).from(assessments).where(eq(assessments.id, id)).limit(1);
        if (!assessment) {
          errorState = { title: "Assessment not found", description: "This assessment is no longer available.", actionHref: "/learner/assessments", actionLabel: "Return to assessments" };
        } else if (assessment.assignedEmployeeId && assessment.assignedEmployeeId !== learner.id) {
          errorState = { title: "Assessment unavailable", description: "This personalized assessment is assigned to another learner profile.", actionHref: "/learner/assessments", actionLabel: "Return to assessments" };
        } else {
          const learnerData = await loadMySqlRecommendationData(session.id);
          if (!learnerData) {
            errorState = { title: "Learner profile unavailable", description: "Your profile must be linked before an assessment can be opened.", actionHref: "/learner/onboarding", actionLabel: "Review profile" };
          } else {
            const isRoleBaseline = assessment.assessmentKind === "BASELINE_ROLE" || assessment.assessmentKind === "SUPPLEMENTARY_ROLE" || !assessment.competencyId;
            if (!isRoleBaseline && learnerData.targetRole && !learnerData.competencies.some((competency) => competency.competencyId === assessment.competencyId)) {
              errorState = { title: "Assessment not available for this goal", description: "Choose an assessment mapped to a competency in your selected target role.", actionHref: "/learner/assessments", actionLabel: "Return to assessments" };
            } else {
              const creator = alias(employees, "assessment_creator");
              const baseConditions = [
                eq(assessmentQuestions.assessmentId, assessment.id),
                eq(questions.reviewStatus, "APPROVED"),
                or(isNull(assessments.createdByEmployeeId), eq(creator.organizationId, learner.organizationId)),
              ];
              if (assessment.competencyId) {
                baseConditions.push(eq(questions.competencyId, assessment.competencyId));
              }
              const rows = await database.select({
                id: questions.id,
                competencyId: questions.competencyId,
                prompt: questions.prompt,
                options: questions.options,
                correctOptionId: questions.correctOptionId,
                explanation: questions.explanation,
                difficulty: questions.difficulty,
                reviewStatus: questions.reviewStatus,
                maxMarks: questions.maxMarks,
                secondaryCompetencies: questions.secondaryCompetencies,
              }).from(assessmentQuestions)
                .innerJoin(assessments, eq(assessments.id, assessmentQuestions.assessmentId))
                .innerJoin(questions, eq(questions.id, assessmentQuestions.questionId))
                .leftJoin(creator, eq(creator.id, assessments.createdByEmployeeId))
                .where(and(...baseConditions));
              const validQuestionIds = new Set<string>();
              for (const question of rows) {
                if (validateProductionQuestion(question)) validQuestionIds.add(question.id);
              }
              const minimumQuestions = isRoleBaseline ? 1 : 5;
              if (validQuestionIds.size < minimumQuestions) {
                errorState = { title: "Assessment not ready", description: "This assessment needs reviewed, correctly keyed questions before it can be taken. No sample questions will be substituted.", actionHref: "/learner/assessments", actionLabel: "Return to assessments" };
              } else {
                readyQuiz = { id: assessment.id, timeLimitMinutes: assessment.timeLimitMinutes || 20 };
              }
            }
          }
        }
      }
    } catch {
      console.error("Failed to load reviewed learner assessment.");
      errorState = { title: "Assessment temporarily unavailable", description: "The reviewed question set could not be loaded. Your assessment history was not changed.", actionHref: "/learner/assessments", actionLabel: "Return to assessments" };
    }

    if (errorState) {
      return <LearnerWorkspaceState title={errorState.title} description={errorState.description} actionHref={errorState.actionHref} actionLabel={errorState.actionLabel} />;
    }
    if (readyQuiz) {
      return <div className="mx-auto w-full max-w-5xl"><SecureQuizRunner assessmentId={readyQuiz.id} initialQuestions={[]} timeLimitMinutes={readyQuiz.timeLimitMinutes} /></div>;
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
