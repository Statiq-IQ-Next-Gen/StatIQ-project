import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasDb } from "@/db/client";
import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";
import { BACKEND_URL } from "@/lib/backend";
import { getAppBaseUrl } from "@/lib/app-base-url";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { SESSION_COOKIE } from "@/lib/auth/token";
import { LearnerDashboardView } from "@/components/learner/learner-dashboard-view";
import { enrichRecommendationWithExistingCourse } from "@/lib/nextgen-course-mapping";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";

export const dynamic = "force-dynamic";

type Gap = {
  competencyId: string;
  competencyName: string;
  currentScore: number;
  requiredLevel: number;
  gap: number;
  isCritical?: boolean;
  severity?: string;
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
};

type NextGenApiRecommendation = {
  course_id: string;
  course_title: string;
  competency: string;
  current_score: number | null;
  required_score: number | null;
  gap_score: number | null;
  gap_priority_score: number | null;
  final_score: number | null;
  recommendation_reason?: string;
  rank: number;
};

type NextGenApiResponse = {
  success: boolean;
  recommendations?: {
    recommendations?: NextGenApiRecommendation[];
  };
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

/**
 * Loads the live Next Gen recommendations through
 * the authenticated Next.js API route.
 *
 * The browser session cookie is forwarded because this
 * function runs on the server.
 */
async function loadNextGenRecommendations(): Promise<
  NextGenDashboardRecommendation[]
> {
  try {
    const requestHeaders = await headers();

    const cookie =
      requestHeaders.get("cookie");

    const baseUrl = getAppBaseUrl();

    const response = await fetch(
      `${baseUrl}/api/nextgen/recommendations?limit=5`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",

          ...(cookie
            ? {
                Cookie: cookie,
              }
            : {}),
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      console.error(
        "Next Gen dashboard recommendation request failed:",
        response.status,
        await response.text()
      );

      return [];
    }

    const data =
      (await response.json()) as NextGenApiResponse;

    const rawRecommendations =
      data.recommendations?.recommendations ?? [];

    return rawRecommendations
      .map((recommendation) => {
        const enriched = enrichRecommendationWithExistingCourse(recommendation as any);

        if (!enriched.existingCourseId) {
          return null;
        }

        return {
          rank: recommendation.rank,

          researchCourseId:
            recommendation.course_id,

          researchCourseTitle:
            recommendation.course_title,

          competency:
            recommendation.competency,

          currentScore:
            Number(
              recommendation.current_score ?? 0
            ),

          requiredScore:
            Number(
              recommendation.required_score ?? 0
            ),

          gap:
            Number(
              recommendation.gap_score ?? 0
            ),

          priorityScore:
            Number(
              recommendation.gap_priority_score ?? 0
            ),

          finalScore:
            Number(
              recommendation.final_score ?? 0
            ),

          recommendationReason:
            recommendation.recommendation_reason ??
            "This course directly addresses a competency gap identified for your target role.",

          existingCourseId: enriched.existingCourseId,
        };
      })
      .filter(
        (
          item
        ): item is NextGenDashboardRecommendation =>
          item !== null
      )
      .slice(0, 3);
  } catch (error) {
    console.error(
      "Failed to load Next Gen dashboard recommendations:",
      error
    );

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
    try {
      const data = await loadMySqlRecommendationData(session.id);
      if (!data) {
        return <LearnerDashboardUnavailable message="Your learner profile is not linked yet. Complete the account setup step to continue." />;
      }
      const nextGenRecommendations = data.targetRole && data.roleRequirementsConfigured
        ? await loadNextGenRecommendations()
        : [];
      const courseById = new Map(data.catalog.map((course) => [course.id, course]));
      const scored = data.competencies.filter((item) => item.assessed);
      const gaps = data.competencies.flatMap((item) => {
        if (!item.assessed || item.currentScore === null || item.gap === null || item.gap <= 0) return [];
        return [{
          competencyId: item.competencyId,
          competencyName: item.competency,
          currentScore: item.currentScore,
          requiredLevel: item.requiredScore,
          gap: item.gap,
          isCritical: item.priority === 3,
        }];
      });
      const goalMessage = !data.targetRole
        ? "Choose a target role in your profile to see role-specific gaps and readiness."
        : data.roleReadiness === null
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
            synthetic: false,
            careerGoal: goalMessage,
          }}
          gaps={gaps}
          readiness={data.roleReadiness ?? null}
          competenciesScored={scored.length}
          competenciesRequired={data.competencies.length}
          unreadCount={0}
          enrollments={data.history.map((item, index) => {
            const course = courseById.get(item.course_id);
            return {
              id: `${data.employee.id}-${item.course_id}-${index}`,
              courseId: item.course_id,
              status: item.status.toLowerCase(),
              learningHours: Number(item.learning_hours) || 0,
              course: course ? {
                id: course.id,
                title: course.title,
                provider: "INTERNAL",
                durationHours: 0,
              } : undefined,
            };
          })}
          nextGenRecommendations={nextGenRecommendations}
        />
      );
    } catch {
      console.error("Failed to load MySQL learner dashboard data.");
      return <LearnerDashboardUnavailable message="Your learner dashboard data is temporarily unavailable. Please try again shortly." />;
    }
  }

  /*
   * Load the Next Gen recommendations from the
   * actual logged-in learner state.
   */
  const nextGenRecommendations =
    await loadNextGenRecommendations();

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
