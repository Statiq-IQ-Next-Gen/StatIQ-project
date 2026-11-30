import Link from "next/link";
import { headers } from "next/headers";
import { getAppBaseUrl } from "@/lib/app-base-url";
import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";
import {
  enrichRecommendationsWithExistingCourses,
  type NextGenRecommendation,
} from "@/lib/nextgen-course-mapping";

const NEXTGEN_RECOMMENDATIONS_API =
  "/api/nextgen/recommendations?limit=5";

interface LiveRecommendationResponse {
  success: boolean;

  learner: {
    id: string;
    name: string;
    designation: string;
    targetRoleId: string;
    targetRole: string | null;
  };

  recommendations: {
    learner_id: string;
    count: number;
    recommendations: NextGenRecommendation[];
    source: string;

    methodology?: {
      competency_match_weight?: number;
      gap_priority_weight?: number;
      difficulty_match_weight?: number;
      learning_history_weight?: number;
    };

    gap_count?: number;
    message?: string;
  };

  metadata: {
    source: string;
    researchDataUsed: string;
    liveCompetencyCount: number;
    learningHistoryCount: number;
    generatedAt: string;
  };
}

/**
 * Fetch live recommendations through the authenticated
 * Next.js API route.
 *
 * Important:
 * The browser session cookie must be forwarded because
 * /api/nextgen/recommendations is an authenticated endpoint.
 */
async function getLiveRecommendations(): Promise<
  LiveRecommendationResponse | null
> {
  const baseUrl = getAppBaseUrl();

  try {
    const requestHeaders = await headers();

    const cookie = requestHeaders.get("cookie");

    const response = await fetch(
      `${baseUrl}${NEXTGEN_RECOMMENDATIONS_API}`,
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
      const errorText = await response.text();

      console.error(
        "Live recommendation request failed:",
        response.status,
        errorText
      );

      return null;
    }

    return (await response.json()) as LiveRecommendationResponse;
  } catch (error) {
    console.error(
      "Failed to load live recommendations:",
      error
    );

    return null;
  }
}

function formatScore(
  value: number | null | undefined
): string {
  if (
    value === null ||
    value === undefined ||
    Number.isNaN(value)
  ) {
    return "—";
  }

  return `${Math.round(value)}`;
}

function formatPercentage(
  value: number | null | undefined
): string {
  if (
    value === null ||
    value === undefined ||
    Number.isNaN(value)
  ) {
    return "—";
  }

  return `${Math.round(value)}%`;
}

function getGapTone(
  gap: number | null | undefined
) {
  if (!gap || gap <= 0) {
    return {
      badge:
        "bg-emerald-500/10 text-emerald-700",
      label: "No gap",
    };
  }

  if (gap >= 40) {
    return {
      badge: "bg-red-500/10 text-red-700",
      label: "High gap",
    };
  }

  if (gap >= 20) {
    return {
      badge:
        "bg-amber-500/10 text-amber-700",
      label: "Medium gap",
    };
  }

  return {
    badge:
      "bg-blue-500/10 text-blue-700",
    label: "Low gap",
  };
}

