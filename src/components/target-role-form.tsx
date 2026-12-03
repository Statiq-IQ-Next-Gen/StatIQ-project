"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";

export function TargetRoleForm({
  currentId,
  roles,
}: {
  currentId: string;
  roles: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [value, setValue] = useState(currentId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [baselineAssessmentId, setBaselineAssessmentId] = useState<string | null>(null);
  const [baselineKind, setBaselineKind] = useState<string | null>(null);

  return (
    <form
      className="flex w-full max-w-2xl flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        setSaved(false);
        setBaselineAssessmentId(null);
        setBaselineKind(null);
        try {
          const response = await fetch("/api/employees/me", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ targetRoleId: value }),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.error || "Could not save your target role.");
          setSaved(true);
          if (result?.baselineAssessment?.assessmentId) {
            setBaselineAssessmentId(String(result.baselineAssessment.assessmentId));
            setBaselineKind(String(result.baselineAssessment.assessmentKind ?? ""));
          }
          router.refresh();
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : "Could not save your target role.");
        } finally {
          setPending(false);
        }
      }}
    >
      <div className="relative flex-1 w-full">
        <select
          className="auth-input min-h-11 w-full appearance-none rounded-xl border border-outline bg-surface-container-low py-3 pl-4 pr-10 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={pending || roles.length === 0}
        >
          {!value && <option value="">No target roles are configured</option>}
          {roles.map((role) => (
            <option key={role.id} value={role.id} className="bg-surface-container-high">
              {role.name}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
      </div>
      
      <button 
        className="glow-button-secondary inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-label-caps text-label-caps tracking-widest font-bold whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed" 
        disabled={pending || roles.length === 0 || !value}
      >
        {pending ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin" />
            UPDATING…
          </>
        ) : (
          <>
            <RefreshCw className="w-4 h-4" />
            RECALCULATE
          </>
        )}
      </button>
      {(error || saved) && (
        <div className="flex flex-wrap items-center gap-3 text-sm sm:basis-full" role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>
          <span>{error || "Target role saved. Skill gaps have been recalculated."}</span>
          {baselineAssessmentId && (
            <Link
              href={`/learner/assessments/${baselineAssessmentId}`}
              className="inline-flex items-center rounded-lg border border-primary/40 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/25"
            >
              {baselineKind === "SUPPLEMENTARY_ROLE" ? "Take supplementary competency check" : "Start role baseline assessment"}
            </Link>
          )}
        </div>
      )}
    </form>
  );
}
