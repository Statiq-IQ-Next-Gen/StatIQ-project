import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasDb } from "@/db/client";
import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";
import { BACKEND_URL } from "@/lib/backend";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { SESSION_COOKIE } from "@/lib/auth/token";
import { LearnerDashboardView } from "@/components/learner/learner-dashboard-view";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { getLiveRecommendationsForLearner, getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";
import { PUBLIC_LEARNER_ORGANIZATION } from "@/lib/auth/public-learner";
import { getDb } from "@/db/client";
import { ensurePublicLearningCatalogue } from "@/lib/recommendations/public-learning-catalogue";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";
import { aggregateAssessedCompetenciesByDomain } from "@/lib/learner/dashboard-metrics";

export const dynamic = "force-dynamic";

type Gap = {
  competencyId: string;
  competencyName: string;
  currentScore: number;
  requiredLevel: number;
  gap: number;
  isCritical?: boolean;
  severity?: string;
  priorityScore?: number | null;
  priorityLevel?: string | null;
};

export type NextGenDashboardRecommendation = {
  rank: number;
  researchCourseId: string;
  researchCourseTitle: string;
  competency: string;
  currentScore: number;
  requiredScore: number;
  gap: number;
  priorityScore: number;
  finalScore: number;
  recommendationReason: string;
  existingCourseId: string;
  difficulty: string | null;
  durationHours: number | null;
};

async function loadPostgresLearner(token: string) {
  const authHeaders = {
    Authorization: `Bearer ${token}`,
  };

  const meRes = await fetch(
    `${BACKEND_URL}/api/me`,
    {
      headers: authHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!meRes.ok) return null;

  const me = (await meRes.json()) as {
    employee: {
      id: string;
      name: string;
      designation: string | null;
      department: string | null;
      jobRoleId: string | null;
      jobRole: string | null;
      synthetic: boolean;
    } | null;
  };

  if (!me.employee?.id || !me.employee.jobRoleId) {
    return {
      me,
      gaps: [] as Gap[],
      readiness: 0,
    };
  }

  const q =
    `employeeId=${encodeURIComponent(me.employee.id)}` +
    `&jobRoleId=${encodeURIComponent(me.employee.jobRoleId)}`;

  const [gapsRes, readyRes] = await Promise.all([
    fetch(
      `${BACKEND_URL}/api/skill-gap?${q}`,
      {
        headers: authHeaders,
        cache: "no-store",
      }
    ),
    fetch(
      `${BACKEND_URL}/api/role-readiness?${q}`,
      {
        headers: authHeaders,
        cache: "no-store",
      }
    ),
  ]);

  const gapsJson = gapsRes.ok
    ? await gapsRes.json()
    : { gaps: [] };

  const readyJson = readyRes.ok
    ? await readyRes.json()
    : { overallReadiness: 0 };

  return {
    me,
    gaps: (gapsJson.gaps ?? []) as Gap[],
    readiness: Number(
      readyJson.overallReadiness ?? 0
    ),
  };
}

/** Calls the authenticated deterministic recommendation service without a request back through the public web host. */
async function loadNextGenRecommendations(
  userId: string,
  courses: Map<string, { difficulty: string | null; durationHours: number | null }> = new Map(),
  learnerData?: NonNullable<Awaited<ReturnType<typeof loadMySqlRecommendationData>>>,
): Promise<NextGenDashboardRecommendation[]> {
  try {
    const result = await getLiveRecommendationsForLearner(userId, 5, learnerData);
    if (!result.ok) return [];
    const payload = result.data.recommendations as { recommendations?: Array<Record<string, unknown>> } | undefined;
    return (payload?.recommendations ?? []).slice(0, 3).flatMap((item) => {
      const courseId = typeof item.course_id === "string" ? item.course_id : "";
      const courseTitle = typeof item.course_title === "string" ? item.course_title : "";
      if (!courseId || !courseTitle) return [];
      const course = courses.get(courseId);
      return [{
        rank: Number(item.rank ?? 0),
        researchCourseId: String(item.research_course_id ?? item.course_id),
        researchCourseTitle: courseTitle,
        competency: String(item.competency ?? "Related competency"),
        currentScore: Number(item.current_score ?? 0),
        requiredScore: Number(item.required_score ?? 0),
        gap: Number(item.gap_score ?? 0),
        priorityScore: Number(item.gap_priority_score ?? 0),
        finalScore: Number(item.final_score ?? 0),
        recommendationReason: String(item.recommendation_reason ?? "Selected from your recorded competency gaps."),
        existingCourseId: courseId,
        difficulty: course?.difficulty ?? null,
        durationHours: course?.durationHours ?? null,
      }];
    });
  } catch {
    console.error("Failed to load learner dashboard recommendations.");
    return [];
  }
}

export default async function LearnerHome() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }
  if (!session.employeeId && !hasDb()) redirect("/learner/onboarding");

  if (hasDb()) {
    let data: Awaited<ReturnType<typeof loadMySqlRecommendationData>> | null = null;
    let dashboardDataUnavailable = false;
    try {
      data = await loadMySqlRecommendationData(session.id);
    } catch {
      console.error("Failed to load MySQL learner dashboard data.");
      dashboardDataUnavailable = true;
    }
    if (dashboardDataUnavailable) {
      return <LearnerDashboardUnavailable message="Your learner dashboard data is temporarily unavailable. Please try again shortly." />;
    }
    if (!data) {
      return <LearnerDashboardUnavailable message="Your learner profile is not linked yet. Complete the account setup step to continue." />;
    }

    if (data.employee.organizationId === PUBLIC_LEARNER_ORGANIZATION.id) {
      await getDb().transaction((tx) => ensurePublicLearningCatalogue(tx, data.employee.organizationId));
    }

    const baselineAssessment = data.targetRole
      ? await prepareRoleBaselineAssessmentForLearner({
          employeeId: data.employee.id,
          organizationId: data.employee.organizationId,
          targetRoleId: data.targetRole.id,
        }).catch(() => null)
      : null;

    const liveGapResult = data.targetRole && data.roleRequirementsConfigured
      ? await getLiveSkillGapsForLearner(session.id, data)
      : null;
    const liveGapData = liveGapResult?.ok ? liveGapResult.data : null;
    const courseById = new Map(data.catalog.map((course) => [course.id, course]));
    const nextGenRecommendations = data.targetRole && data.roleRequirementsConfigured
      ? await loadNextGenRecommendations(session.id, new Map(data.catalog.map((course) => [course.id, { difficulty: course.difficulty, durationHours: course.durationHours }])), data)
      : [];
    const scored = data.competencies.filter((item) => item.assessed);
    const categoryScores = aggregateAssessedCompetenciesByDomain(data.competencies);
    const gaps = (liveGapData?.gaps ?? []).flatMap((item) => {
      if (!item.assessed || item.currentScore === null || item.gap === null || item.gap <= 0) return [];
      return [{
        competencyId: item.competencyId,
        competencyName: item.name,
        currentScore: item.currentScore,
        requiredLevel: item.targetScore,
        gap: item.gap,
        isCritical: item.priority === 3,
        priorityScore: item.priorityScore,
        priorityLevel: item.priorityScore === null ? null : item.priorityScore >= 80 ? "High" : item.priorityScore >= 40 ? "Medium" : "Low",
      }];
    }).sort((left, right) => (right.priorityScore ?? -1) - (left.priorityScore ?? -1));
    const goalMessage = !data.targetRole
      ? "Choose a target role in your profile to see role-specific gaps and readiness."
      : !liveGapData
        ? "Live role analysis is temporarily unavailable. Your profile and courses remain available."
        : liveGapData.roleReadiness === null
        ? "Complete a baseline assessment to calculate your role readiness."
        : "Based on your saved target role and recorded assessment results.";

    return (
      <LearnerDashboardView
        emp={{
          id: data.employee.id,
          name: data.employee.name,
          designation: data.employee.designation,
          department: null,
          jobRoleId: data.targetRole?.id ?? null,
          jobRole: data.targetRole?.title ?? null,
          currentRole: data.currentRole?.title ?? null,
          organizationName: data.employee.organizationId === PUBLIC_LEARNER_ORGANIZATION.id ? PUBLIC_LEARNER_ORGANIZATION.name : "Organization linked",
          synthetic: false,
          careerGoal: goalMessage,
        }}
        profileCompleted={data.profileCompleted}
        baselineAssessment={baselineAssessment ? {
          assessmentId: baselineAssessment.assessmentId,
          title: baselineAssessment.title,
          questionCount: baselineAssessment.questionCount,
          allAssessed: baselineAssessment.allCompetenciesAlreadyAssessed,
        } : null}
        gaps={gaps}
        readiness={liveGapData && liveGapData.roleReadiness !== null && Number.isFinite(liveGapData.roleReadiness) ? liveGapData.roleReadiness : null}
        competenciesScored={scored.length}
        competenciesRequired={data.competencies.length}
        categoryScores={categoryScores}
        assessmentHistory={data.assessmentHistory.slice(0, 5).map((attempt) => ({
          id: `${attempt.assessment_id}-${attempt.started_at}`,
          title: attempt.title,
          status: attempt.status,
          scorePercent: attempt.score_percent === null ? null : Number(attempt.score_percent),
          startedAt: attempt.started_at,
          submittedAt: attempt.submitted_at,
        }))}
        unreadCount={0}
        enrollments={data.history.map((item, index) => {
          const course = courseById.get(item.course_id);
          return {
            id: `${data.employee.id}-${item.course_id}-${index}`,
            courseId: item.course_id,
            status: item.status.trim().toLowerCase().replace(/[ -]+/g, "_"),
            learningHours: Number(item.learning_hours) || 0,
            progressPercent: item.progress_percent,
            lastAccessedAt: item.last_accessed_at,
            course: course ? {
              id: course.id,
              title: course.title,
              provider: "INTERNAL",
              durationHours: course.durationHours,
            } : undefined,
          };
        })}
        nextGenRecommendations={nextGenRecommendations}
      />
    );
  }

  if (process.env.NODE_ENV === "production") {
    return <LearnerDashboardUnavailable message="Your learner dashboard data is unavailable because the production database is not configured." />;
  }

  /*
   * Load the Next Gen recommendations from the
   * actual logged-in learner state.
   */
  const nextGenRecommendations =
    await loadNextGenRecommendations(session.id);

  const token =
    (await cookies()).get(
      SESSION_COOKIE
    )?.value;

  const fromApi = token
    ? await loadPostgresLearner(token).catch(
        () => null
      )
    : null;

  /*
   * ---------------------------------------------------------
   * PostgreSQL / backend learner
   * ---------------------------------------------------------
   */

  if (fromApi?.me.employee) {
    const emp = fromApi.me.employee;

    return (
      <LearnerDashboardView
        emp={{
          id: emp.id,
          name: emp.name,
          designation: emp.designation,
          department: emp.department,
          jobRoleId: emp.jobRoleId,
          jobRole: emp.jobRole,
          synthetic: emp.synthetic,
        }}
        gaps={fromApi.gaps}
        readiness={fromApi.readiness}
        unreadCount={2}
        nextGenRecommendations={
          nextGenRecommendations
        }
      />
    );
  }

  /*
   * ---------------------------------------------------------
   * Local / demo learner
   * ---------------------------------------------------------
   */

  const employee =
    db.resolveEmployeeForSession(session);

  const snap =
    learnerSnapshot(employee);

  const unreadCount =
    db.countUnreadNotifications(
      session.id
    );

  return (
    <LearnerDashboardView
      emp={{
        id: employee.id,
        name: employee.name,
        designation:
          employee.designation,
        department:
          snap.department?.name || null,
        jobRoleId:
          employee.targetRoleId || null,
        jobRole:
          snap.targetRole?.name || null,
        synthetic: false,
        careerGoal:
          employee.careerGoal,
      }}
      gaps={snap.gaps.map((g) => ({
        competencyId:
          g.competencyId,

        competencyName:
          g.competencyName,

        currentScore:
          g.currentScore,

        requiredLevel:
          g.requiredScore,

        gap:
          g.gap,

        severity:
          g.severity,
      }))}
      readiness={snap.readiness}
      unreadCount={unreadCount}
      enrollments={snap.enrollments.map(
        (e) => {
          const course =
            db.getCourse(
              e.courseId
            );

          return {
            id: e.id,
            courseId: e.courseId,
            status: e.status,
            learningHours:
              e.learningHours,

            course: course
              ? {
                  id: course.id,
                  title: course.title,
                  provider:
                    course.provider,
                  durationHours:
                    course.durationHours,
                }
              : undefined,
          };
        }
      )}
      categoryScores={snap.categoryScores.map(
        (c) => ({
          categoryId:
            c.categoryId,

          name:
            c.name,

          score:
            c.score,
        })
      )}
      recommendations={snap.recommendations.map(
        (r) => ({
          courseId:
            r.courseId,

          course: r.course
            ? {
                id:
                  r.course.id,

                title:
                  r.course.title,

                provider:
                  r.course.provider,

                durationHours:
                  r.course.durationHours,
              }
            : undefined,

          explanation: {
            why:
              r.explanation.why,
          },
        })
      )}
      nextGenRecommendations={
        nextGenRecommendations
      }
    />
  );
}

function LearnerDashboardUnavailable({ message }: { message: string }) {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-surface-container p-8 text-on-surface">
      <h1 className="text-2xl font-semibold">Learner data unavailable</h1>
      <p className="mt-3 text-on-surface-variant">{message}</p>
      <a className="mt-6 inline-flex min-h-11 items-center rounded-xl border border-white/15 px-4" href="/learner/onboarding">Review learner setup</a>
    </section>
  );
}
