"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpenCheck, Clock3, ClipboardCheck, AlertTriangle, RefreshCw, Target } from "lucide-react";
import type { PreparedRoleBaseline } from "@/lib/assessment/baseline-builder";

export type ProductionAssessment = {
  id: string;
  title: string;
  description: string | null;
  questionCount: number;
  timeLimitMinutes: number | null;
  competencyName: string;
};

export function ProductionAssessmentCatalogue({
  assessments,
  baselineAssessment,
  targetRoleTitle,
}: {
  assessments: ProductionAssessment[];
  baselineAssessment?: PreparedRoleBaseline | null;
  targetRoleTitle?: string | null;
}) {
  const router = useRouter();
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);

  const handlePrepareReassessment = async () => {
    setRegenerating(true);
    setRegenError(null);
    try {
      const res = await fetch("/api/learner/baseline-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceNew: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not prepare role reassessment.");
      if (json.baselineAssessment?.assessmentId) {
        router.push(`/learner/assessments/${json.baselineAssessment.assessmentId}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Could not prepare role reassessment.");
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 text-on-surface sm:px-6 lg:py-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Competency baseline &amp; assessments</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Assessments</h1>
        <p className="text-on-surface-variant">
          Your target-role baseline assessment and reviewed competency checks use approved questions to calculate verified competency scores.
        </p>
      </header>

      {!targetRoleTitle ? (
        <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Target Role Recommended</p>
              <h2 className="mt-1 text-lg font-semibold">Select a target role to generate your dynamic baseline assessment</h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                Once you pick a role (such as Data Analyst or Statistical Officer), StatIQ AI prepares a tailored assessment covering its required competencies.
              </p>
            </div>
            <Link
              href="/learner/onboarding"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary"
            >
              Select Target Role
            </Link>
          </div>
        </section>
      ) : baselineAssessment ? (
        <section className="rounded-2xl border-2 border-primary/40 bg-surface-container p-6 shadow-sm" aria-labelledby="baseline-role-heading">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
                <Target className="size-3.5" aria-hidden="true" />
                {baselineAssessment.assessmentKind === "SUPPLEMENTARY_ROLE"
                  ? `Supplementary Baseline · v${baselineAssessment.version}`
                  : `Role Baseline · v${baselineAssessment.version || 1}`}
              </div>
              <h2 id="baseline-role-heading" className="text-xl font-bold text-on-surface">
                {baselineAssessment.title}
              </h2>
              <p className="text-sm text-on-surface-variant">
                Target role: <strong className="text-on-surface">{baselineAssessment.targetRoleTitle}</strong>
                {baselineAssessment.allCompetenciesAlreadyAssessed
                  ? " · All covered role competencies already have assessment evidence. You can take a weighted reassessment anytime."
                  : " · Tailored to your unassessed required competencies."}
              </p>
            </div>

            {baselineAssessment.assessmentId ? (
              <div className="flex flex-wrap gap-2 shrink-0">
                <Link
                  href={`/learner/assessments/${baselineAssessment.assessmentId}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary hover:opacity-90"
                >
                  {baselineAssessment.allCompetenciesAlreadyAssessed ? "Open Assessment" : "Start Baseline Assessment"}
                </Link>
                {baselineAssessment.allCompetenciesAlreadyAssessed && (
                  <button
                    type="button"
                    disabled={regenerating}
                    onClick={handlePrepareReassessment}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-outline px-4 text-sm font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-50"
                  >
                    <RefreshCw className={`size-4 ${regenerating ? "animate-spin" : ""}`} aria-hidden="true" />
                    {regenerating ? "Preparing…" : "New Reassessment"}
                  </button>
                )}
              </div>
            ) : null}
          </div>

          {baselineAssessment.coveredCompetencies.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {baselineAssessment.coveredCompetencies.map((comp) => (
                <span key={comp.competencyId} className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 text-xs text-on-surface">
                  <span>{comp.competencyName}</span>
                  <span className="text-on-surface-variant">({comp.questionCount}q)</span>
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-3 text-xs text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <BookOpenCheck size={14} aria-hidden="true" />
              {baselineAssessment.questionCount} reviewed questions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 size={14} aria-hidden="true" />
              {baselineAssessment.timeLimitMinutes} minutes
            </span>
          </div>

          {baselineAssessment.uncoveredCompetencies.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-on-surface" role="status">
              <p className="inline-flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="size-4 text-amber-500" aria-hidden="true" />
                Unassessed competencies awaiting reviewed question coverage:
              </p>
              <p className="mt-1 text-on-surface-variant">
                {baselineAssessment.uncoveredCompetencies.map((u) => u.competencyName).join(", ")} — reported as unassessed until reviewed questions are published.
              </p>
            </div>
          )}
          {regenError && <p className="mt-3 text-sm text-error" role="alert">{regenError}</p>}
        </section>
      ) : null}

      {assessments.length ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-on-surface">Topic &amp; Competency Assessments</h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {assessments.map((assessment) => (
              <li key={assessment.id} className="flex min-w-0 flex-col rounded-2xl border border-outline-variant bg-surface-container p-5 sm:p-6">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ClipboardCheck aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <h3 className="break-words text-lg font-semibold">{assessment.title}</h3>
                    <p className="mt-1 text-sm text-on-surface-variant">{assessment.competencyName}</p>
                  </div>
                </div>
                {assessment.description && <p className="mt-4 text-sm leading-6 text-on-surface-variant">{assessment.description}</p>}
                <div className="mt-5 flex flex-wrap gap-2 text-xs text-on-surface-variant">
                  <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-outline-variant px-3"><BookOpenCheck size={14} aria-hidden="true" />{assessment.questionCount} reviewed questions</span>
                  {assessment.timeLimitMinutes && <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-outline-variant px-3"><Clock3 size={14} aria-hidden="true" />{assessment.timeLimitMinutes} minutes</span>}
                </div>
                <Link href={`/learner/assessments/${assessment.id}`} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Start assessment</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : !baselineAssessment?.assessmentId ? (
        <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 sm:p-8" role="status">
          <h2 className="text-lg font-semibold">No reviewed assessments are available yet</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-on-surface-variant">Your competency scores remain unassessed. An assessment will appear here after an authorized educator publishes reviewed questions for it. No synthetic questions or scores are used as a substitute.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/learner/gaps" className="inline-flex min-h-11 items-center rounded-xl border border-outline px-4 text-sm font-medium text-on-surface">View skill requirements</Link>
            <Link href="/learner/courses" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary">Browse learning catalogue</Link>
          </div>
        </section>
      ) : null}
    </main>
  );
}
