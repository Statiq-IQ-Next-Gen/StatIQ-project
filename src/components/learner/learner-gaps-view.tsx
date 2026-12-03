"use client";

import { useTranslation } from "@/components/language/language-provider";
import { Notice } from "@/components/app-shell";
import { TargetRoleForm } from "@/components/target-role-form";
import { Target, BrainCircuit, AlertTriangle, CheckCircle, BookOpen } from "lucide-react";
import Link from "next/link";
import { enrichRecommendationWithExistingCourse } from "@/lib/nextgen-course-mapping";

interface GapItem {
  competencyId: string;
  name: string;
  domain: string;
  currentScore: number | null;
  targetScore: number;
  gap: number | null;
  assessed: boolean;
  priority: number | null;
  priorityScore: number | null;
  recommendation?: {
    researchCourseId: string;
    researchCourseTitle: string;
    finalScore: number;
    reason: string;
    originalRec: any;
  } | null;
}

interface LearnerGapsViewProps {
  currentRoleName: string;
  targetRoleId: string | null;
  roles: Array<{ id: string; name: string }>;
  gaps: GapItem[];
  explanation: string;
  roleReadiness?: number | null;
  assessmentCoverage?: { assessed: number; unassessed: number; total: number; percentage: number };
  baselineAssessmentId?: string | null;
}

