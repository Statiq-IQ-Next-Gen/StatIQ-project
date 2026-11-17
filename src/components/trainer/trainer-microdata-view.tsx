"use client";

import { useState } from "react";
import { MicrodataCatalogue } from "@/components/microdata-catalogue";
import { Notice } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Database,
  Plus,
  CheckCircle2,
  Clock,
  Layers,
  FileCode,
  Users,
  Search,
  ExternalLink,
  X,
  FileText,
  Award,
} from "lucide-react";

interface MicrodataAssignmentItem {
  id: string;
  datasetName: string;
  topic: string;
  assignedOfficers: string;
  department: string;
  assignedDate: string;
  deadline: string;
  status: "ASSIGNED" | "IN_PROGRESS" | "SUBMITTED" | "VERIFIED";
  verifiedScore?: number;
}

export function TrainerMicrodataView() {
  const { t } = useTranslation();

  const [activeTab, setActiveTab] = useState<"CATALOGUE" | "ASSIGNMENTS">("CATALOGUE");
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<MicrodataAssignmentItem[]>([
    {
      id: "mda-101",
      datasetName: "Periodic Labour Force Survey (PLFS) 2023-24",
      topic: "Sampling Weights & Household Stratification Multipliers",
      assignedOfficers: "Priya Sharma, Amit Patel",
      department: "Survey Design and Research Division (SDRD)",
      assignedDate: "2026-10-18",
      deadline: "2026-11-20",
      status: "SUBMITTED",
      verifiedScore: 88,
    },
    {
      id: "mda-102",
      datasetName: "Annual Survey of Industries (ASI) 2022-23",
      topic: "Ex-factory Gross Output & GVA Aggregation by 2-digit NIC",
      assignedOfficers: "Sunita Verma, Rajesh Gupta",
      department: "Economic Statistics Division (ESD)",
      assignedDate: "2026-10-25",
      deadline: "2026-11-28",
      status: "IN_PROGRESS",
    },
    {
      id: "mda-103",
      datasetName: "78th Round NSS: Domestic Tourism & Multiple Indicator Survey",
      topic: "Outlier Truncation & Non-response Imputation Models",
      assignedOfficers: "Vikram Malhotra",
      department: "Data Quality & Assurance",
      assignedDate: "2026-11-02",
      deadline: "2026-12-05",
      status: "ASSIGNED",
    },
  ]);

  const [newAssignment, setNewAssignment] = useState({
    datasetName: "Periodic Labour Force Survey (PLFS) 2023-24",
    topic: "Sampling Weights & Household Stratification Multipliers",
    assignedOfficers: "All SDRD Investigators",
    department: "Survey Design and Research Division (SDRD)",
    deadline: "2026-12-15",
    taskGuidance: "Execute weighted tabulation of urban unemployment rates using Block 4 multipliers in Python/SQL.",
  });
  const [submitting, setSubmitting] = useState(false);

  function handleCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      const item: MicrodataAssignmentItem = {
        id: `mda-${Date.now().toString(36)}`,
        datasetName: newAssignment.datasetName,
        topic: newAssignment.topic,
        assignedOfficers: newAssignment.assignedOfficers,
        department: newAssignment.department,
        assignedDate: new Date().toISOString().split("T")[0],
        deadline: newAssignment.deadline,
        status: "ASSIGNED",
      };
      setAssignments((prev) => [item, ...prev]);
      setAssignModalOpen(false);
      setSubmitting(false);
      setToastMessage(`Practical microdata exercise assigned to ${newAssignment.assignedOfficers}!`);
      setTimeout(() => setToastMessage(null), 4000);
    }, 600);
  }

  function handleVerifySubmission(id: string) {
    setAssignments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: "VERIFIED", verifiedScore: 92 } : a))
    );
    setToastMessage("Officer practical exercise verified and scored (92%).");
    setTimeout(() => setToastMessage(null), 4000);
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-tertiary-container/30 bg-tertiary-container/10 font-label-caps text-xs text-tertiary-fixed-dim">
            <Database className="w-3.5 h-3.5" />
            {t("microdata.trainerBadge", "MOSPI MICRODATA / UNIT DATA CATALOGUE")}
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
            Microdata Curriculum & Practical Exercises
          </h1>
          <p className="text-on-surface-variant text-base max-w-2xl leading-relaxed">
            Browse official unit records from NSS, ASI, PLFS, and Economic Census via eSankhyiki MCP. Assign dataset analysis exercises to cohorts and review computational results.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setAssignModalOpen(true)}
            className="glow-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow-lg"
          >
            <Plus className="w-4 h-4" />
            Assign Dataset Exercise
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-1">
        <button
          onClick={() => setActiveTab("CATALOGUE")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold transition-all ${
            activeTab === "CATALOGUE"
              ? "bg-tertiary-container/20 text-tertiary-fixed-dim border border-tertiary-container/40"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <Database className="w-4 h-4" />
          Official eSankhyiki Datasets Catalog
        </button>

        <button
          onClick={() => setActiveTab("ASSIGNMENTS")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold transition-all ${
            activeTab === "ASSIGNMENTS"
              ? "bg-tertiary-container/20 text-tertiary-fixed-dim border border-tertiary-container/40"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <Users className="w-4 h-4" />
          Active Practical Assignments ({assignments.length})
        </button>
      </div>

      {/* TAB 1: CATALOGUE */}
      {activeTab === "CATALOGUE" && (
        <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30">
          <MicrodataCatalogue detailsBase="/trainer/microdata" allowAssign />
        </div>
      )}

      {/* TAB 2: ACTIVE ASSIGNMENTS */}
      {activeTab === "ASSIGNMENTS" && (
        <article className="glass-panel rounded-3xl p-6 md:p-8 border border-outline-variant/30 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-outline-variant/20">
            <div>
              <h2 className="font-display text-xl font-bold text-on-surface">Officer Practical Submissions</h2>
              <p className="text-xs text-on-surface-variant mt-1">
                Submissions of statistical analysis notebooks, multiplier formulas, and data cleaning scripts based on MoSPI unit records.
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30">
              Verified by Faculty
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-outline-variant/20 text-on-surface-variant font-label-caps uppercase">
                <tr>
                  <th className="py-3 px-3">Dataset Name</th>
                  <th className="py-3 px-3">Statistical Topic</th>
                  <th className="py-3 px-3">Assigned Officers</th>
                  <th className="py-3 px-3">Deadline</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Score</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 font-sans">
                {assignments.map((item) => (
                  <tr key={item.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-3.5 px-3 font-semibold text-on-surface max-w-xs">{item.datasetName}</td>
                    <td className="py-3.5 px-3 text-on-surface-variant max-w-xs">{item.topic}</td>
                    <td className="py-3.5 px-3 text-on-surface">{item.assignedOfficers}</td>
                    <td className="py-3.5 px-3 font-mono text-on-surface-variant">{item.deadline}</td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-label-caps uppercase font-bold border ${
                          item.status === "VERIFIED"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                            : item.status === "SUBMITTED"
                            ? "bg-primary-container/10 text-primary-container border-primary-container/30"
                            : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold text-primary">
                      {item.verifiedScore ? `${item.verifiedScore}%` : "—"}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      {item.status === "SUBMITTED" ? (
                        <button
                          onClick={() => handleVerifySubmission(item.id)}
                          className="glow-button px-3 py-1.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black"
                        >
                          Review & Grade
                        </button>
                      ) : (
                        <span className="text-[11px] text-on-surface-variant">Verified</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {/* ASSIGN DATASET EXERCISE MODAL */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-lg font-bold text-on-surface">Assign MoSPI Dataset Exercise</h3>
              <button onClick={() => setAssignModalOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Select Official Dataset
                </label>
                <select
                  value={newAssignment.datasetName}
                  onChange={(e) => setNewAssignment({ ...newAssignment, datasetName: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="Periodic Labour Force Survey (PLFS) 2023-24">Periodic Labour Force Survey (PLFS) 2023-24</option>
                  <option value="Annual Survey of Industries (ASI) 2022-23">Annual Survey of Industries (ASI) 2022-23</option>
                  <option value="Consumer Price Index (CPI-Rural/Urban) 2024">Consumer Price Index (CPI-Rural/Urban) 2024</option>
                  <option value="78th Round NSS: Multiple Indicator Survey">78th Round NSS: Multiple Indicator Survey</option>
                  <option value="6th Economic Census (Enterprise Microdata)">6th Economic Census (Enterprise Microdata)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Statistical Methodology Topic
                </label>
                <input
                  required
                  value={newAssignment.topic}
                  onChange={(e) => setNewAssignment({ ...newAssignment, topic: e.target.value })}
                  placeholder="e.g. Household Multipliers & Stratified Ratio Estimators"
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Target Cohort / Officers
                  </label>
                  <input
                    required
                    value={newAssignment.assignedOfficers}
                    onChange={(e) => setNewAssignment({ ...newAssignment, assignedOfficers: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Submission Deadline
                  </label>
                  <input
                    type="date"
                    required
                    value={newAssignment.deadline}
                    onChange={(e) => setNewAssignment({ ...newAssignment, deadline: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Exercise Rubric & Task Instructions
                </label>
                <textarea
                  rows={3}
                  required
                  value={newAssignment.taskGuidance}
                  onChange={(e) => setNewAssignment({ ...newAssignment, taskGuidance: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {submitting ? "Assigning..." : "Assign to Officers"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
