"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice, Stat } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Users,
  Search,
  BookOpen,
  ArrowRight,
  Plus,
  X,
  CheckCircle2,
  Send,
  Filter,
} from "lucide-react";

interface LearnerRow {
  id: string;
  name: string;
  department: string;
  roleName: string;
  readiness: number;
  riskLevel?: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  riskReason?: string;
  topGap?: {
    competencyName: string;
    gap: number;
  };
}

interface TrainerLearnersViewProps {
  learners: LearnerRow[];
  totalOfficers: number;
  avgReadiness: number;
  atRiskCount: number;
}

export function TrainerLearnersView({
  learners,
  totalOfficers,
  avgReadiness,
  atRiskCount,
}: TrainerLearnersViewProps) {
  const { t, tEntity } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [assignModalLearner, setAssignModalLearner] = useState<LearnerRow | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [batchForm, setBatchForm] = useState({
    targetCadre: "All At-Risk Officers (<60% Readiness)",
    courseTitle: "NSS Survey Sampling Design & Weights Computation",
    deadline: "2026-12-15",
  });
  const [submitting, setSubmitting] = useState(false);

  const filteredLearners = learners.filter((l) => {
    const matchesSearch =
      !searchTerm ||
      l.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.roleName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRisk = riskFilter === "ALL" || l.riskLevel === riskFilter;
    return matchesSearch && matchesRisk;
  });

  async function handleBatchAssign(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetch("/api/trainer/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Mandatory Batch Course Enrollment: ${batchForm.courseTitle}`,
          content: `All designated officers have been enrolled in "${batchForm.courseTitle}". Target completion deadline: ${batchForm.deadline}.`,
          targetType: "ALL",
          priority: "HIGH",
        }),
      });

      setBatchModalOpen(false);
      setToastMessage(`Batch intervention assigned to ${batchForm.targetCadre}!`);
    } catch {
      setToastMessage("Failed to assign batch.");
    } finally {
      setSubmitting(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  async function handleDirectAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!assignModalLearner) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/trainer/interventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: assignModalLearner.id,
          competencyId: "c-sample",
          courseId: "course-sample-design",
          assessmentId: "asm-sample",
          deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
          instructions: `Direct training path assigned for ${assignModalLearner.topGap?.competencyName || "Statistical Competency"}.`,
          targetScore: 80,
        }),
      });

      if (res.ok) {
        setAssignModalLearner(null);
        setToastMessage(`Training path assigned to ${assignModalLearner.name}!`);
      }
    } catch {
      setToastMessage("Failed to assign pathway.");
    } finally {
      setSubmitting(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  return (
    <div className="space-y-8 animate-fade-up max-w-6xl mx-auto pb-12 relative">
      <Notice />

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-surface-container-high border border-primary/40 text-on-surface px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-primary" />
          <p className="text-sm font-medium">{toastMessage}</p>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-outline-variant/20">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-secondary-container/30 bg-secondary-container/10 font-label-caps text-xs text-secondary-fixed-dim">
            <Users className="w-3.5 h-3.5 text-secondary-container" />
            {t("trainer.cohortBadge", "OFFICER COHORT ANALYTICS & READINESS")}
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
            {t("trainer.cohortTitle", "Learner Cohort Analytics")}
          </h1>
          <p className="text-on-surface-variant text-base max-w-2xl leading-relaxed">
            {t(
              "trainer.cohortSubtitle",
              "Track individual and batch readiness scores, diagnose competency weaknesses, and assign targeted iGOT / NSSTA interventions."
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setBatchModalOpen(true)}
            className="glow-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow-lg"
          >
            <BookOpen className="w-4 h-4" />
            {t("trainer.batchAssign", "Batch Assign Courses")}
          </button>
        </div>
      </header>

      {/* Stats Summary */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Stat
          label={t("trainer.totalOfficers", "Total Officers")}
          value={String(totalOfficers)}
          hint={t("trainer.acrossAllDivisionsHint", "Across all statistical divisions")}
        />
        <Stat
          label={t("trainer.cohortAvgReadiness", "Cohort Average Readiness")}
          value={`${Math.round(avgReadiness)}%`}
          hint={t("trainer.benchmarkTargetHint", "Benchmark target: 80%")}
        />
        <Stat
          label={t("trainer.atRiskOfficers", "At-Risk Officers")}
          value={String(atRiskCount)}
          hint="Identified by centralized risk engine"
        />
      </div>

      {/* Table Section */}
      <section className="glass-panel rounded-3xl border border-outline-variant/30 overflow-hidden space-y-4 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
          <div>
            <h2 className="font-display text-xl font-bold text-on-surface">
              {t("trainer.cadreRoster", "Statistical Cadre Roster")}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {t("trainer.cadreRosterDesc", "Live competency assessments and gap diagnoses for each officer")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Risk Tier Quick Filter */}
            <div className="flex items-center rounded-xl bg-surface-container-high p-1 border border-outline-variant/30 text-xs">
              {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setRiskFilter(lvl)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-label-caps uppercase transition-colors ${
                    riskFilter === lvl
                      ? "bg-primary text-black font-bold shadow"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t("trainer.filterByOfficer", "Filter by officer name...")}
                className="rounded-xl border border-outline-variant/40 bg-surface-container-high/60 pl-9 pr-3 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary transition-colors w-52"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-surface-container-high/70 border-b border-outline-variant/30 text-on-surface font-label-caps uppercase">
              <tr>
                <th className="py-3 px-4">{t("trainer.officerDepartment", "Officer Name & Department")}</th>
                <th className="py-3 px-4">{t("profile.targetRole", "Target Role")}</th>
                <th className="py-3 px-4">{t("profile.roleReadiness", "Role Readiness")}</th>
                <th className="py-3 px-4">Risk Status</th>
                <th className="py-3 px-4">{t("trainer.primaryGapArea", "Primary Gap Area")}</th>
                <th className="py-3 px-4 text-right">{t("trainer.action", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15 text-on-surface-variant">
              {filteredLearners.map((emp) => {
                const readiness = emp.readiness;
                const isHigh = readiness >= 75;
                const isMedium = readiness >= 50 && readiness < 75;

                return (
                  <tr key={emp.id} className="hover:bg-white/5 transition-colors align-middle">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-surface-container-high border border-outline-variant/30 flex items-center justify-center font-bold text-xs text-on-surface">
                          {emp.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-on-surface text-sm">{emp.name}</p>
                          <p className="text-[11px] text-on-surface-variant">
                            {tEntity(emp.department)}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs font-medium">
                        {tEntity(emp.roleName)}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      <div className="space-y-1.5 max-w-[130px]">
                        <div className="flex justify-between text-xs font-mono font-bold">
                          <span
                            className={
                              isHigh
                                ? "text-emerald-500"
                                : isMedium
                                ? "text-amber-500"
                                : "text-rose-500"
                            }
                          >
                            {readiness.toFixed(0)}%
                          </span>
                          <span className="text-on-surface-variant text-[10px]">
                            {isHigh
                              ? t("trainer.ready", "Ready")
                              : isMedium
                              ? t("trainer.developing", "Developing")
                              : t("trainer.critical", "Critical")}
                          </span>
                        </div>
                        <div className="h-2 bg-surface-container-high rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isHigh
                                ? "bg-emerald-500"
                                : isMedium
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(5, readiness))}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label-caps text-[10px] font-bold border ${
                          emp.riskLevel === "CRITICAL"
                            ? "bg-rose-500/10 border-rose-500/30 text-rose-500 dark:text-rose-400"
                            : emp.riskLevel === "HIGH"
                            ? "bg-amber-500/10 border-amber-500/30 text-amber-500 dark:text-amber-400"
                            : emp.riskLevel === "MEDIUM"
                            ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-600 dark:text-yellow-400"
                            : "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                        }`}
                        title={emp.riskReason}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            emp.riskLevel === "CRITICAL"
                              ? "bg-rose-500"
                              : emp.riskLevel === "HIGH"
                              ? "bg-amber-500"
                              : emp.riskLevel === "MEDIUM"
                              ? "bg-yellow-500"
                              : "bg-emerald-500"
                          }`}
                        />
                        {emp.riskLevel || "LOW"}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      {emp.topGap ? (
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-on-surface block">
                            {tEntity(emp.topGap.competencyName)}
                          </span>
                          <span className="text-[10px] font-mono text-rose-500 font-bold">
                            {t("gaps.gap", "Deficit")}: -{emp.topGap.gap.toFixed(0)} {t("trainer.pts", "pts")}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-emerald-500 font-medium">
                          ✓ {t("trainer.noGaps", "No Gaps")}
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 text-right">
                      <button
                        onClick={() => setAssignModalLearner(emp)}
                        className="glow-button inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-label-caps uppercase font-bold text-black shadow"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t("trainer.assignPath", "Assign Path")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* BATCH ASSIGN MODAL */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6 border border-outline-variant/40 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-base font-bold text-on-surface">Batch Assign Mandatory Curriculum</h3>
              <button onClick={() => setBatchModalOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBatchAssign} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Target Cadre / Division
                </label>
                <select
                  value={batchForm.targetCadre}
                  onChange={(e) => setBatchForm({ ...batchForm, targetCadre: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="All At-Risk Officers (<60% Readiness)">All At-Risk Officers (&lt;60% Readiness)</option>
                  <option value="Survey Design and Research Division (SDRD)">Survey Design and Research Division (SDRD)</option>
                  <option value="Field Operations Division (FOD)">Field Operations Division (FOD)</option>
                  <option value="Economic Statistics Division (ESD)">Economic Statistics Division (ESD)</option>
                  <option value="National Accounts Division (NAD)">National Accounts Division (NAD)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Select Course
                </label>
                <select
                  value={batchForm.courseTitle}
                  onChange={(e) => setBatchForm({ ...batchForm, courseTitle: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="NSS Survey Sampling Design & Weights Computation">NSS Survey Sampling Design & Weights Computation</option>
                  <option value="SQL for Survey Microdata & Analysis">SQL for Survey Microdata & Analysis</option>
                  <option value="Consumer Price Index (CPI) Compilation">Consumer Price Index (CPI) Compilation</option>
                  <option value="System of National Accounts (SNA 2008)">System of National Accounts (SNA 2008)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Target Completion Deadline
                </label>
                <input
                  type="date"
                  required
                  value={batchForm.deadline}
                  onChange={(e) => setBatchForm({ ...batchForm, deadline: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {submitting ? "Assigning..." : "Confirm Batch Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIRECT PATHWAY ASSIGN MODAL */}
      {assignModalLearner && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6 border border-outline-variant/40 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div>
                <h3 className="font-display text-base font-bold text-on-surface">Assign Remediation Pathway</h3>
                <p className="text-xs text-on-surface-variant">{assignModalLearner.name}</p>
              </div>
              <button onClick={() => setAssignModalLearner(null)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDirectAssign} className="space-y-4">
              <div className="p-3 rounded-2xl bg-surface-container-high/60 border border-outline-variant/30 text-xs">
                <p className="text-on-surface font-semibold">
                  Primary Deficit: {assignModalLearner.topGap?.competencyName || "Sample Survey Design"}
                </p>
                <p className="text-[11px] text-rose-400 font-mono mt-0.5">
                  Current Gap: -{assignModalLearner.topGap?.gap || 25} points below standard
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Curriculum Module
                </label>
                <p className="p-2.5 rounded-xl bg-surface-container-high text-xs text-on-surface">
                  [NSSTA] Sample Survey Design & NSS Multipliers (12h)
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setAssignModalLearner(null)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {submitting ? "Assigning..." : "Assign Pathway"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
