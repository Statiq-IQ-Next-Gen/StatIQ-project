"use client";

import { useState } from "react";
import { Stat } from "@/components/app-shell";
import {
  FileCode,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Award,
  BookOpen,
  Upload,
  Download,
  X,
  FileText,
  ChevronRight,
  TrendingUp,
  Sparkles,
  RefreshCw,
  Send,
  Eye,
} from "lucide-react";
import type {
  Assignment,
  AssignmentSubmission,
  AssignmentType,
  RubricCriterion,
} from "@/types/domain";

interface LearnerAssignmentItem {
  allocationId: string;
  assignment: Assignment;
  competencyName: string;
  courseTitle?: string;
  status: "ASSIGNED" | "IN_PROGRESS" | "SUBMITTED" | "EVALUATED" | "OVERDUE";
  allocatedAt: string;
  submissionsCount: number;
  maxAttempts: number;
  canSubmit: boolean;
  isPastDeadline: boolean;
  hoursRemaining: number;
  latestSubmission?: AssignmentSubmission;
}

interface LearnerAssignmentsViewProps {
  initialAssignments: LearnerAssignmentItem[];
  learnerName: string;
  employeeId: string;
}

export function LearnerAssignmentsView({
  initialAssignments,
  learnerName,
  employeeId,
}: LearnerAssignmentsViewProps) {
  const [assignments, setAssignments] = useState<LearnerAssignmentItem[]>(initialAssignments);
  const [filterTab, setFilterTab] = useState<"ALL" | "ACTION" | "REVIEW" | "COMPLETED">("ALL");
  const [notice, setNotice] = useState<string | null>(null);

  // Active Workspace / Submission Modal
  const [activeItem, setActiveItem] = useState<LearnerAssignmentItem | null>(null);
  const [submissionComments, setSubmissionComments] = useState("");
  const [stagedFiles, setStagedFiles] = useState<
    Array<{ fileName: string; fileSize: number; mimeType: string; fileData?: string }>
  >([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customFileName, setCustomFileName] = useState("");

  // KPI calculations
  const totalCount = assignments.length;
  const actionRequiredCount = assignments.filter(
    (a) =>
      a.status === "ASSIGNED" ||
      a.latestSubmission?.status === "NEEDS_RESUBMISSION" ||
      (a.canSubmit && a.submissionsCount === 0)
  ).length;
  const inReviewCount = assignments.filter(
    (a) => a.latestSubmission?.status === "SUBMITTED" || a.latestSubmission?.status === "UNDER_REVIEW"
  ).length;
  const completedCount = assignments.filter(
    (a) => a.status === "EVALUATED" || a.latestSubmission?.status === "EVALUATED"
  ).length;

  // Filtered List
  const filteredAssignments = assignments.filter((item) => {
    if (filterTab === "ACTION") {
      return (
        item.status === "ASSIGNED" ||
        item.latestSubmission?.status === "NEEDS_RESUBMISSION" ||
        (item.canSubmit && item.submissionsCount === 0)
      );
    }
    if (filterTab === "REVIEW") {
      return (
        item.latestSubmission?.status === "SUBMITTED" ||
        item.latestSubmission?.status === "UNDER_REVIEW"
      );
    }
    if (filterTab === "COMPLETED") {
      return item.status === "EVALUATED" || item.latestSubmission?.status === "EVALUATED";
    }
    return true;
  });

  // Open Workspace
  function openWorkspace(item: LearnerAssignmentItem) {
    setActiveItem(item);
    setSubmissionComments("");
    setStagedFiles([]);
    setCustomFileName("");
  }

  // Handle file staging
  function handleAddFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const newFile = {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || "application/octet-stream",
    };
    setStagedFiles([...stagedFiles, newFile]);
    e.target.value = "";
  }

  // Handle manual simulated file attachment
  function handleAddSimulatedFile() {
    if (!customFileName.trim()) return;
    const fileName = customFileName.trim();
    const ext = fileName.split(".").pop()?.toLowerCase();
    let mimeType = "application/octet-stream";
    if (ext === "py") mimeType = "text/x-python";
    else if (ext === "r") mimeType = "text/x-r";
    else if (ext === "sql") mimeType = "text/x-sql";
    else if (ext === "csv") mimeType = "text/csv";
    else if (ext === "pdf") mimeType = "application/pdf";

    setStagedFiles([
      ...stagedFiles,
      {
        fileName,
        fileSize: Math.floor(12000 + Math.random() * 45000),
        mimeType,
      },
    ]);
    setCustomFileName("");
  }

  // Handle Work Submission
  async function handleSubmitWork(e: React.FormEvent) {
    e.preventDefault();
    if (!activeItem) return;
    if (!submissionComments.trim() && stagedFiles.length === 0) {
      setNotice("Please add your methodology notes or attach your completed solution files.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/learner/assignments/${activeItem.assignment.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comments: submissionComments,
          files: stagedFiles,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");

      setNotice(data.message || "Work product submitted successfully for trainer review!");
      setActiveItem(null);

      // Refresh learner assignments
      const refreshRes = await fetch("/api/learner/assignments");
      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        setAssignments(refreshData.assignments);
      }
    } catch (err: any) {
      setNotice(err.message || "Failed to submit assignment");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Format type labels
  function formatType(type: AssignmentType) {
    switch (type) {
      case "PRACTICAL_EXERCISE":
        return "Practical Exercise";
      case "STATISTICAL_ANALYSIS":
        return "Statistical Analysis";
      case "PYTHON_TASK":
        return "Python Automation";
      case "R_TASK":
        return "R Scripting Task";
      case "SQL_EXERCISE":
        return "SQL Pipeline";
      case "DATA_VISUALIZATION":
        return "Data Visualization";
      case "CASE_STUDY":
        return "Case Study";
      case "RESEARCH_ASSIGNMENT":
        return "Research Assignment";
      case "DOCUMENT_BASED":
        return "Document-Based";
      case "FIELD_SURVEY":
        return "Field Survey Design";
      default:
        return type;
    }
  }

  return (
    <div className="space-y-8 pb-16">
      {notice && (
        <div className="p-4 rounded-xl bg-primary-container/10 border border-primary-container/30 text-primary-container text-xs flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-container/20 border border-primary-container/30 flex items-center justify-center text-primary-container">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Practical Assignments & Submissions
              </h1>
              <p className="text-sm text-on-surface-variant">
                Official workforce practical exercises, microdata pipelines, and rubric-evaluated tasks.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs px-3 py-1.5 rounded-xl bg-surface-container border border-white/10 text-on-surface-variant">
            Learner: <span className="font-semibold text-on-surface">{learnerName}</span>
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat
          label="Total Allocated"
          value={String(totalCount)}
          hint="Assigned problem sets"
        />
        <div className="p-4 rounded-2xl bg-surface-container border border-amber-500/20 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-400">Action Required</span>
            {actionRequiredCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </div>
          <div className="text-2xl font-bold text-amber-300 mt-2">
            {actionRequiredCount}
          </div>
          <div className="text-xs text-on-surface-variant mt-1">Pending submission</div>
        </div>
        <Stat
          label="In Review"
          value={String(inReviewCount)}
          hint="Awaiting trainer grading"
        />
        <Stat
          label="Completed & Graded"
          value={String(completedCount)}
          hint="Evaluated with feedback"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-white/5 pb-2">
        <button
          onClick={() => setFilterTab("ALL")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            filterTab === "ALL"
              ? "bg-primary-container text-black shadow-md shadow-primary-container/10"
              : "bg-surface-container hover:bg-surface-container-highest text-on-surface-variant"
          }`}
        >
          All Assignments ({totalCount})
        </button>
        <button
          onClick={() => setFilterTab("ACTION")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            filterTab === "ACTION"
              ? "bg-primary-container text-black shadow-md shadow-primary-container/10"
              : "bg-surface-container hover:bg-surface-container-highest text-on-surface-variant"
          }`}
        >
          Action Required ({actionRequiredCount})
        </button>
        <button
          onClick={() => setFilterTab("REVIEW")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            filterTab === "REVIEW"
              ? "bg-primary-container text-black shadow-md shadow-primary-container/10"
              : "bg-surface-container hover:bg-surface-container-highest text-on-surface-variant"
          }`}
        >
          In Review ({inReviewCount})
        </button>
        <button
          onClick={() => setFilterTab("COMPLETED")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            filterTab === "COMPLETED"
              ? "bg-primary-container text-black shadow-md shadow-primary-container/10"
              : "bg-surface-container hover:bg-surface-container-highest text-on-surface-variant"
          }`}
        >
          Completed ({completedCount})
        </button>
      </div>

      {/* Assignments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredAssignments.map((item) => {
          const a = item.assignment;
          const sub = item.latestSubmission;
          const isEvaluated = sub?.status === "EVALUATED";
          const isNeedsResubmission = sub?.status === "NEEDS_RESUBMISSION";
          const isSubmitted = sub?.status === "SUBMITTED" || sub?.status === "UNDER_REVIEW";

          return (
            <div
              key={item.allocationId}
              className="p-5 rounded-2xl bg-surface-container border border-white/5 hover:border-primary-container/30 transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3">
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {formatType(a.type)}
                  </span>

                  {isEvaluated ? (
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        sub?.passed
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-red-500/20 text-red-300 border border-red-500/30"
                      }`}
                    >
                      {sub?.finalScore} / {a.maxMarks} ({sub?.percentage}%)
                    </span>
                  ) : isNeedsResubmission ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300">
                      Resubmit Requested
                    </span>
                  ) : isSubmitted ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/20 text-cyan-300">
                      In Review (v{sub?.version})
                    </span>
                  ) : item.isPastDeadline ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/20 text-red-300">
                      Overdue
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/5 text-on-surface-variant">
                      Assigned
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-bold text-base text-on-surface group-hover:text-primary-container transition-colors line-clamp-2">
                    {a.title}
                  </h3>
                  <div className="text-xs text-on-surface-variant font-mono mt-1">
                    {a.code} • {a.maxMarks} Marks
                  </div>
                </div>

                <p className="text-xs text-on-surface-variant line-clamp-2">
                  {a.description || a.instructions}
                </p>

                {/* Target Competency badge */}
                <div className="flex items-center gap-2 pt-1 text-xs">
                  <span className="text-on-surface-variant">Target Competency:</span>
                  <span className="font-semibold text-primary-container">
                    {item.competencyName}
                  </span>
                </div>
              </div>

              {/* Bottom section */}
              <div className="pt-3 border-t border-white/5 space-y-3">
                <div className="flex items-center justify-between text-xs text-on-surface-variant">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {item.isPastDeadline ? (
                      <span className="text-red-400 font-medium">Deadline passed</span>
                    ) : (
                      <span>Due in {Math.ceil(item.hoursRemaining / 24)} days</span>
                    )}
                  </div>
                  <div>
                    {item.submissionsCount}/{a.maxAttempts} attempts used
                  </div>
                </div>

                <button
                  onClick={() => openWorkspace(item)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    isEvaluated
                      ? "bg-surface-container-highest hover:bg-surface-container-highest/80 text-on-surface"
                      : "bg-primary-container text-black hover:opacity-90 shadow-md shadow-primary-container/10"
                  }`}
                >
                  {isEvaluated ? (
                    <>
                      <Eye className="w-4 h-4" />
                      View Evaluation & Feedback
                    </>
                  ) : (
                    <>
                      <FileCode className="w-4 h-4" />
                      {sub ? "View / Submit Revision" : "Open Workspace & Submit"}
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}

        {filteredAssignments.length === 0 && (
          <div className="col-span-full py-16 text-center text-on-surface-variant text-sm">
            No assignments found in this tab.
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────
          Assignment Workspace & Submission Modal
      ───────────────────────────────────────────────────────────────────────── */}
      {activeItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-3xl max-h-[90vh] bg-surface-container border border-white/10 rounded-2xl flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-surface-container-lowest/70">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-primary-container/20 text-primary-container border border-primary-container/30">
                    {activeItem.assignment.code}
                  </span>
                  <span className="text-xs text-on-surface-variant font-medium">
                    {formatType(activeItem.assignment.type)}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-on-surface mt-1">
                  {activeItem.assignment.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveItem(null)}
                className="p-2 rounded-xl hover:bg-surface-container-highest text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              {/* If Evaluated: Show Complete Feedback & Competency Gained */}
              {activeItem.latestSubmission?.status === "EVALUATED" && (
                <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                          Official Practical Evaluation Completed
                        </div>
                        <div className="text-lg font-bold text-on-surface">
                          Grade: {activeItem.latestSubmission.finalScore} /{" "}
                          {activeItem.assignment.maxMarks} (
                          {activeItem.latestSubmission.percentage}%)
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        activeItem.latestSubmission.passed
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-red-500/20 text-red-300 border border-red-500/30"
                      }`}
                    >
                      {activeItem.latestSubmission.passed ? "PASSED" : "NEEDS IMPROVEMENT"}
                    </span>
                  </div>

                  {/* Competency Updated Banner */}
                  <div className="p-3 rounded-xl bg-surface-container-lowest/80 border border-white/5 flex items-center gap-2.5 text-xs text-emerald-300 font-medium">
                    <Sparkles className="w-4 h-4 text-primary-container shrink-0" />
                    <span>
                      Official Competency Record in{" "}
                      <strong>{activeItem.competencyName}</strong> has been updated with direct
                      evidence source: Trainer Practical Evaluation.
                    </span>
                  </div>

                  {/* Trainer feedback message */}
                  {activeItem.latestSubmission.feedback && (
                    <div className="space-y-1">
                      <div className="font-semibold text-on-surface">Faculty Appraisal:</div>
                      <p className="text-on-surface-variant bg-surface-container-lowest/60 p-3 rounded-xl border border-white/5">
                        {activeItem.latestSubmission.feedback}
                      </p>
                    </div>
                  )}

                  {/* Strengths & Improvements */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {activeItem.latestSubmission.strengths &&
                      activeItem.latestSubmission.strengths.length > 0 && (
                        <div className="p-3 rounded-xl bg-surface-container-lowest/60 border border-white/5 space-y-1">
                          <span className="font-semibold text-emerald-400">Key Strengths:</span>
                          <ul className="list-disc list-inside space-y-0.5 text-on-surface-variant">
                            {activeItem.latestSubmission.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    {activeItem.latestSubmission.improvements &&
                      activeItem.latestSubmission.improvements.length > 0 && (
                        <div className="p-3 rounded-xl bg-surface-container-lowest/60 border border-white/5 space-y-1">
                          <span className="font-semibold text-amber-400">
                            Areas for Growth:
                          </span>
                          <ul className="list-disc list-inside space-y-0.5 text-on-surface-variant">
                            {activeItem.latestSubmission.improvements.map((imp, i) => (
                              <li key={i}>{imp}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </div>
                </div>
              )}

              {/* Resubmission requested banner */}
              {activeItem.latestSubmission?.status === "NEEDS_RESUBMISSION" && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 space-y-1.5">
                  <div className="font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Faculty Requested Resubmission
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    {activeItem.latestSubmission.feedback ||
                      "Please revise your solution according to the rubric criteria below and resubmit."}
                  </p>
                </div>
              )}

              {/* Assignment Instructions */}
              <div className="space-y-2">
                <h4 className="font-semibold text-sm text-on-surface">Instructions & Deliverables</h4>
                <div className="p-4 rounded-xl bg-surface-container-lowest border border-white/5 text-on-surface-variant whitespace-pre-line leading-relaxed">
                  {activeItem.assignment.instructions}
                </div>
              </div>

              {/* Starter Resources */}
              {activeItem.assignment.resources && activeItem.assignment.resources.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm text-on-surface">Starter Resources & Files</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {activeItem.assignment.resources.map((res) => (
                      <div
                        key={res.id}
                        className="p-3 rounded-xl bg-surface-container-lowest border border-white/5 flex items-center justify-between hover:border-primary-container/30 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-primary-container" />
                          <div>
                            <div className="font-semibold text-on-surface">{res.title}</div>
                            <div className="text-[10px] text-on-surface-variant font-mono">
                              {res.fileName} • {Math.round(res.fileSize / 1024)} KB
                            </div>
                          </div>
                        </div>
                        <a
                          href={res.fileUrl || "#"}
                          download={res.fileName}
                          className="p-1.5 rounded-lg bg-surface-container-highest hover:bg-surface-container-highest/80 text-on-surface"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Rubric Criteria Breakdown */}
              <div className="space-y-2">
                <h4 className="font-semibold text-sm text-on-surface">
                  Evaluation Rubric ({activeItem.assignment.rubric.length} Criteria)
                </h4>
                <div className="space-y-2">
                  {activeItem.assignment.rubric.map((r, idx) => {
                    const awardedMarks = activeItem.latestSubmission?.rubricScores?.[r.id];
                    return (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl bg-surface-container-lowest border border-white/5 flex items-start justify-between"
                      >
                        <div>
                          <span className="font-semibold text-on-surface">
                            {idx + 1}. {r.name}
                          </span>
                          <p className="text-[11px] text-on-surface-variant mt-0.5">
                            {r.description}
                          </p>
                        </div>
                        <div className="text-right ml-4 whitespace-nowrap">
                          {awardedMarks !== undefined ? (
                            <span className="font-mono font-bold text-emerald-400">
                              {awardedMarks} / {r.maxMarks} pts
                            </span>
                          ) : (
                            <span className="font-mono text-on-surface-variant">
                              Max {r.maxMarks} pts
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submission Form (Only if submission is permitted) */}
              {activeItem.canSubmit && (
                <form onSubmit={handleSubmitWork} className="space-y-4 pt-4 border-t border-white/5">
                  <h4 className="font-semibold text-sm text-on-surface">
                    Submit Practical Work (Attempt {activeItem.submissionsCount + 1} of{" "}
                    {activeItem.assignment.maxAttempts})
                  </h4>

                  {/* Late Warning */}
                  {activeItem.isPastDeadline && activeItem.assignment.lateSubmissionAllowed && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                      ⚠ The deadline has passed. A late deduction penalty of{" "}
                      <strong>{activeItem.assignment.latePenaltyPercent}% per day</strong> will be
                      applied upon grading.
                    </div>
                  )}

                  {/* Comments / Methodology Notes */}
                  <div className="space-y-1.5">
                    <label className="text-on-surface font-medium">
                      Methodology Notes, Assumptions & Findings
                    </label>
                    <textarea
                      rows={3}
                      value={submissionComments}
                      onChange={(e) => setSubmissionComments(e.target.value)}
                      placeholder="Summarize your approach, variance formulas used, library dependencies, or observations..."
                      className="w-full p-3 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface focus:outline-none focus:border-primary-container"
                    />
                  </div>

                  {/* Staged files list */}
                  {stagedFiles.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-semibold text-on-surface">Files to be Uploaded:</span>
                      <div className="space-y-1">
                        {stagedFiles.map((f, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-xl bg-surface-container-lowest border border-white/5 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <FileCode className="w-4 h-4 text-primary-container" />
                              <span className="font-mono">{f.fileName}</span>
                              <span className="text-[10px] text-on-surface-variant">
                                ({Math.round(f.fileSize / 1024)} KB)
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setStagedFiles(stagedFiles.filter((_, idx) => idx !== i))}
                              className="text-on-surface-variant hover:text-red-400"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Attachment Controls */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Browser File Upload */}
                    <label className="p-4 rounded-xl border border-dashed border-white/10 hover:border-primary-container/40 bg-surface-container-lowest/50 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors">
                      <Upload className="w-5 h-5 text-primary-container" />
                      <span className="font-semibold text-on-surface text-xs">
                        Select File from Computer
                      </span>
                      <span className="text-[10px] text-on-surface-variant">
                        .py, .R, .sql, .csv, .xlsx, .pdf, .zip
                      </span>
                      <input
                        type="file"
                        onChange={handleAddFile}
                        className="hidden"
                        accept=".py,.R,.r,.sql,.csv,.xlsx,.pdf,.docx,.zip"
                      />
                    </label>

                    {/* Or Manual Filename Entry (Convenient for in-browser environments) */}
                    <div className="p-3 rounded-xl bg-surface-container-lowest/50 border border-white/10 flex flex-col justify-between space-y-2">
                      <span className="text-[11px] font-semibold text-on-surface-variant">
                        Or Attach Work Product by Name:
                      </span>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customFileName}
                          onChange={(e) => setCustomFileName(e.target.value)}
                          placeholder="e.g. nss_sampling_model.py"
                          className="flex-1 p-2 rounded-lg bg-surface-container border border-white/10 text-xs font-mono text-on-surface"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddSimulatedFile();
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleAddSimulatedFile}
                          className="px-3 py-2 rounded-lg bg-surface-container-highest text-xs font-semibold"
                        >
                          Attach
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2.5 rounded-xl bg-primary-container text-black font-bold text-xs hover:opacity-90 transition-opacity shadow-lg shadow-primary-container/20 flex items-center gap-2 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      {isSubmitting ? "Submitting Work..." : "Submit Practical Assignment"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-white/5 bg-surface-container-lowest/50 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="px-4 py-2 rounded-xl bg-surface-container-highest text-on-surface text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
