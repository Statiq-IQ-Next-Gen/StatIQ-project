"use client";

import { useState, useEffect } from "react";
import { QuizStudio } from "@/components/quiz-studio";
import { Notice } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Sparkles,
  HelpCircle,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Plus,
  Search,
  Filter,
  Check,
  X,
  FileCheck,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface Draft {
  id: string;
  prompt: string;
  status: string;
  difficulty: string;
}

interface TrainerQuizViewProps {
  competencies: Array<{ id: string; name: string }>;
  drafts: Draft[];
}

export function TrainerQuizView({ competencies, drafts }: TrainerQuizViewProps) {
  const { t, tEntity } = useTranslation();

  const [activeTab, setActiveTab] = useState<"STUDIO" | "BANK" | "ANALYTICS" | "ATTEMPTS">("STUDIO");
  const [analytics, setAnalytics] = useState<any>(null);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Create assessment modal
  const [createAsmOpen, setCreateAsmOpen] = useState(false);
  const [newAsm, setNewAsm] = useState({
    title: "",
    competencyId: competencies[0]?.id || "c-sql",
    timeLimitMinutes: 25,
    passingScore: 60,
    adaptive: true,
  });
  const [creatingAsm, setCreatingAsm] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadQuizData() {
      setLoading(true);
      try {
        const [anRes, asRes] = await Promise.all([
          fetch("/api/trainer/question-analytics"),
          fetch("/api/trainer/assessments"),
        ]);
        if (anRes.ok) setAnalytics(await anRes.json());
        if (asRes.ok) {
          const data = await asRes.json();
          setAssessments(data.assessments || []);
        }
      } catch (err) {
        console.warn("Failed to load quiz analytics:", err);
      } finally {
        setLoading(false);
      }
    }
    loadQuizData();
  }, []);

  async function handleCreateAssessment(e: React.FormEvent) {
    e.preventDefault();
    setCreatingAsm(true);
    try {
      const res = await fetch("/api/trainer/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAsm),
      });
      if (res.ok) {
        const data = await res.json();
        setAssessments((prev) => [data.assessment, ...prev]);
        setCreateAsmOpen(false);
        setToastMessage(`Assessment "${newAsm.title}" published with Standard Secure Mode enabled!`);
        setNewAsm({
          title: "",
          competencyId: competencies[0]?.id || "c-sql",
          timeLimitMinutes: 25,
          passingScore: 60,
          adaptive: true,
        });
      }
    } catch {
      setToastMessage("Failed to create assessment.");
    } finally {
      setCreatingAsm(false);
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-xs text-primary-container">
            <Sparkles className="w-3.5 h-3.5" />
            {t("quiz.badge", "AI ITEM BANK · QUESTION ANALYTICS · SECURE EXAMS")}
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
            {t("nav.quizStudio", "Assessment Studio & Question Analytics")}
          </h1>
          <p className="text-on-surface-variant text-base max-w-2xl leading-relaxed">
            Generate domain-specific items grounded in MoSPI methodology, analyze question discrimination, schedule examination windows, and enforce Standard Secure Mode.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setCreateAsmOpen(true)}
            className="glow-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow-lg"
          >
            <Plus className="w-4 h-4" />
            New Assessment
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-1">
        {[
          { key: "STUDIO", label: "AI Item Generator & Curation", icon: Sparkles },
          { key: "BANK", label: `Assessment Bank (${assessments.length})`, icon: HelpCircle },
          { key: "ANALYTICS", label: "Question Item Discrimination", icon: BarChart3 },
          { key: "ATTEMPTS", label: "Attempts & Integrity Audit", icon: FileCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold transition-all ${
                isActive
                  ? "bg-primary-container/20 text-primary border border-primary-container/40"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: AI ITEM STUDIO */}
      {activeTab === "STUDIO" && (
        <div className="space-y-6">
          <QuizStudio competencies={competencies} initialDrafts={drafts} />
        </div>
      )}

      {/* TAB 2: ASSESSMENT BANK */}
      {activeTab === "BANK" && (
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {assessments.map((asm) => (
              <div
                key={asm.id}
                className="glass-panel p-6 rounded-3xl border border-outline-variant/30 flex flex-col justify-between space-y-4 hover:border-primary-container/40 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-on-surface-variant">ID: {asm.id}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-label-caps uppercase font-bold text-emerald-400 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30">
                      <ShieldCheck className="w-3 h-3" />
                      SECURE MODE
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-on-surface">{asm.title}</h3>
                    <p className="text-xs text-on-surface-variant mt-1">
                      Target Competency: <span className="text-on-surface font-medium">{asm.competencyName}</span>
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-outline-variant/20 text-xs">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-surface-container-high/60">
                      <p className="text-[10px] text-on-surface-variant font-label-caps">Items</p>
                      <p className="font-bold text-on-surface mt-0.5">{asm.questionCount}</p>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-container-high/60">
                      <p className="text-[10px] text-on-surface-variant font-label-caps">Limit</p>
                      <p className="font-bold text-on-surface mt-0.5">{asm.timeLimitMinutes}m</p>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-container-high/60">
                      <p className="text-[10px] text-on-surface-variant font-label-caps">Pass</p>
                      <p className="font-bold text-primary mt-0.5">{asm.passingScore}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-on-surface-variant font-mono">
                      {asm.adaptive ? "Adaptive Item Sequencing" : "Fixed Sequence"}
                    </span>
                    <a
                      href={`/learner/assessments/${asm.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="glow-button-secondary px-3 py-1.5 rounded-xl text-xs font-label-caps uppercase font-bold inline-flex items-center gap-1"
                    >
                      Preview Run
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: QUESTION ITEM DISCRIMINATION & PERFORMANCE ANALYTICS */}
      {activeTab === "ANALYTICS" && (
        <article className="glass-panel rounded-3xl p-6 md:p-8 border border-outline-variant/30 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-outline-variant/20">
            <div>
              <h2 className="font-display text-xl font-bold text-on-surface">Question Facility & Error Analysis</h2>
              <p className="text-xs text-on-surface-variant mt-1">
                Diagnostic discrimination index evaluating item difficulty, miss-rates, and questions flagged for faculty review.
              </p>
            </div>
            {analytics && (
              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="text-on-surface-variant">
                  Mean Facility Index: <span className="font-bold text-primary">{analytics.averageFacilityIndex}%</span>
                </span>
                <span className="text-rose-400 px-2.5 py-1 rounded-md bg-rose-500/10 border border-rose-500/30">
                  {analytics.flaggedCount} Flagged Items
                </span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-outline-variant/20 text-on-surface-variant font-label-caps uppercase">
                <tr>
                  <th className="py-3 px-3">Question Prompt</th>
                  <th className="py-3 px-3">Competency</th>
                  <th className="py-3 px-3">Attempts</th>
                  <th className="py-3 px-3">Facility Index (Correct %)</th>
                  <th className="py-3 px-3">Miss Rate (%)</th>
                  <th className="py-3 px-3">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 font-sans">
                {(analytics?.questions || []).map((q: any) => (
                  <tr key={q.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-3.5 px-3 max-w-sm">
                      <p className="font-medium text-on-surface line-clamp-2">{q.prompt}</p>
                      {q.flaggedForRevision && (
                        <p className="text-[10px] text-rose-400 mt-1 flex items-center gap-1 font-mono">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {q.flagReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-on-surface-variant">{q.competencyName}</td>
                    <td className="py-3.5 px-3 font-mono text-on-surface">{q.totalAttempts}</td>
                    <td className="py-3.5 px-3 font-mono">
                      <span className={`font-bold ${q.correctPercentage < 45 ? "text-rose-400" : "text-emerald-400"}`}>
                        {q.correctPercentage}%
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-on-surface-variant">{q.incorrectPercentage}%</td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-label-caps uppercase font-bold border ${
                          q.difficultyClassification === "HIGH_DIFFICULTY"
                            ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                            : q.difficultyClassification === "LOW_DIFFICULTY"
                            ? "bg-secondary-container/10 text-secondary-fixed-dim border-secondary-container/30"
                            : "bg-primary-container/10 text-primary-container border-primary-container/30"
                        }`}
                      >
                        {q.difficultyClassification}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {/* TAB 4: ATTEMPTS & INTEGRITY AUDIT */}
      {activeTab === "ATTEMPTS" && (
        <article className="glass-panel rounded-3xl p-6 md:p-8 border border-outline-variant/30 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-outline-variant/20">
            <div>
              <h2 className="font-display text-xl font-bold text-on-surface">Officer Attempt Roster & Integrity Telemetry</h2>
              <p className="text-xs text-on-surface-variant mt-1">
                Monitors examination attempts, server-evaluated scores, and browser integrity events under Standard Secure Mode.
              </p>
            </div>
            <span className="text-xs font-label-caps text-emerald-400 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30">
              Anti-Cheat Active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-outline-variant/20 text-on-surface-variant font-label-caps uppercase">
                <tr>
                  <th className="py-3 px-3">Officer Name</th>
                  <th className="py-3 px-3">Assessment</th>
                  <th className="py-3 px-3">Score %</th>
                  <th className="py-3 px-3">Result</th>
                  <th className="py-3 px-3">Integrity Violations</th>
                  <th className="py-3 px-3">Submission Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 font-sans">
                {[
                  { officer: "Ravi Kumar", test: "asm-sql (SQL for Microdata)", score: 85, pass: true, violations: 0, reason: "NORMAL" },
                  { officer: "Priya Sharma", test: "asm-sample (Sample Survey Design)", score: 72, pass: true, violations: 1, reason: "NORMAL" },
                  { officer: "Amit Patel", test: "asm-sql (SQL for Microdata)", score: 58, pass: false, violations: 0, reason: "NORMAL" },
                  { officer: "Sunita Verma", test: "asm-price-indices (CPI/WPI)", score: 88, pass: true, violations: 0, reason: "NORMAL" },
                  { officer: "Rajesh Gupta", test: "asm-sample (Sample Survey Design)", score: 45, pass: false, violations: 3, reason: "NORMAL" },
                  { officer: "Vikram Malhotra", test: "asm-national-accounts (SNA 2008)", score: 92, pass: true, violations: 0, reason: "NORMAL" },
                ].map((row, i) => (
                  <tr key={i} className="hover:bg-white/5 transition-colors">
                    <td className="py-3 px-3 font-semibold text-on-surface">{row.officer}</td>
                    <td className="py-3 px-3 text-on-surface-variant">{row.test}</td>
                    <td className="py-3 px-3 font-mono font-bold text-on-surface">{row.score}%</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-label-caps uppercase font-bold border ${
                          row.pass
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : "bg-rose-500/10 text-rose-400 border-rose-500/30"
                        }`}
                      >
                        {row.pass ? "PASSED" : "FAILED"}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <span className={row.violations > 0 ? "text-amber-400 font-bold" : "text-on-surface-variant"}>
                        {row.violations} Infractions
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-on-surface-variant text-[11px]">{row.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {/* CREATE ASSESSMENT MODAL */}
      {createAsmOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-lg font-bold text-on-surface">Publish New Secure Assessment</h3>
              <button onClick={() => setCreateAsmOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssessment} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Assessment Title
                </label>
                <input
                  required
                  value={newAsm.title}
                  onChange={(e) => setNewAsm({ ...newAsm, title: e.target.value })}
                  placeholder="e.g. Price Indices & Inflation Deflator Benchmark Exam"
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Target Competency
                </label>
                <select
                  value={newAsm.competencyId}
                  onChange={(e) => setNewAsm({ ...newAsm, competencyId: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                >
                  {competencies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Time Limit (Minutes)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="180"
                    value={newAsm.timeLimitMinutes}
                    onChange={(e) => setNewAsm({ ...newAsm, timeLimitMinutes: Number(e.target.value) })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Passing Score (%)
                  </label>
                  <input
                    type="number"
                    min="40"
                    max="90"
                    value={newAsm.passingScore}
                    onChange={(e) => setNewAsm({ ...newAsm, passingScore: Number(e.target.value) })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-on-surface">Standard Secure Mode Enforcement</p>
                  <p className="text-[11px] text-on-surface-variant">Fullscreen lock, tab switch telemetry, answer stripping.</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-label-caps text-[10px] font-bold">
                  ACTIVE
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setCreateAsmOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingAsm}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {creatingAsm ? "Publishing..." : "Publish Assessment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
