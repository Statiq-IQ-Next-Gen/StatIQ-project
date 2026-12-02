import Link from "next/link";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Target,
  TrendingUp,
  AlertTriangle,
  BookOpen,
  FlaskConical,
} from "lucide-react";

import {
  getLearner,
  getLearnerCompetencies,
  getLearnerSkillGaps,
} from "@/lib/nextgen-api";

export const dynamic = "force-dynamic";

const DEMO_LEARNER_ID = "L0001";

function formatScore(value: number | null) {
  if (value === null || value === undefined) {
    return "—";
  }

  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(1);
}

function getPriorityClasses(priority: string | null) {
  switch (priority?.toLowerCase()) {
    case "high":
      return "bg-red-500/10 text-red-400 border-red-500/20";

    case "medium":
      return "bg-amber-500/10 text-amber-400 border-amber-500/20";

    case "low":
      return "bg-blue-500/10 text-blue-400 border-blue-500/20";

    default:
      return "bg-slate-500/10 text-slate-400 border-slate-500/20";
  }
}

export default async function NextGenPage() {
  try {
    const [
      learnerResponse,
      competencyResponse,
      gapResponse,
    ] = await Promise.all([
      getLearner(DEMO_LEARNER_ID),
      getLearnerCompetencies(DEMO_LEARNER_ID),
      getLearnerSkillGaps(DEMO_LEARNER_ID),
    ]);

    const learner = learnerResponse.learner;
    const competencies = competencyResponse.competencies;
    const gaps = gapResponse.gaps;

    const averageCurrent =
      competencies.length > 0
        ? competencies.reduce(
            (sum, item) =>
              sum + (item.current_score ?? 0),
            0
          ) / competencies.length
        : 0;

    const achievedCount = competencies.filter(
      (item) =>
        item.current_score !== null &&
        item.required_score !== null &&
        item.current_score >= item.required_score
    ).length;

    const highPriorityGaps = gaps.filter(
      (item) =>
        item.priority?.toLowerCase() === "high"
    );

    return (
      <main className="min-h-screen bg-slate-50 text-slate-950">
        <div className="mx-auto max-w-7xl px-6 py-10">
          {/* Header */}
          <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  <FlaskConical size={14} />
                  NEXT GEN RESEARCH PROTOTYPE
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                StatIQ AI Competency Intelligence
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base">
                Research-backed competency analysis that identifies
                skill gaps, prioritizes learning needs, and prepares
                personalized learning recommendations.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Research Demo Learner
              </p>

              <p className="mt-1 font-semibold">
                {DEMO_LEARNER_ID}
              </p>
            </div>
          </div>

          {/* Learner profile */}
          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm text-slate-500">
                  Learner Profile
                </p>

                <h2 className="mt-1 text-2xl font-bold">
                  {String(
                    learner.name ??
                      learner.full_name ??
                      learner.learner_id
                  )}
                </h2>

                <div className="mt-3 flex flex-wrap gap-2">
                  {learner.role && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                      Role: {String(learner.role)}
                    </span>
                  )}

                  {learner.department && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                      Department:{" "}
                      {String(learner.department)}
                    </span>
                  )}

                  {learner.experience_years !==
                    undefined && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                      Experience:{" "}
                      {String(
                        learner.experience_years
                      )}{" "}
                      years
                    </span>
                  )}
                </div>
              </div>

              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-50 text-2xl font-bold text-blue-600">
                {Math.round(averageCurrent)}
              </div>
            </div>
          </section>

          {/* Metrics */}
          <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              icon={<Brain size={20} />}
              label="Competencies"
              value={String(
                competencies.length
              )}
            />

            <MetricCard
              icon={<AlertTriangle size={20} />}
              label="High-Priority Gaps"
              value={String(
                highPriorityGaps.length
              )}
            />

            <MetricCard
              icon={<Target size={20} />}
              label="Targets Achieved"
              value={`${achievedCount}/${competencies.length}`}
            />

            <MetricCard
              icon={<TrendingUp size={20} />}
              label="Average Current Score"
              value={`${Math.round(averageCurrent)}`}
            />
          </section>

          {/* Research explanation */}
          <section className="mb-6 rounded-2xl border border-blue-100 bg-blue-50 p-6">
            <div className="flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Brain size={20} />
              </div>

              <div>
                <h2 className="font-semibold text-blue-950">
                  How StatIQ AI identifies the gap
                </h2>

                <p className="mt-2 max-w-4xl text-sm leading-6 text-blue-900/70">
                  The research engine compares the learner&apos;s
                  current competency with the competency requirement
                  for their role. The resulting gap is combined with
                  role weight and competency importance to prioritize
                  learning needs.
                </p>

                <div className="mt-4 inline-flex rounded-lg border border-blue-200 bg-white px-4 py-3 font-mono text-sm text-blue-900">
                  Priority = Gap × Role Weight × Importance
                </div>
              </div>
            </div>
          </section>

          {/* Competency profile */}
          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">
                  Competency Profile
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Current competency compared with role requirements.
                </p>
              </div>

              <Target
                className="text-blue-500"
                size={24}
              />
            </div>

            <div className="space-y-4">
              {competencies.map((item) => {
                const current =
                  item.current_score ?? 0;

                const required =
                  item.required_score ?? 0;

                const gap =
                  item.gap ?? Math.max(
                    0,
                    required - current
                  );

                const achieved =
                  current >= required;

                return (
                  <div
                    key={item.competency_id}
                    className="rounded-xl border border-slate-200 p-5"
                  >
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="font-semibold">
                            {item.competency}
                          </h3>

                          {achieved ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                              <CheckCircle2
                                size={13}
                              />
                              Target achieved
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                              Gap:{" "}
                              {formatScore(gap)}
                            </span>
                          )}
                        </div>

                        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-500 transition-all"
                            style={{
                              width: `${Math.min(
                                current,
                                100
                              )}%`,
                            }}
                          />
                        </div>

                        <div className="mt-2 flex justify-between text-xs text-slate-500">
                          <span>
                            Current:{" "}
                            {formatScore(
                              item.current_score
                            )}
                          </span>

                          <span>
                            Required:{" "}
                            {formatScore(
                              item.required_score
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="text-left md:min-w-24 md:text-right">
                        <p className="text-xs text-slate-500">
                          Priority
                        </p>

                        <span
                          className={`mt-1 inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getPriorityClasses(
                            item.priority
                          )}`}
                        >
                          {item.priority ??
                            "Not classified"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Skill gaps */}
          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6">
              <h2 className="text-xl font-bold">
                Prioritized Skill Gaps
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Gaps are ordered using the research engine&apos;s
                priority calculation.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {gaps.map((gap, index) => (
                <div
                  key={gap.competency_id}
                  className="rounded-xl border border-slate-200 p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                          {index + 1}
                        </span>

                        <h3 className="font-semibold">
                          {gap.competency}
                        </h3>
                      </div>

                      <p className="mt-3 text-sm text-slate-500">
                        Current{" "}
                        <strong className="text-slate-800">
                          {formatScore(
                            gap.current_score
                          )}
                        </strong>{" "}
                        → Required{" "}
                        <strong className="text-slate-800">
                          {formatScore(
                            gap.required_score
                          )}
                        </strong>
                      </p>
                    </div>

                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${getPriorityClasses(
                        gap.priority
                      )}`}
                    >
                      {gap.priority}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">
                        Competency Gap
                      </p>

                      <p className="mt-1 text-xl font-bold text-red-500">
                        {formatScore(gap.gap)}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">
                        Priority Score
                      </p>

                      <p className="mt-1 text-xl font-bold text-blue-600">
                        {formatScore(
                          gap.priority_score
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Next stage */}
          <section className="rounded-2xl border border-slate-200 bg-slate-950 p-6 text-white">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="flex items-center gap-2 text-blue-400">
                  <BookOpen size={19} />

                  <span className="text-sm font-semibold">
                    NEXT RESEARCH MODULE
                  </span>
                </div>

                <h2 className="mt-2 text-xl font-bold">
                  Personalized Learning Recommendations
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  The next stage will connect the learner&apos;s
                  prioritized competency gaps with the validated
                  recommendation engine and course catalogue.
                </p>
              </div>

              <Link
                href="/nextgen/recommendations"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500"
              >
                View Recommendations
                <ArrowRight size={17} />
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  } catch (error) {
    console.error(
      "Next Gen dashboard failed:",
      error
    );

    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-500">
            <AlertTriangle size={24} />
          </div>

          <h1 className="mt-5 text-xl font-bold text-slate-900">
            Next Gen Engine unavailable
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            The StatIQ AI Next Gen Engine could not be reached.
            Make sure the Python service is running on port 8000.
          </p>

          <div className="mt-5 rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-300">
            python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
          </div>

          <p className="mt-4 text-xs text-slate-500">
            Expected engine:
            http://127.0.0.1:8000
          </p>
        </div>
      </main>
    );
  }
}

function MetricCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        {icon}
      </div>

      <p className="text-sm text-slate-500">
        {label}
      </p>

      <p className="mt-1 text-2xl font-bold text-slate-950">
        {value}
      </p>
    </div>
  );
}