export function LearnerGapsView({
  currentRoleName,
  targetRoleId,
  roles,
  gaps,
  explanation,
  roleReadiness = null,
  assessmentCoverage,
  baselineAssessmentId = null,
}: LearnerGapsViewProps) {
  const { t, tEntity } = useTranslation();

  const highPriority = gaps.filter((g) => g.assessed && g.gap !== null && g.gap > 0).sort((a, b) => (b.priorityScore ?? 0) - (a.priorityScore ?? 0));
  const strengths = gaps.filter((g) => g.assessed && g.gap === 0);
  const unassessed = gaps.filter((g) => !g.assessed);

  return (
    <div className="space-y-8 animate-fade-up pb-24">
      <Notice />
      
      <header className="space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-label-caps text-primary-container">
          <Target className="w-3.5 h-3.5" />
          {t("gaps.badge", "SKILL GAP ANALYSIS")}
        </div>
        <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
          {t("gaps.title", "Competency Profile")}
        </h1>
        <p className="max-w-2xl text-on-surface-variant text-lg">
          {t("gaps.subtitle", "Understand the difference between your current competencies and the competencies required for your target role.")}
        </p>
      </header>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden lg:col-span-1 border-t-[3px] border-t-primary-container">
          <div className="relative z-10 space-y-4">
            <div>
              <p className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest mb-1">
                {t("gaps.currentRole", "CURRENT ROLE")}
              </p>
              <p className="text-on-surface font-medium">{tEntity(currentRoleName)}</p>
            </div>
            <div>
              <p className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest mb-1">
                {t("gaps.targetRole", "TARGET ROLE")}
              </p>
              <TargetRoleForm
                currentId={targetRoleId || ""}
                roles={roles.map((r) => ({ id: r.id, name: tEntity(r.name) }))}
              />
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 lg:col-span-2 flex flex-col justify-center bg-gradient-to-br from-surface to-primary-container/5">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-primary-container/10 rounded-xl text-primary-container shrink-0">
              <BrainCircuit className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-on-surface mb-2">
                {t("gaps.aiExplanation", "Competency Summary")}
              </h2>
              <p className="text-on-surface-variant leading-relaxed text-sm md:text-base whitespace-pre-wrap">
                {explanation || "Calculating..."}
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="glass-panel rounded-2xl p-5" aria-label="Role readiness">
          <p className="text-xs font-label-caps text-on-surface-variant uppercase tracking-widest">Role readiness</p>
          <p className="mt-2 text-3xl font-bold text-on-surface">{roleReadiness === null ? "Awaiting assessments" : `${Math.round(roleReadiness)}%`}</p>
          <p className="mt-1 text-sm text-on-surface-variant">Calculated from assessed required competencies and their configured role weights.</p>
        </section>
        {assessmentCoverage && (
          <section className="glass-panel rounded-2xl p-5 flex flex-col justify-between" aria-label="Assessment coverage">
            <div>
              <p className="text-xs font-label-caps text-on-surface-variant uppercase tracking-widest">Assessment coverage</p>
              <p className="mt-2 text-3xl font-bold text-on-surface">
                {assessmentCoverage.assessed}/{assessmentCoverage.total}{" "}
                <span className="text-base font-normal text-on-surface-variant">({Math.round(assessmentCoverage.percentage)}%)</span>
              </p>
            </div>
            {baselineAssessmentId && assessmentCoverage.unassessed > 0 && (
              <Link
                href={`/learner/assessments/${baselineAssessmentId}`}
                className="mt-3 inline-flex w-fit min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary"
              >
                Start Baseline Assessment
              </Link>
            )}
          </section>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 border-t-[3px] border-t-error">
          <div className="flex items-center gap-2 mb-6 text-error">
            <AlertTriangle className="w-5 h-5" />
            <h3 className="font-display text-xl font-bold text-on-surface">
              {t("gaps.criticalGaps", "Skill Gaps")} ({highPriority.length})
            </h3>
          </div>
          <div className="space-y-4">
            {highPriority.length === 0 && (
              <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 space-y-3">
                <p className="text-sm font-semibold text-on-surface">
                  {unassessed.length > 0 && (!assessmentCoverage || assessmentCoverage.assessed === 0)
                    ? "Baseline assessment required to calculate gaps"
                    : unassessed.length > 0
                      ? "No gaps found in assessed competencies so far"
                      : "No competency gaps detected"}
                </p>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {unassessed.length > 0 && (!assessmentCoverage || assessmentCoverage.assessed === 0)
                    ? `Your target role has ${unassessed.length} required competencies with no recorded assessment score yet. StatIQ AI never assumes synthetic scores—complete your role baseline assessment to reveal real skill gaps.`
                    : unassessed.length > 0
                      ? `Complete assessment for the remaining ${unassessed.length} unassessed competencies to get your full gap profile.`
                      : "All assessed competencies currently meet or exceed your target role requirements."}
                </p>
                {unassessed.length > 0 && (
                  <Link
                    href={baselineAssessmentId ? `/learner/assessments/${baselineAssessmentId}` : "/learner/assessments"}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary hover:opacity-90"
                  >
                    Start Role Baseline Assessment
                  </Link>
                )}
              </div>
            )}
            {highPriority.map((g) => {
              let existingCourseRoute = null;
              const liveCourseId = g.recommendation?.researchCourseId;
              if (liveCourseId && !liveCourseId.startsWith("C0")) {
                existingCourseRoute = `/learner/courses/${liveCourseId}/play`;
              } else if (g.recommendation?.originalRec) {
                const enriched = enrichRecommendationWithExistingCourse(g.recommendation.originalRec);
                if (enriched.existingCourseId) {
                  existingCourseRoute = `/learner/courses/${enriched.existingCourseId}/play`;
                }
              }

              return (
                <div key={g.competencyId} className="p-4 rounded-xl bg-surface-container-low border border-white/5 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-on-surface text-lg">{tEntity(g.name)}</span>
                    <span className="text-xs font-label-caps px-2 py-0.5 rounded bg-error/10 text-error font-bold tracking-wider">
                      {g.priority === null ? "PRIORITY UNAVAILABLE" : g.priority === 3 ? "HIGH PRIORITY" : g.priority === 2 ? "MEDIUM PRIORITY" : "LOW PRIORITY"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm text-on-surface-variant">
                    <span>{t("gaps.current", "Current")}: <span className="font-bold text-on-surface">{g.currentScore ?? "Not assessed"}</span></span>
                    <span>{t("gaps.required", "Required")}: <span className="font-bold text-on-surface">{g.targetScore}</span></span>
                    <span>{t("gaps.gap", "Gap")}: <span className="font-bold text-error">{g.gap}</span></span>
                  </div>

                  {g.recommendation && (
                    <div className="mt-4 pt-4 border-t border-white/5">
                      <p className="text-xs font-label-caps text-primary-container mb-2">{t("gaps.recommendedLearning", "RECOMMENDED LEARNING")}</p>
                      <h4 className="font-bold text-on-surface mb-1">{g.recommendation.researchCourseTitle}</h4>
                      <p className="text-xs text-on-surface-variant mb-4">{g.recommendation.reason}</p>
                      
                      {existingCourseRoute ? (
                        <Link
                          href={existingCourseRoute}
                          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary font-medium hover:bg-primary/90 transition-colors text-sm"
                        >
                          <BookOpen className="w-4 h-4" />
                          {t("gaps.startLearning", "START LEARNING")}
                        </Link>
                      ) : (
                        <button disabled className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg bg-surface-container text-on-surface-variant font-medium text-sm cursor-not-allowed">
                          {t("gaps.courseUnavailable", "Course Unavailable")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 border-t-[3px] border-t-primary-container h-fit">
          <div className="flex items-center gap-2 mb-6 text-primary-container">
            <CheckCircle className="w-5 h-5" />
            <h3 className="font-display text-xl font-bold text-on-surface">
              {t("gaps.strengths", "Strengths")} ({strengths.length})
            </h3>
          </div>
          <div className="space-y-4">
            {strengths.length === 0 && (
              <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40">
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Verified strengths will appear here once assessed competencies meet or exceed your target role requirements.
                </p>
              </div>
            )}
            {strengths.slice(0, 6).map((g) => (
              <div key={g.competencyId} className="p-4 rounded-xl bg-surface-container-low border border-white/5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-on-surface text-sm">{tEntity(g.name)}</span>
                  <span className="text-xs font-label-caps px-2 py-0.5 rounded bg-primary-container/10 text-primary-container">
                    {t("common.verified", "VERIFIED")}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-on-surface-variant">
                  <span>{t("gaps.current", "Current")}: {g.currentScore}</span>
                  <span>{t("common.score", "Attainment")}: {g.currentScore === null ? "—" : `${Math.round((g.currentScore / Math.max(1, g.targetScore)) * 100)}%`}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {unassessed.length > 0 && (
        <section className="glass-panel rounded-2xl p-6" aria-label="Unassessed competencies">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-xl font-bold text-on-surface">Assessment needed ({unassessed.length})</h3>
              <p className="mt-2 text-sm text-on-surface-variant">These required competencies have no recorded assessment baseline yet. Complete an assessment to calculate a gap.</p>
            </div>
            {baselineAssessmentId && (
              <Link href={`/learner/assessments/${baselineAssessmentId}`} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary">
                Complete Baseline Assessment
              </Link>
            )}
          </div>
          <ul className="mt-4 flex flex-wrap gap-2">{unassessed.map((item) => <li key={item.competencyId} className="rounded-lg bg-surface-container px-3 py-2 text-sm">{tEntity(item.name)} · required {item.targetScore}</li>)}</ul>
        </section>
      )}
      <div className="glass-panel rounded-2xl p-6 mt-8 border-t-[3px] border-t-primary relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
           <BrainCircuit className="w-32 h-32 text-primary" />
        </div>
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-primary/10 font-label-caps text-label-caps text-primary mb-4">
            <BrainCircuit className="w-3.5 h-3.5" />
            {t("gaps.aiRecommended", "AI RECOMMENDED")}
          </div>
          <h2 className="font-display text-3xl font-bold text-on-surface mb-4">
            Personalized Learning Path
          </h2>
          <p className="text-on-surface-variant text-lg mb-8 leading-relaxed">
            Turn your competency gaps into a personalized learning plan. StatIQ AI recommends learning resources based on your current competency, target-role requirements, gap priority, difficulty level, and learning history.
          </p>
          
          {highPriority.some(g => g.recommendation) && (
            <div className="mb-8 space-y-4">
              <p className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest">
                Based on your competency gaps:
              </p>
              <div className="grid md:grid-cols-2 gap-4">
                {highPriority.filter(g => g.recommendation).slice(0, 3).map((g) => (
                  <div key={g.competencyId} className="p-4 rounded-xl bg-surface-container border border-white/5 flex flex-col justify-between">
                    <div>
                      <h4 className="font-bold text-on-surface line-clamp-1">{g.recommendation!.researchCourseTitle}</h4>
                      <p className="text-sm text-on-surface-variant mt-1">{tEntity(g.name)} · Gap {g.gap} · High Priority</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Link
            href="/nextgen/recommendations"
            className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-primary text-on-primary font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20"
          >
            <BookOpen className="w-5 h-5" />
            View My Personalized Learning Path
          </Link>
        </div>
      </div>
    </div>
  );
}