export default async function NextGenRecommendationsPage() {
  // ----------------------------------------------------------
  // 1. Verify the current browser session
  // ----------------------------------------------------------

  const session = await getSession();

  if (!session) {
    return (
      <div className="space-y-8 animate-fade-up pb-24">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900">
              Next Gen Recommendations
            </h1>

            <p className="mt-3 text-slate-600">
              Please log in to view your personalized
              recommendations.
            </p>

            <Link
              href="/login"
              className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------
  // 2. Resolve the real application employee
  // ----------------------------------------------------------

  const employee =
    db.resolveEmployeeForSession(session);

  if (!employee) {
    return (
      <div className="space-y-8 animate-fade-up pb-24">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900">
              Learner Profile Not Found
            </h1>

            <p className="mt-3 text-slate-600">
              Your account is not currently linked to a
              learner profile.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------
  // 3. Get LIVE recommendations
  // ----------------------------------------------------------

  const liveData =
    await getLiveRecommendations();

  if (!liveData) {
    return (
      <div className="space-y-8 animate-fade-up pb-24">
        <div className="mx-auto max-w-6xl">
          <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-amber-600">
                  Next Gen Intelligence
                </p>

                <h1 className="mt-2 text-3xl font-bold text-slate-900">
                  Recommendations unavailable
                </h1>

                <p className="mt-3 max-w-2xl text-slate-600">
                  The live recommendation request could not
                  be completed. Please make sure you are
                  logged in and that the Next Gen Python
                  engine is running on port 8001.
                </p>
              </div>

              <Link
                href="/learner/courses"
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Browse Courses
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------
  // 4. Map live research recommendations to real courses
  // ----------------------------------------------------------

  const rawRecommendations =
    liveData.recommendations?.recommendations ??
    [];

  const recommendations =
    enrichRecommendationsWithExistingCourses(
      rawRecommendations
    );

  const availableRecommendations =
    recommendations.filter(
      (item) => item.existingCourseId
    );

  const unavailableRecommendations =
    recommendations.filter(
      (item) => !item.existingCourseId
    );

  return (
      <div className="space-y-8 animate-fade-up pb-24">
        <div>

        {/* ================================================== */}
        {/* HEADER */}
        {/* ================================================== */}

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Next Gen Intelligence
                </span>

                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Live learner state
                </span>
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Personalized Learning Path
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base">
                Recommendations are generated from your
                current competency profile, target-role
                requirements, learning history, and the
                StatIQ AI research recommendation methodology.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/learner/courses"
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Browse Courses
              </Link>

              <Link
                href="/learner"
                className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                Dashboard
              </Link>
            </div>
          </div>

          {/* Learner information */}

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Learner
              </p>

              <p className="mt-2 font-semibold text-slate-900">
                {liveData.learner.name}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {liveData.learner.id}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Current designation
              </p>

              <p className="mt-2 font-semibold text-slate-900">
                {liveData.learner.designation}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Target role
              </p>

              <p className="mt-2 font-semibold text-slate-900">
                {liveData.learner.targetRole}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Competency gaps
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-900">
                {liveData.recommendations.gap_count ??
                  "—"}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                identified for target role
              </p>
            </div>

          </div>
        </section>

        {/* ================================================== */}
        {/* METHODOLOGY */}
        {/* ================================================== */}

        <section className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            <div>
              <p className="text-sm font-bold text-indigo-900">
                How these recommendations are generated
              </p>

              <p className="mt-1 text-sm leading-6 text-indigo-800/80">
                The live engine applies competency matching,
                gap priority, difficulty matching, and
                learning-history signals.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white px-3 py-2 text-indigo-700">
                Match 40%
              </span>

              <span className="rounded-full bg-white px-3 py-2 text-indigo-700">
                Gap Priority 30%
              </span>

              <span className="rounded-full bg-white px-3 py-2 text-indigo-700">
                Difficulty 20%
              </span>

              <span className="rounded-full bg-white px-3 py-2 text-indigo-700">
                History 10%
              </span>
            </div>

          </div>
        </section>

        {/* ================================================== */}
        {/* RECOMMENDATIONS */}
        {/* ================================================== */}

        <section className="mt-8">

          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                Recommended for you
              </p>

              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                Your next learning priorities
              </h2>
            </div>

            <p className="text-sm text-slate-500">
              {availableRecommendations.length} courses
              available in the catalogue
            </p>
          </div>

          {availableRecommendations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">

              <h3 className="text-lg font-bold text-slate-900">
                No mapped learning resources
              </h3>

              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">
                The intelligence engine generated no
                recommendations that are currently mapped to
                courses in the StatIQ application catalogue.
              </p>

              <Link
                href="/learner/courses"
                className="mt-5 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
              >
                Browse All Courses
              </Link>

            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">

              {availableRecommendations.map(
                (recommendation) => {

                  const gapTone =
                    getGapTone(
                      recommendation.gap_score
                    );

                  const existingCourseId =
                    recommendation.existingCourseId;

                  if (!existingCourseId) {
                    return null;
                  }

                  return (
                    <article
                      key={`${recommendation.course_id}-${recommendation.rank}`}
                      className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="p-6">

                        {/* Course title */}

                        <div className="flex items-start justify-between gap-4">

                          <div className="flex min-w-0 items-center gap-3">

                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">
                              {recommendation.rank}
                            </div>

                            <div className="min-w-0">

                              <p className="truncate text-xs font-semibold uppercase tracking-wider text-indigo-600">
                                {recommendation.competency}
                              </p>

                              <h3 className="mt-1 text-xl font-bold text-slate-900">
                                {recommendation.course_title}
                              </h3>

                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${gapTone.badge}`}
                          >
                            {gapTone.label}
                          </span>

                        </div>

                        {/* Scores */}

                        <div className="mt-6 grid grid-cols-3 gap-3">

                          <div className="rounded-2xl bg-slate-50 p-4">
                            <p className="text-xs font-medium text-slate-500">
                              Current
                            </p>

                            <p className="mt-1 text-xl font-bold text-slate-900">
                              {formatScore(
                                recommendation.current_score
                              )}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-slate-50 p-4">
                            <p className="text-xs font-medium text-slate-500">
                              Required
                            </p>

                            <p className="mt-1 text-xl font-bold text-slate-900">
                              {formatScore(
                                recommendation.required_score
                              )}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-slate-50 p-4">
                            <p className="text-xs font-medium text-slate-500">
                              Gap
                            </p>

                            <p className="mt-1 text-xl font-bold text-red-600">
                              {formatScore(
                                recommendation.gap_score
                              )}
                            </p>
                          </div>

                        </div>

                        {/* Recommendation score */}

                        <div className="mt-5 rounded-2xl border border-slate-200 p-4">

                          <div className="flex items-center justify-between gap-3">

                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Recommendation score
                              </p>

                              <p className="mt-1 text-2xl font-bold text-slate-900">
                                {formatPercentage(
                                  recommendation.final_score
                                )}
                              </p>
                            </div>

                            <div className="text-right">
                              <p className="text-xs text-slate-500">
                                Priority
                              </p>

                              <p className="mt-1 font-semibold text-slate-900">
                                {formatScore(
                                  recommendation.gap_priority_score
                                )}
                              </p>
                            </div>

                          </div>

                          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-indigo-600"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    Number(
                                      recommendation.final_score ??
                                        0
                                    )
                                  )
                                )}%`,
                              }}
                            />
                          </div>

                        </div>

                        {/* Explanation */}

                        {recommendation.recommendation_reason && (
                          <div className="mt-5 rounded-2xl bg-slate-50 p-4">

                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              Why this was recommended
                            </p>

                            <p className="mt-2 text-sm leading-6 text-slate-700">
                              {
                                recommendation.recommendation_reason
                              }
                            </p>

                          </div>
                        )}

                        {recommendation.history_reason && (
                          <p className="mt-3 text-xs text-slate-500">
                            Learning history:{" "}
                            {
                              recommendation.history_reason
                            }
                          </p>
                        )}

                        {/* Actions */}

                        <div className="mt-6 flex flex-col gap-3 sm:flex-row">

                          <Link
                            href={`/learner/courses/${existingCourseId}/play`}
                            className="inline-flex flex-1 items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
                          >
                            Start Learning
                          </Link>

                          <Link
                            href={`/learner/courses/${existingCourseId}`}
                            className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            View Course
                          </Link>

                        </div>

                      </div>
                    </article>
                  );
                }
              )}

            </div>
          )}

        </section>

        {/* ================================================== */}
        {/* UNMAPPED RECOMMENDATIONS */}
        {/* ================================================== */}

        {unavailableRecommendations.length > 0 && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

            <p className="text-sm font-bold text-slate-900">
              Research recommendations without a current
              catalogue mapping
            </p>

            <p className="mt-1 text-sm text-slate-500">
              These resources were identified by the research
              engine but do not currently have a corresponding
              course in the application.
            </p>

            <div className="mt-4 space-y-2">

              {unavailableRecommendations.map(
                (recommendation) => (
                  <div
                    key={`${recommendation.course_id}-${recommendation.rank}`}
                    className="rounded-xl bg-slate-50 px-4 py-3"
                  >
                    <p className="font-semibold text-slate-800">
                      {recommendation.course_title}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {recommendation.competency}
                    </p>
                  </div>
                )
              )}

            </div>

          </section>
        )}

        {/* ================================================== */}
        {/* FOOTER */}
        {/* ================================================== */}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">

          <div className="flex flex-col gap-2 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">

            <p>
              Source: live application competency state +
              StatIQ AI Next Gen research methodology
            </p>

            <p>
              Updated{" "}
              {new Date(
                liveData.metadata.generatedAt
              ).toLocaleString()}
            </p>

          </div>

        </section>

      </div>
    </div>
  );
}
