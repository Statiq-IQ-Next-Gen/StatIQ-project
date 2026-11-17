"use client";

import { useState } from "react";
import Link from "next/link";
import { Stat } from "@/components/app-shell";
import {
  Target,
  Award,
  AlertTriangle,
  CheckCircle2,
  Clock,
  BookOpen,
  FileCode,
  FileText,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  ExternalLink,
  RefreshCw,
  X,
  CheckCircle,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import type {
  TrainingIntervention,
  InterventionActivity,
  InterventionActivityProgress,
  InterventionPriority,
  InterventionActivityStatus,
} from "@/types/domain";

export interface LearnerInterventionEnriched {
  intervention: TrainingIntervention & {
    progressPercent: number;
    activitiesCount: number;
    completedActivitiesCount: number;
  };
  competencyName: string;
  baselineScore: number;
  currentScore: number;
  requiredScore: number;
  remainingGap: number;
  activities: Array<
    InterventionActivity & {
      progress?: InterventionActivityProgress;
      status: InterventionActivityStatus;
      score?: number;
      completedAt?: string;
    }
  >;
  isOverdue: boolean;
}

interface LearnerInterventionsViewProps {
  initialData: LearnerInterventionEnriched[];
  employeeId: string;
  learnerName: string;
  learnerDesignation: string;
}

export function LearnerInterventionsView({
  initialData,
  employeeId,
  learnerName,
  learnerDesignation,
}: LearnerInterventionsViewProps) {
  const [data, setData] = useState<LearnerInterventionEnriched[]>(initialData);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "VERIFIED">("ALL");
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Activity Submission Modal State
  const [submittingActivity, setSubmittingActivity] = useState<{
    interventionId: string;
    activity: InterventionActivity;
    currentProgress?: InterventionActivityProgress;
  } | null>(null);
  const [progressPercent, setProgressPercent] = useState<number>(100);
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [loadingSubmit, setLoadingSubmit] = useState(false);

  const showToast = (type: "success" | "error", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 5000);
  };

  const refreshData = async () => {
    try {
      const res = await fetch(`/api/learner/interventions?employeeId=${employeeId}`);
      if (res.ok) {
        const refreshed = await res.json();
        if (Array.isArray(refreshed)) {
          setData(refreshed);
        } else if (refreshed.interventions) {
          setData(refreshed.interventions);
        }
      }
    } catch (err) {
      console.error("Failed to refresh learner interventions:", err);
    }
  };

  const totalPlans = data.length;
  const activePlans = data.filter(
    (d) =>
      d.intervention.status === "ACTIVE" ||
      d.intervention.status === "LEARNING_IN_PROGRESS" ||
      d.intervention.status === "VERIFICATION_PENDING"
  ).length;
  const verifiedGapsClosed = data.filter((d) => d.intervention.status === "CLOSED").length;
  const pendingActivities = data.reduce((acc, d) => {
    if (d.intervention.status === "CLOSED") return acc;
    const remaining = d.activities.filter((a) => a.status !== "COMPLETED").length;
    return acc + remaining;
  }, 0);

  const filteredInterventions = data.filter((item) => {
    const status = item.intervention.status;
    if (filterStatus === "ACTIVE") {
      return status === "ACTIVE" || status === "LEARNING_IN_PROGRESS" || status === "VERIFICATION_PENDING";
    }
    if (filterStatus === "VERIFIED") {
      return status === "CLOSED" || status === "COMPLETED";
    }
    return true;
  });

  const handleOpenActivitySubmit = (
    interventionId: string,
    activity: InterventionActivity,
    currentProgress?: InterventionActivityProgress
  ) => {
    setSubmittingActivity({ interventionId, activity, currentProgress });
    setProgressPercent(
      currentProgress?.progressPercent ?? (activity.status === "COMPLETED" ? 100 : 50)
    );
    setEvidenceNotes(currentProgress?.notes || currentProgress?.evidenceNotes || "");
    setSubmissionUrl(currentProgress?.evidenceUrl || currentProgress?.submissionUrl || "");
  };

  const handleActivitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingActivity) return;

    setLoadingSubmit(true);
    try {
      const res = await fetch(
        `/api/learner/interventions/${submittingActivity.interventionId}/activities/${submittingActivity.activity.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: progressPercent >= 100 ? "COMPLETED" : "IN_PROGRESS",
            progressPercent: Number(progressPercent),
            evidenceNotes,
            submissionUrl,
          }),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update activity");
      }

      showToast(
        "success",
        progressPercent >= 100
          ? `Activity marked as completed! Overall plan progress updated.`
          : `Progress updated to ${progressPercent}%.`
      );
      setSubmittingActivity(null);
      await refreshData();
    } catch (err: any) {
      showToast("error", err.message || "Failed to update activity");
    } finally {
      setLoadingSubmit(false);
    }
  };

  const getPriorityBadge = (priority?: InterventionPriority) => {
    switch (priority) {
      case "CRITICAL":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-error/20 text-error border border-error/30 animate-pulse">
            <AlertTriangle className="w-3 h-3" />
            CRITICAL DEFICIT
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <AlertCircle className="w-3 h-3" />
            HIGH PRIORITY
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
            MEDIUM
          </span>
        );
      case "LOW":
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-on-surface-variant">
            LOW
          </span>
        );
    }
  };

  const getStatusBadge = (status: string, isOverdue: boolean) => {
    if (isOverdue && status !== "CLOSED" && status !== "COMPLETED") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-error/20 text-error border border-error/30">
          <Clock className="w-3 h-3" />
          OVERDUE
        </span>
      );
    }

    switch (status) {
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary-container/20 text-primary-container border border-primary-container/30">
            <CheckCircle2 className="w-3 h-3" />
            VERIFIED CLOSED
          </span>
        );
      case "VERIFICATION_PENDING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/20 text-purple-400 border border-purple-500/30 animate-pulse">
            <ShieldCheck className="w-3 h-3" />
            AWAITING FACULTY APPRAISAL
          </span>
        );
      case "LEARNING_IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
            <Clock className="w-3 h-3" />
            IN PROGRESS
          </span>
        );
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            ACTIVE PLAN
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-on-surface-variant">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl border shadow-2xl backdrop-blur-md transition-all ${
            toastMessage.type === "success"
              ? "bg-primary-container/20 text-primary-container border-primary-container/40"
              : "bg-error/20 text-error border-error/40"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span className="text-sm font-medium">{toastMessage.text}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary-container/30 bg-primary-container/10 mb-2">
            <Target className="w-3.5 h-3.5 text-primary-container" />
            <span className="text-xs font-label-caps uppercase text-primary-container tracking-wider font-bold">
              Individualized Competency Development
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-on-surface tracking-tight">
            My Remediation Plans
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Faculty-supervised training interventions assigned to accelerate capability growth and close official
            MoSPI competency gaps for <span className="font-semibold text-on-surface">{learnerName}</span> (
            {learnerDesignation}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/learner/gaps"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-white/10 text-xs font-semibold text-on-surface transition-all"
          >
            <TrendingUp className="w-3.5 h-3.5 text-primary-container" />
            <span>View Competency Passport</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat
          label="Total Remediation Plans"
          value={String(totalPlans)}
          hint="Assigned by faculty"
        />
        <Stat
          label="Active Learning Plans"
          value={String(activePlans)}
          hint="Currently in progress"
        />
        <Stat
          label="Activities Remaining"
          value={String(pendingActivities)}
          hint="Pending coursework"
        />
        <Stat
          label="Verified Gaps Closed"
          value={String(verifiedGapsClosed)}
          hint="Official score upgraded"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2">
        <button
          onClick={() => setFilterStatus("ALL")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            filterStatus === "ALL"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          All Plans ({data.length})
        </button>
        <button
          onClick={() => setFilterStatus("ACTIVE")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            filterStatus === "ACTIVE"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          Active & In-Progress ({activePlans})
        </button>
        <button
          onClick={() => setFilterStatus("VERIFIED")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            filterStatus === "VERIFIED"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          Verified & Closed ({verifiedGapsClosed})
        </button>
      </div>

      {/* Plans List */}
      {filteredInterventions.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-surface-container/40 border border-white/5 space-y-3">
          <CheckCircle2 className="w-12 h-12 text-primary-container mx-auto opacity-60" />
          <h3 className="text-base font-bold text-on-surface">No active remediation plans assigned</h3>
          <p className="text-xs text-on-surface-variant max-w-md mx-auto">
            You do not currently have any pending competency remediations. Keep your competency profile sharp by
            exploring standard catalogue courses and skill assessments.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredInterventions.map((item) => {
            const plan = item.intervention;
            const isClosed = plan.status === "CLOSED";
            const isPendingVerif = plan.status === "VERIFICATION_PENDING";
            const baseline = item.baselineScore || 50;
            const target = item.requiredScore || plan.targetScore || 75;

            return (
              <div
                key={plan.id}
                className={`p-6 rounded-3xl border transition-all space-y-6 ${
                  isClosed
                    ? "bg-surface-container/40 border-white/5"
                    : isPendingVerif
                    ? "bg-purple-950/20 border-purple-500/30"
                    : "bg-surface-container/70 border-white/10 hover:border-white/20"
                }`}
              >
                {/* Plan Header */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {getPriorityBadge(plan.priority)}
                      {getStatusBadge(plan.status, item.isOverdue)}
                      <span className="text-xs font-mono text-on-surface-variant px-2.5 py-0.5 rounded-full bg-white/5 border border-white/5">
                        {plan.category ? plan.category.replace(/_/g, " ") : "SKILL GAP REMEDIATION"}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-on-surface">{plan.title}</h2>
                    <p className="text-xs text-primary-container font-semibold font-mono">
                      Targeted Competency: {item.competencyName}
                    </p>
                    {plan.objective && (
                      <p className="text-xs text-on-surface-variant max-w-2xl">
                        <span className="font-semibold text-on-surface">Remediation Objective:</span> {plan.objective}
                      </p>
                    )}
                  </div>

                  {/* Target Gauge Box */}
                  <div className="p-4 rounded-2xl bg-surface-container-highest/60 border border-white/5 shrink-0 text-center min-w-[180px] space-y-2">
                    <span className="text-[10px] font-label-caps text-on-surface-variant uppercase tracking-wider block">
                      Competency Target
                    </span>
                    <div className="flex items-center justify-center gap-2 font-mono font-bold">
                      <div className="text-xs text-error">
                        <span className="block text-[9px] uppercase font-label-caps text-on-surface-variant">
                          Baseline
                        </span>
                        {baseline}%
                      </div>
                      <span className="text-on-surface-variant">→</span>
                      <div className="text-sm text-primary-container">
                        <span className="block text-[9px] uppercase font-label-caps text-on-surface-variant">
                          Target
                        </span>
                        {target}%
                      </div>
                      {plan.finalScore !== undefined && (
                        <>
                          <span className="text-on-surface-variant">→</span>
                          <div className="text-xs text-purple-400">
                            <span className="block text-[9px] uppercase font-label-caps text-on-surface-variant">
                              Final
                            </span>
                            {plan.finalScore}%
                          </div>
                        </>
                      )}
                    </div>

                    <div className="pt-1 text-[11px] text-on-surface-variant">
                      Deadline:{" "}
                      <span className="text-on-surface font-semibold">
                        {plan.deadline ? new Date(plan.deadline).toLocaleDateString() : "Flexible"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Overall Plan Progress */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-on-surface-variant font-medium">Curriculum Progress</span>
                    <span className="font-bold text-on-surface font-mono">{plan.progressPercent}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary-container to-emerald-400 transition-all duration-500"
                      style={{ width: `${plan.progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Faculty Appraisal Banner (If Verified) */}
                {isClosed && (
                  <div className="p-4 rounded-2xl bg-primary-container/10 border border-primary-container/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-primary-container font-bold text-xs">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Faculty Post-Training Verification Completed</span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-primary-container">
                        +{plan.competencyGain || 0} pts gained ({plan.gapReductionPercent || 100}% gap reduction)
                      </span>
                    </div>
                    {plan.verificationNotes && (
                      <p className="text-xs text-on-surface-variant italic">
                        &ldquo;{plan.verificationNotes}&rdquo; —{" "}
                        <span className="font-semibold text-on-surface">
                          {plan.verifiedBy || "Faculty Evaluator"}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                {/* Sequenced Activities Checklist */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary-container" />
                      Required Activities Checklist
                    </h3>
                    <span className="text-xs text-on-surface-variant font-mono">
                      {item.activities.filter((a) => a.status === "COMPLETED").length} of {item.activities.length}{" "}
                      completed
                    </span>
                  </div>

                  <div className="space-y-2">
                    {item.activities.map((act, index) => {
                      const isComplete = act.status === "COMPLETED";
                      const isInProgress = act.status === "IN_PROGRESS";

                      return (
                        <div
                          key={act.id}
                          className={`p-4 rounded-2xl border transition-all ${
                            isComplete
                              ? "bg-primary-container/5 border-primary-container/20"
                              : isInProgress
                              ? "bg-blue-500/5 border-blue-500/20"
                              : "bg-surface-container-highest/40 border-white/5"
                          }`}
                        >
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono font-bold text-primary-container px-2 py-0.5 rounded bg-primary-container/10">
                                  Step {index + 1}: {act.type}
                                </span>
                                {isComplete ? (
                                  <span className="text-[10px] font-bold text-primary-container flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Completed
                                  </span>
                                ) : isInProgress ? (
                                  <span className="text-[10px] font-semibold text-blue-400 flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    In Progress ({act.progress?.progressPercent || 50}%)
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-on-surface-variant">Not Started</span>
                                )}
                              </div>

                              <h4 className="text-sm font-bold text-on-surface">{act.title}</h4>
                              {act.instructions && (
                                <p className="text-xs text-on-surface-variant">{act.instructions}</p>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2 shrink-0">
                              {/* Direct resource links if applicable */}
                              {act.type === "COURSE" && (
                                <Link
                                  href="/learner/courses"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-on-surface transition-all"
                                >
                                  <BookOpen className="w-3.5 h-3.5 text-primary-container" />
                                  <span>Open Course</span>
                                </Link>
                              )}
                              {act.type === "ASSIGNMENT" && (
                                <Link
                                  href="/learner/assignments"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-on-surface transition-all"
                                >
                                  <FileCode className="w-3.5 h-3.5 text-amber-400" />
                                  <span>Assignments</span>
                                </Link>
                              )}
                              {act.type === "ASSESSMENT" && (
                                <Link
                                  href="/learner/assessments"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-on-surface transition-all"
                                >
                                  <Award className="w-3.5 h-3.5 text-purple-400" />
                                  <span>Assessments</span>
                                </Link>
                              )}

                              {!isClosed && (
                                <button
                                  onClick={() => handleOpenActivitySubmit(plan.id, act, act.progress)}
                                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                    isComplete
                                      ? "bg-white/5 text-on-surface-variant hover:bg-white/10"
                                      : "bg-primary-container text-black font-bold hover:shadow-[0_0_15px_rgba(57,255,20,0.3)] active:scale-95"
                                  }`}
                                >
                                  {isComplete ? (
                                    <>
                                      <span>Edit Evidence</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle className="w-3.5 h-3.5" />
                                      <span>Submit Progress</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Submission Notes & Evidence Display */}
                          {(act.progress?.notes || act.progress?.evidenceNotes) && (
                            <div className="mt-2 pt-2 border-t border-white/5 text-[11px] text-on-surface-variant">
                              <span className="font-semibold text-on-surface">Submitted Evidence:</span>{" "}
                              {act.progress.notes || act.progress.evidenceNotes}
                              {(act.progress.evidenceUrl || act.progress.submissionUrl) && (
                                <a
                                  href={act.progress.evidenceUrl || act.progress.submissionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-2 text-primary-container underline inline-flex items-center gap-0.5"
                                >
                                  <span>View Artifact</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ACTIVITY SUBMISSION MODAL */}
      {submittingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-lg rounded-3xl bg-surface-container border border-white/10 p-6 md:p-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-mono text-primary-container font-bold uppercase">
                  Activity Progress Submission
                </span>
                <h3 className="text-lg font-bold text-on-surface">{submittingActivity.activity.title}</h3>
              </div>
              <button
                onClick={() => setSubmittingActivity(null)}
                className="p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleActivitySubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-on-surface">Completion Percentage (%)</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={10}
                    value={progressPercent}
                    onChange={(e) => setProgressPercent(Number(e.target.value))}
                    className="w-full accent-primary-container cursor-pointer"
                  />
                  <span className="font-mono font-bold text-sm text-primary-container w-12 text-right">
                    {progressPercent}%
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-on-surface">
                  Submission Notes & Evidence of Completion *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detail the modules reviewed, exercises completed, or findings calculated..."
                  value={evidenceNotes}
                  onChange={(e) => setEvidenceNotes(e.target.value)}
                  className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary-container/50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-on-surface">
                  Artifact / Repository / Document URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://github.com/... or https://drive.google.com/..."
                  value={submissionUrl}
                  onChange={(e) => setSubmissionUrl(e.target.value)}
                  className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary-container/50"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setSubmittingActivity(null)}
                  className="px-4 py-2 rounded-xl border border-white/10 bg-surface-container text-xs font-semibold text-on-surface hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingSubmit}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-xs shadow-[0_0_15px_rgba(57,255,20,0.25)] disabled:opacity-50"
                >
                  {loadingSubmit ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Confirm & Save Progress</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
