import Link from "next/link";
import { BookOpenCheck, Clock3, ClipboardCheck } from "lucide-react";

export type ProductionAssessment = {
  id: string;
  title: string;
  description: string | null;
  questionCount: number;
  timeLimitMinutes: number | null;
  competencyName: string;
};

export function ProductionAssessmentCatalogue({ assessments }: { assessments: ProductionAssessment[] }) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 text-on-surface sm:px-6 lg:py-12">
      <header className="max-w-3xl space-y-3">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Competency baseline</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Assessments</h1>
        <p className="text-on-surface-variant">Only reviewed assessments with an attached question set are listed. Completing one records evidence for its mapped competency.</p>
      </header>

      {assessments.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {assessments.map((assessment) => (
            <li key={assessment.id} className="flex min-w-0 flex-col rounded-2xl border border-outline-variant bg-surface-container p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ClipboardCheck aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-semibold">{assessment.title}</h2>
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
      ) : (
        <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 sm:p-8" role="status">
          <h2 className="text-lg font-semibold">No reviewed assessments are available yet</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-on-surface-variant">Your competency scores remain unassessed. An assessment will appear here after an authorized educator publishes reviewed questions for it. No synthetic questions or scores are used as a substitute.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/learner/gaps" className="inline-flex min-h-11 items-center rounded-xl border border-outline px-4 text-sm font-medium text-on-surface">View skill requirements</Link>
            <Link href="/learner/courses" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary">Browse learning catalogue</Link>
          </div>
        </section>
      )}
    </main>
  );
}
