import Link from "next/link";
import { hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";
import { getLiveRecommendationsForLearner } from "@/lib/recommendations/live-service";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import type { NextGenRecommendation } from "@/lib/nextgen-course-mapping";

export const dynamic = "force-dynamic";

interface ExtendedLiveRecommendation extends NextGenRecommendation {
  difficulty_level?: string | null;
  duration_hours?: number | null;
  prerequisites?: string[];
  progress_percent?: number | null;
  gap_priority?: string | null;
}

interface UncoveredGapItem {
  competency_id: string;
  competency: string;
  gap_score: number;
  gap_priority: string;
}

interface LiveRecommendationResponse {
  success: boolean;

  learner: {
    id: string;
    name: string;
    designation: string | null;
    targetRoleId: string;
    targetRole: string | null;
  };

  recommendations: {
    learner_id: string;
    count: number;
    recommendations: ExtendedLiveRecommendation[];
    source: string;

    methodology?: {
      competency_match_weight?: number;
      gap_priority_weight?: number;
      difficulty_match_weight?: number;
      learning_history_weight?: number;
    };

    gap_count?: number;
    uncovered_gaps?: UncoveredGapItem[];
    message?: string;
  };

  metadata: {
    source: string;
    liveCompetencyCount: number;
    learningHistoryCount: number;
    generatedAt: string;
  };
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

  const result = await getLiveRecommendationsForLearner(session.id, 5);

  if (!result.ok) {
    let directAssessmentHref = "/learner/assessments";
    let directAssessmentLabel = "Check assessments";
    if (result.error.toLocaleLowerCase("en").includes("assessment") && hasDb()) {
      try {
        const learner = await loadMySqlRecommendationData(session.id);
        if (learner?.targetRole) {
          const prepared = await prepareRoleBaselineAssessmentForLearner({
            employeeId: learner.employee.id,
            organizationId: learner.employee.organizationId,
            targetRoleId: learner.targetRole.id,
          });
          if (prepared.assessmentId) {
            directAssessmentHref = `/learner/assessments/${prepared.assessmentId}`;
            directAssessmentLabel = "Start Role Baseline Assessment";
          }
        }
      } catch {
        // Fallback to catalogue route
      }
    }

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
                  {result.error}. Your account data and the recommendation service are checked separately; opening this page does not start model inference.
                </p>
              </div>

              <Link
                href={result.error.toLocaleLowerCase("en").includes("target role") ? "/learner/onboarding" : result.error.toLocaleLowerCase("en").includes("assessment") ? directAssessmentHref : "/learner/courses"}
                className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                {result.error.toLocaleLowerCase("en").includes("target role") ? "Choose a target role" : result.error.toLocaleLowerCase("en").includes("assessment") ? directAssessmentLabel : "Browse courses"}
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

  const liveData = result.data as unknown as LiveRecommendationResponse;
  const rawRecommendations =
    liveData.recommendations?.recommendations ??
    [];

  // The authenticated live service has already joined each research result
  // to an available MySQL course. Preserve that real application course ID.
  const recommendations = rawRecommendations.map((item) => ({
    ...item,
    existingCourseId: item.existingCourseId ?? item.course_id,
    availableInCatalogue: true,
  }));

  const availableRecommendations =
    recommendations.filter(
      (item) => item.existingCourseId
    );

  const uncoveredGaps: UncoveredGapItem[] = liveData.recommendations?.uncovered_gaps ?? [];

  return (
      <div className="space-y-8 animate-fade-up pb-24 text-on-surface">
        <div>

        {/* ================================================== */}
        {/* HEADER */}
        {/* ================================================== */}

        <section className="rounded-3xl border border-outline-variant bg-surface-container p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                  Next Gen Intelligence
                </span>

                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-500">
                  Live learner state
                </span>
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                Personalized Learning Path
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-on-surface-variant sm:text-base">
                Recommendations are generated from your
                current competency profile, target-role
                requirements, learning history, and the
                StatIQ AI research recommendation methodology.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/learner/courses"
                className="rounded-xl border border-outline bg-surface-container-low px-5 py-3 text-sm font-semibold text-on-surface transition hover:bg-surface-container-high"
              >
                Browse Courses
              </Link>

              <Link
                href="/learner"
                className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90"
              >
                Dashboard
              </Link>
            </div>
          </div>

          {/* Learner information */}

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            <div className="rounded-2xl bg-surface-container-low p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Learner
              </p>

              <p className="mt-2 font-semibold text-on-surface">
                {liveData.learner.name}
              </p>

            </div>

            <div className="rounded-2xl bg-surface-container-low p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Current designation
              </p>

              <p className="mt-2 font-semibold text-on-surface">
                {liveData.learner.designation || "Independent learner"}
              </p>
            </div>

            <div className="rounded-2xl bg-surface-container-low p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Target role
              </p>

              <p className="mt-2 font-semibold text-on-surface">
                {liveData.learner.targetRole}
              </p>
            </div>

            <div className="rounded-2xl bg-surface-container-low p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Competency gaps
              </p>

              <p className="mt-2 text-2xl font-bold text-on-surface">
                {liveData.recommendations.gap_count ??
                  "—"}
              </p>

              <p className="mt-1 text-xs text-on-surface-variant">
                identified for target role
              </p>
            </div>

          </div>
        </section>

        {/* ================================================== */}
        {/* METHODOLOGY */}
        {/* ================================================== */}

        <section className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            <div>
              <p className="text-sm font-bold text-on-surface">
                How these recommendations are generated
              </p>

              <p className="mt-1 text-sm leading-6 text-on-surface-variant">
                The live engine applies competency matching,
                gap priority, difficulty matching, and
                learning-history signals.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-surface-container px-3 py-2 text-primary border border-outline-variant">
                Match 40%
              </span>

              <span className="rounded-full bg-surface-container px-3 py-2 text-primary border border-outline-variant">
                Gap Priority 30%
              </span>

              <span className="rounded-full bg-surface-container px-3 py-2 text-primary border border-outline-variant">
                Difficulty 20%
              </span>

              <span className="rounded-full bg-surface-container px-3 py-2 text-primary border border-outline-variant">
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
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                Recommended for you
              </p>

              <h2 className="mt-1 text-2xl font-bold text-on-surface">
                Your next learning priorities
              </h2>
            </div>

            <p className="text-sm text-on-surface-variant">
              {availableRecommendations.length} courses
              available in the catalogue
            </p>
          </div>

          {availableRecommendations.length === 0 ? (
            <div className="rounded-2xl border border-outline-variant bg-surface-container p-8 text-center shadow-sm">

              <h3 className="text-lg font-bold text-on-surface">
                No mapped learning resources
              </h3>

              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-on-surface-variant">
                The intelligence engine generated no
                recommendations that are currently mapped to
                courses in the StatIQ application catalogue.
              </p>

              <Link
                href="/learner/courses"
                className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary"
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
                      className="overflow-hidden rounded-3xl border border-outline-variant bg-surface-container shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="p-6">

                        {/* Course title */}

                        <div className="flex items-start justify-between gap-4">

                          <div className="flex min-w-0 items-center gap-3">

                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold text-on-primary">
                              {recommendation.rank}
                            </div>

                            <div className="min-w-0">

                              <p className="truncate text-xs font-semibold uppercase tracking-wider text-primary">
                                {recommendation.competency}
                              </p>

                              <h3 className="mt-1 text-xl font-bold text-on-surface">
                                {recommendation.course_title}
                              </h3>

                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${gapTone.badge}`}
                          >
                            {recommendation.gap_priority ? `${recommendation.gap_priority} Priority` : gapTone.label}
                          </span>

                        </div>

                        <div className="mt-4 flex flex-wrap gap-2 text-xs text-on-surface-variant">
                          {recommendation.difficulty_level && (
                            <span className="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1">
                              Level: {recommendation.difficulty_level}
                            </span>
                          )}
                          {recommendation.duration_hours != null && (
                            <span className="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1">
                              Est. {recommendation.duration_hours} hrs
                            </span>
                          )}
                          {(recommendation.progress_percent ?? 0) > 0 && (
                            <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-primary">
                              Progress: {recommendation.progress_percent}%
                            </span>
                          )}
                          {Array.isArray(recommendation.prerequisites) && recommendation.prerequisites.length > 0 && (
                            <span className="rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1">
                              Prerequisites: {recommendation.prerequisites.join(", ")}
                            </span>
                          )}
                        </div>

                        {/* Scores */}

                        <div className="mt-6 grid grid-cols-3 gap-3">

                          <div className="rounded-2xl bg-surface-container-low p-4">
                            <p className="text-xs font-medium text-on-surface-variant">
                              Current
                            </p>

                            <p className="mt-1 text-xl font-bold text-on-surface">
                              {formatScore(
                                recommendation.current_score
                              )}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-surface-container-low p-4">
                            <p className="text-xs font-medium text-on-surface-variant">
                              Required
                            </p>

                            <p className="mt-1 text-xl font-bold text-on-surface">
                              {formatScore(
                                recommendation.required_score
                              )}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-surface-container-low p-4">
                            <p className="text-xs font-medium text-on-surface-variant">
                              Gap
                            </p>

                            <p className="mt-1 text-xl font-bold text-error">
                              {formatScore(
                                recommendation.gap_score
                              )}
                            </p>
                          </div>

                        </div>

                        {/* Recommendation score */}

                        <div className="mt-5 rounded-2xl border border-outline-variant p-4">

                          <div className="flex items-center justify-between gap-3">

                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                                Recommendation score
                              </p>

                              <p className="mt-1 text-2xl font-bold text-on-surface">
                                {formatPercentage(
                                  recommendation.final_score
                                )}
                              </p>
                            </div>

                            <div className="text-right">
                              <p className="text-xs text-on-surface-variant">
                                Priority
                              </p>

                              <p className="mt-1 font-semibold text-on-surface">
                                {formatScore(
                                  recommendation.gap_priority_score
                                )}
                              </p>
                            </div>

                          </div>

                          <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-container-highest">
                            <div
                              className="h-full rounded-full bg-primary"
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
                          <div className="mt-5 rounded-2xl bg-surface-container-low p-4">

                            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                              Why this was recommended
                            </p>

                            <p className="mt-2 text-sm leading-6 text-on-surface">
                              {
                                recommendation.recommendation_reason
                              }
                            </p>

                          </div>
                        )}

                        {recommendation.history_reason && (
                          <p className="mt-3 text-xs text-on-surface-variant">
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
                            className="inline-flex flex-1 items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90"
                          >
                            Start Learning
                          </Link>

                          <Link
                            href={`/learner/courses/${existingCourseId}`}
                            className="inline-flex flex-1 items-center justify-center rounded-xl border border-outline bg-surface-container-low px-5 py-3 text-sm font-semibold text-on-surface transition hover:bg-surface-container-high"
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
        {/* HONEST COVERAGE LIMITATIONS */}
        {/* ================================================== */}

        {uncoveredGaps.length > 0 && (
          <section className="mt-8 rounded-2xl border border-outline-variant bg-surface-container p-6 shadow-sm">

            <p className="text-sm font-bold text-on-surface">
              Competency gaps without a mapped catalogue course
            </p>

            <p className="mt-1 text-sm text-on-surface-variant">
              The live engine identified these gaps, and no available published course currently covers them. No courses are invented.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">

              {uncoveredGaps.map((item) => (
                <div
                  key={item.competency_id}
                  className="rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2 text-sm"
                >
                  <span className="font-semibold text-on-surface">{item.competency}</span>
                  <span className="ml-2 text-xs text-on-surface-variant">Gap {item.gap_score} · {item.gap_priority}</span>
                </div>
              ))}

            </div>

          </section>
        )}

        {/* ================================================== */}
        {/* FOOTER */}
        {/* ================================================== */}

        <section className="mt-8 rounded-2xl border border-outline-variant bg-surface-container p-5">

          <div className="flex flex-col gap-2 text-xs text-on-surface-variant sm:flex-row sm:items-center sm:justify-between">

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
