import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";
import { Notice } from "@/components/app-shell";
import { LearnerAssessmentsView } from "@/components/learner/learner-assessments-view";
import { redirect } from "next/navigation";
import { getDb, hasDb } from "@/db/client";
import { LearnerWorkspaceState } from "@/components/learner/learner-workspace-state";
import { ProductionAssessmentCatalogue, type ProductionAssessment } from "@/components/learner/production-assessment-catalogue";
import { assessmentQuestions, assessments, competencies as competencyTable, employees, questions } from "@/db/schema";
import { and, eq, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";
import { PUBLIC_LEARNER_ORGANIZATION } from "@/lib/auth/public-learner";
import { ensurePublicLearningCatalogue } from "@/lib/recommendations/public-learning-catalogue";

export const dynamic = "force-dynamic";

export default async function AssessmentsIndex() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect("/unauthorized");
  if (hasDb()) {
    let errorState: { title: string; description: string } | null = null;
    let catalogueProps: {
      assessments: ProductionAssessment[];
      baselineAssessment: Awaited<ReturnType<typeof prepareRoleBaselineAssessmentForLearner>> | null;
      targetRoleTitle: string | null;
    } | null = null;

    try {
      const learner = await loadMySqlRecommendationData(session.id);
      if (!learner) {
        errorState = { title: "Learner profile unavailable", description: "Your learner profile is not linked to a MySQL employee record, so assessments cannot be scoped safely." };
      } else {
        const db = getDb();
        if (learner.employee.organizationId === PUBLIC_LEARNER_ORGANIZATION.id) {
          await db.transaction((tx) => ensurePublicLearningCatalogue(tx, learner.employee.organizationId));
        }
        const baselineAssessment = learner.targetRole
          ? await prepareRoleBaselineAssessmentForLearner({
              employeeId: learner.employee.id,
              organizationId: learner.employee.organizationId,
              targetRoleId: learner.targetRole.id,
            })
          : null;
        const assessmentCreator = alias(employees, "assessment_creator");
        const rows = await db.select({
          id: assessments.id,
          title: assessments.title,
          description: assessments.description,
          competencyId: assessments.competencyId,
          competencyName: competencyTable.name,
          timeLimitMinutes: assessments.timeLimitMinutes,
          questionId: questions.id,
          prompt: questions.prompt,
          options: questions.options,
          correctOptionId: questions.correctOptionId,
        }).from(assessments)
          .innerJoin(assessmentQuestions, eq(assessmentQuestions.assessmentId, assessments.id))
          .innerJoin(questions, eq(questions.id, assessmentQuestions.questionId))
          .innerJoin(competencyTable, eq(competencyTable.id, questions.competencyId))
          .leftJoin(assessmentCreator, eq(assessmentCreator.id, assessments.createdByEmployeeId))
          .where(and(
            eq(questions.reviewStatus, "APPROVED"),
            eq(questions.competencyId, assessments.competencyId),
            or(isNull(assessments.createdByEmployeeId), eq(assessmentCreator.organizationId, learner.employee.organizationId)),
          ));
        const targetCompetencies = new Set(learner.competencies.map((item) => item.competencyId));
        const grouped = new Map<string, ProductionAssessment & { validQuestionIds: Set<string> }>();
        for (const row of rows) {
          if (learner.targetRole && !targetCompetencies.has(row.competencyId ?? "")) continue;
          let options: unknown = row.options;
          if (typeof options === "string") {
            try { options = JSON.parse(options); } catch { continue; }
          }
          const answerIndex = /^\d+$/.test(row.correctOptionId) ? Number(row.correctOptionId) : -1;
          if (!row.prompt.trim() || !Array.isArray(options) || options.length < 2 || !options.every((option) => typeof option === "string" && option.trim()) || answerIndex < 0 || answerIndex >= options.length) continue;
          const entry = grouped.get(row.id) ?? {
            id: row.id,
            title: row.title,
            description: row.description,
            questionCount: 0,
            timeLimitMinutes: row.timeLimitMinutes,
            competencyName: row.competencyName,
            validQuestionIds: new Set<string>(),
          };
          entry.validQuestionIds.add(row.questionId);
          grouped.set(row.id, entry);
        }
        const available: ProductionAssessment[] = [...grouped.values()]
          .filter((item) => item.validQuestionIds.size >= 5)
          .map(({ validQuestionIds, ...item }) => ({ ...item, questionCount: Math.min(validQuestionIds.size, 10) }));
        catalogueProps = {
          assessments: available,
          baselineAssessment,
          targetRoleTitle: learner.targetRole?.title ?? null,
        };
      }
    } catch {
      console.error("Failed to load reviewed learner assessments.");
      errorState = { title: "Assessments temporarily unavailable", description: "The reviewed assessment catalogue could not be loaded. Your results have not been changed." };
    }

    if (errorState) {
      return <LearnerWorkspaceState title={errorState.title} description={errorState.description} />;
    }
    if (catalogueProps) {
      return (
        <ProductionAssessmentCatalogue
          assessments={catalogueProps.assessments}
          baselineAssessment={catalogueProps.baselineAssessment}
          targetRoleTitle={catalogueProps.targetRoleTitle}
        />
      );
    }
  }
  const employee = session ? db.resolveEmployeeForSession(session) : null;
  const enrollments = employee ? db.listEnrollments(employee.id) : [];
  const allAssessments = db.listAssessments();

  // 1. Build list of assessments matching the learner's enrolled courses
  const enrolledAssessments: Array<{
    id: string;
    title: string;
    courseId?: string;
    courseTitle?: string;
    provider?: string;
    questionCount: number;
    adaptive: boolean;
    status: string;
    progressPercent: number;
  }> = [];

  for (const enr of enrollments) {
    const matchedAsm = allAssessments.find((a) => a.courseId === enr.courseId);
    const course = db.getCourse(enr.courseId);
    if (matchedAsm) {
      enrolledAssessments.push({
        id: matchedAsm.id,
        title: matchedAsm.title,
        courseId: enr.courseId,
        courseTitle: course?.title,
        provider: course?.provider,
        questionCount: matchedAsm.questionCount,
        adaptive: matchedAsm.adaptive,
        status: enr.status,
        progressPercent: enr.progressPercent,
      });
    } else if (course) {
      enrolledAssessments.push({
        id: `asm-${course.id}`,
        title: `${course.title} — Module Assessment`,
        courseId: course.id,
        courseTitle: course.title,
        provider: course.provider,
        questionCount: 5,
        adaptive: true,
        status: enr.status,
        progressPercent: enr.progressPercent,
      });
    }
  }

  // 2. All Benchmark Assessments
  const benchmarks = allAssessments.map((a) => {
    const course = a.courseId ? db.getCourse(a.courseId) : null;
    return {
      id: a.id,
      title: a.title,
      courseId: a.courseId,
      courseTitle: course?.title,
      provider: course?.provider,
      questionCount: a.questionCount,
      adaptive: a.adaptive,
    };
  });

  const competencies = db.listCompetencies().map((c) => ({ id: c.id, name: c.name }));

  return (
    <div className="space-y-6">
      <Notice />
      <LearnerAssessmentsView
        enrolledAssessments={enrolledAssessments}
        assessments={benchmarks}
        competencies={competencies}
      />
    </div>
  );
}
