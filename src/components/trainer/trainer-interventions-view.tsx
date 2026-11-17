"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Stat } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Award,
  Target,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  BookOpen,
  Layers,
  Plus,
  Search,
  Filter,
  X,
  ChevronRight,
  TrendingUp,
  ShieldCheck,
  ArrowRight,
  FileText,
  Sparkles,
  RefreshCw,
  CheckCircle,
  BarChart3,
  Calendar,
  AlertCircle,
  Briefcase,
  FileCode,
  GraduationCap,
  Percent,
} from "lucide-react";
import type {
  Competency,
  Course,
  Cohort,
  Assessment,
  Assignment,
  Employee,
  TrainingIntervention,
  InterventionPriority,
  InterventionCategory,
  InterventionActivityType,
  InterventionActivityStatus,
  VerificationOutcome,
} from "@/types/domain";
import type {
  InterventionDashboardSummary,
  EnrichedInterventionListItem,
  DetectedSkillGap,
  InterventionDetailAnalytics,
} from "@/lib/services/intervention-service";

interface TrainerInterventionsViewProps {
  initialKpis: InterventionDashboardSummary;
  initialInterventions: EnrichedInterventionListItem[];
  initialDetectedGaps: DetectedSkillGap[];
  initialAnalytics: any;
  competencies: Competency[];
  courses: Course[];
  cohorts: Cohort[];
  assessments: Assessment[];
  assignments: Assignment[];
  employees: Employee[];
  trainerName?: string;
}

export function TrainerInterventionsView({
  initialKpis,
  initialInterventions,
  initialDetectedGaps,
  initialAnalytics,
  competencies,
  courses,
  cohorts,
  assessments,
  assignments,
  employees,
  trainerName = "Dr. Rajeshwar Rao",
}: TrainerInterventionsViewProps) {
  const { t } = useTranslation();

  // Primary State
  const [kpis, setKpis] = useState<InterventionDashboardSummary>(initialKpis);
  const [interventions, setInterventions] = useState<EnrichedInterventionListItem[]>(initialInterventions);
  const [detectedGaps, setDetectedGaps] = useState<DetectedSkillGap[]>(initialDetectedGaps);
  const [analytics, setAnalytics] = useState<any>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"interventions" | "radar" | "analytics">("interventions");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [competencyFilter, setCompetencyFilter] = useState<string>("ALL");
  const [cohortFilter, setCohortFilter] = useState<string>("ALL");

  // Notifications / Alerts
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  // Detail Drawer State
  const [selectedInterventionId, setSelectedInterventionId] = useState<string | null>(null);
  const [interventionDetail, setInterventionDetail] = useState<InterventionDetailAnalytics | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Creation Wizard Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [newPlan, setNewPlan] = useState<{
    employeeId: string;
    competencyId: string;
    title: string;
    objective: string;
    expectedOutcome: string;
    category: InterventionCategory;
    priority: InterventionPriority;
    cohortId: string;
    targetScore: number;
    startDate: string;
    deadline: string;
    instructions: string;
    activities: Array<{
      title: string;
      type: InterventionActivityType;
      targetId?: string;
      targetTitle?: string;
      weight: number;
      isRequired: boolean;
      minPassScore?: number;
      dueDate?: string;
      instructions?: string;
    }>;
  }>({
    employeeId: employees[0]?.id || "",
    competencyId: competencies[0]?.id || "",
    title: "",
    objective: "",
    expectedOutcome: "",
    category: "SKILL_GAP_REMEDIATION",
    priority: "HIGH",
    cohortId: cohorts[0]?.id || "",
    targetScore: 75,
    startDate: new Date().toISOString().split("T")[0],
    deadline: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
    instructions: "Complete all assigned curriculum modules and practical exercises.",
    activities: [
      {
        title: "Foundation Theory Review",
        type: "COURSE",
        weight: 1,
        isRequired: true,
        minPassScore: 70,
        instructions: "Review core methodology chapters and complete inline quizzes.",
      },
      {
        title: "Hands-on Practical Lab",
        type: "ASSIGNMENT",
        weight: 2,
        isRequired: true,
        minPassScore: 75,
        instructions: "Execute survey data validation and submit analysis script.",
      },
      {
        title: "Verification Assessment",
        type: "ASSESSMENT",
        weight: 2,
        isRequired: true,
        minPassScore: 80,
        instructions: "Proctored statistical competence evaluation.",
      },
    ],
  });

  // Verification Workspace Modal State
  const [verifyingIntervention, setVerifyingIntervention] = useState<EnrichedInterventionListItem | null>(null);
  const [postScore, setPostScore] = useState<number>(80);
  const [verificationOutcome, setVerificationOutcome] = useState<VerificationOutcome>("SUCCESSFULLY_REMEDIATED");
  const [verificationNotes, setVerificationNotes] = useState<string>("");
  const [submittingVerification, setSubmittingVerification] = useState(false);

  // Helper Toast
  const showToast = (type: "success" | "error" | "info", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Filtered interventions
  const filteredInterventions = useMemo(() => {
    return interventions.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && item.priority !== priorityFilter) return false;
      if (competencyFilter !== "ALL" && item.competencyId !== competencyFilter) return false;
      if (cohortFilter !== "ALL" && item.cohortId !== cohortFilter) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchTitle = item.title?.toLowerCase().includes(query);
        const matchLearner = item.learnerName?.toLowerCase().includes(query);
        const matchComp = item.competencyName?.toLowerCase().includes(query);
        const matchObj = item.objective?.toLowerCase().includes(query);
        if (!matchTitle && !matchLearner && !matchComp && !matchObj) return false;
      }
      return true;
    });
  }, [interventions, statusFilter, priorityFilter, competencyFilter, cohortFilter, searchQuery]);

  // Open detail drawer
  const openDetailDrawer = async (id: string) => {
    setSelectedInterventionId(id);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/trainer/interventions/${id}`);
      if (!res.ok) throw new Error("Failed to load intervention details");
      const data = await res.json();
      setInterventionDetail(data);
    } catch (err: any) {
      showToast("error", err.message || "Failed to load details");
    } finally {
      setLoadingDetail(false);
    }
  };

  // Close detail drawer
  const closeDetailDrawer = () => {
    setSelectedInterventionId(null);
    setInterventionDetail(null);
  };

  // Refresh data
  const refreshAllData = async () => {
    try {
      const [intRes, detRes, anaRes] = await Promise.all([
        fetch("/api/trainer/interventions"),
        fetch("/api/trainer/interventions/detect"),
        fetch("/api/trainer/interventions/analytics"),
      ]);
      if (intRes.ok) {
        const intData = await intRes.json();
        setKpis(intData.kpis);
        setInterventions(intData.interventions);
      }
      if (detRes.ok) {
        const detData = await detRes.json();
        setDetectedGaps(detData.detectedGaps);
      }
      if (anaRes.ok) {
        const anaData = await anaRes.json();
        setAnalytics(anaData);
      }
    } catch (err) {
      console.error("Refresh error:", err);
    }
  };

  // Prefill Create Wizard from Detected Gap
  const prefillFromDetectedGap = (gap: DetectedSkillGap) => {
    const comp = competencies.find((c) => c.id === gap.competencyId);
    const emp = employees.find((e) => e.id === gap.employeeId);

    setNewPlan({
      employeeId: gap.employeeId,
      competencyId: gap.competencyId,
      title: `Targeted Remediation: ${gap.competencyName} for ${gap.learnerName}`,
      objective: `Remediate deficit in ${gap.competencyName} from ${gap.currentProficiency}% to meet target ${gap.requiredProficiency}% proficiency.`,
      expectedOutcome: `Officer will demonstrate required proficiency in ${gap.competencyName} through rigorous practical exercises and post-intervention assessment.`,
      category: "SKILL_GAP_REMEDIATION",
      priority: gap.priority,
      cohortId: cohorts[0]?.id || "",
      targetScore: gap.requiredProficiency,
      startDate: new Date().toISOString().split("T")[0],
      deadline: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
      instructions: `Follow the sequenced learning plan to close the identified competency gap of ${gap.gap} points.`,
      activities: gap.recommendedActivities.map((rec, idx) => ({
        title: rec.title,
        type: rec.type,
        targetId: rec.targetId,
        targetTitle: rec.title,
        weight: idx === 0 ? 1 : 2,
        isRequired: true,
        minPassScore: idx === gap.recommendedActivities.length - 1 ? gap.requiredProficiency : 70,
        instructions: rec.reason,
      })),
    });

    setShowCreateModal(true);
  };

  // Submit Create Intervention
  const handleCreateIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlan.employeeId || !newPlan.competencyId) {
      showToast("error", "Learner and Competency are required");
      return;
    }

    setSubmittingCreate(true);
    try {
      const res = await fetch("/api/trainer/interventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPlan),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create intervention");
      }

      const created = await res.json();
      showToast("success", `Training Intervention successfully created for ${created.employeeId}!`);
      setShowCreateModal(false);
      await refreshAllData();
      setActiveTab("interventions");
    } catch (err: any) {
      showToast("error", err.message || "Failed to create intervention");
    } finally {
      setSubmittingCreate(false);
    }
  };

  // Open Verification Modal
  const openVerificationModal = (intervention: EnrichedInterventionListItem) => {
    setVerifyingIntervention(intervention);
    setPostScore(Math.max(intervention.targetScore || 75, (intervention.baselineScore || 50) + 20));
    setVerificationOutcome("SUCCESSFULLY_REMEDIATED");
    setVerificationNotes(
      `Faculty post-remediation appraisal for ${intervention.learnerName}. Officer demonstrated clear mastery in practical coursework.`
    );
  };

  // Submit Verification & Closure
  const handleVerifyIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyingIntervention) return;

    setSubmittingVerification(true);
    try {
      const res = await fetch(`/api/trainer/interventions/${verifyingIntervention.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postScore: Number(postScore),
          outcome: verificationOutcome,
          notes: verificationNotes,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to verify intervention");
      }

      const result = await res.json();
      showToast(
        "success",
        `Intervention closed! Competency gain: +${result.competencyImprovement} pts. Gap reduction: ${result.gapReductionPercent}%. Official competency updated!`
      );
      setVerifyingIntervention(null);
      await refreshAllData();
      if (selectedInterventionId === verifyingIntervention.id) {
        openDetailDrawer(selectedInterventionId);
      }
    } catch (err: any) {
      showToast("error", err.message || "Failed to verify intervention");
    } finally {
      setSubmittingVerification(false);
    }
  };

  // Activity Status Update from Drawer
  const handleUpdateActivityStatus = async (
    activityId: string,
    status: InterventionActivityStatus,
    progressPercent: number
  ) => {
    if (!selectedInterventionId || !interventionDetail) return;

    try {
      const res = await fetch(`/api/trainer/interventions/${selectedInterventionId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId,
          employeeId: interventionDetail.intervention.employeeId,
          status,
          progressPercent,
          trainerNotes: `Trainer updated status to ${status}`,
        }),
      });

      if (!res.ok) throw new Error("Failed to update activity");
      showToast("success", `Activity updated to ${status}`);
      await openDetailDrawer(selectedInterventionId);
      await refreshAllData();
    } catch (err: any) {
      showToast("error", err.message || "Failed to update activity");
    }
  };

  // Priority badge helper
  const getPriorityBadge = (priority: InterventionPriority) => {
    switch (priority) {
      case "CRITICAL":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-error/20 text-error border border-error/30 animate-pulse">
            <AlertTriangle className="w-3 h-3" />
            CRITICAL
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <AlertCircle className="w-3 h-3" />
            HIGH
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
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-on-surface-variant border border-white/10">
            LOW
          </span>
        );
    }
  };

  // Status badge helper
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
            CLOSED (VERIFIED)
          </span>
        );
      case "VERIFICATION_PENDING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/20 text-purple-400 border border-purple-500/30 animate-pulse">
            <ShieldCheck className="w-3 h-3" />
            PENDING VERIFICATION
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
            ACTIVE
          </span>
        );
      case "PLANNED":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-on-surface-variant border border-white/10">
            PLANNED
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
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl border shadow-2xl backdrop-blur-md transition-all animate-bounce ${
            toastMessage.type === "success"
              ? "bg-primary-container/20 text-primary-container border-primary-container/40"
              : toastMessage.type === "error"
              ? "bg-error/20 text-error border-error/40"
              : "bg-blue-500/20 text-blue-400 border-blue-500/40"
          }`}
        >
          {toastMessage.type === "success" && <CheckCircle2 className="w-5 h-5 shrink-0" />}
          {toastMessage.type === "error" && <AlertTriangle className="w-5 h-5 shrink-0" />}
          {toastMessage.type === "info" && <AlertCircle className="w-5 h-5 shrink-0" />}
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
              Workforce Remediation & Competency Closure
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-on-surface tracking-tight">
            Training Interventions & Remediation
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Detect critical competency gaps, assign targeted multi-activity remediation plans, track progress, and
            verify measurable capability gains.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setActiveTab("radar");
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-surface-container-high hover:bg-surface-container-highest text-sm font-semibold text-on-surface transition-all active:scale-95"
          >
            <Sparkles className="w-4 h-4 text-primary-container" />
            <span>Gap Radar ({detectedGaps.length})</span>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-sm shadow-[0_0_20px_rgba(57,255,20,0.25)] hover:shadow-[0_0_25px_rgba(57,255,20,0.4)] transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Create Intervention</span>
          </button>
        </div>
      </div>

      {/* Executive KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <Stat
          label="Total Plans"
          value={String(kpis.totalInterventions)}
          hint="All lifecycles"
        />
        <Stat
          label="In Progress"
          value={String(kpis.activeInterventions)}
          hint="Officers learning"
        />
        <Stat
          label="Awaiting Verification"
          value={String(kpis.pendingVerification)}
          hint="Ready for trainer"
        />
        <Stat
          label="Verified Closed"
          value={String(kpis.successfullyClosed)}
          hint="Gaps closed"
        />
        <Stat
          label="Overdue Alert"
          value={String(kpis.overdueInterventions)}
          hint="Action needed"
        />
        <Stat
          label="Officers Enrolled"
          value={String(kpis.learnersUnderRemediation)}
          hint="In remediation"
        />
        <Stat
          label="Avg Gain"
          value={`+${kpis.averageCompetencyImprovement} pts`}
          hint="Post vs baseline"
        />
        <Stat
          label="Success Rate"
          value={`${kpis.interventionSuccessRate}%`}
          hint="Verified closure"
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto custom-scrollbar">
        <button
          onClick={() => setActiveTab("interventions")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "interventions"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Active Interventions</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-white/10">{interventions.length}</span>
        </button>

        <button
          onClick={() => setActiveTab("radar")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "radar"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Skill-Gap Detection Radar</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-amber-500/20 text-amber-400">
            {detectedGaps.length} detected
          </span>
        </button>

        <button
          onClick={() => setActiveTab("analytics")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "analytics"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Remediation Analytics & Verification Impact</span>
        </button>
      </div>

      {/* TAB 1: INTERVENTIONS LIFECYCLE TABLE */}
      {activeTab === "interventions" && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 p-4 rounded-2xl bg-surface-container/60 border border-white/5">
            <div className="relative md:col-span-1">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-3.5" />
              <input
                type="text"
                placeholder="Search officer, competency..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Statuses ({interventions.length})</option>
              <option value="ACTIVE">Active</option>
              <option value="LEARNING_IN_PROGRESS">Learning In Progress</option>
              <option value="VERIFICATION_PENDING">Pending Verification</option>
              <option value="COMPLETED">Completed</option>
              <option value="CLOSED">Closed (Verified)</option>
              <option value="PLANNED">Planned</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">Critical Priority</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>

            <select
              value={competencyFilter}
              onChange={(e) => setCompetencyFilter(e.target.value)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Competencies</option>
              {competencies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={cohortFilter}
              onChange={(e) => setCohortFilter(e.target.value)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Cohorts & Batches</option>
              {cohorts.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>

          {/* Interventions List */}
          {filteredInterventions.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-surface-container/40 border border-white/5 space-y-3">
              <Target className="w-12 h-12 text-on-surface-variant mx-auto opacity-40" />
              <p className="text-base font-semibold text-on-surface">No interventions match the selected filters.</p>
              <p className="text-xs text-on-surface-variant">
                Try adjusting your search criteria or create a new remediation plan.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInterventions.map((item) => {
                const isPendingVerif = item.status === "VERIFICATION_PENDING";
                const isOverdue = item.isOverdue;

                return (
                  <div
                    key={item.id}
                    className={`p-5 rounded-2xl border transition-all ${
                      isPendingVerif
                        ? "bg-purple-950/20 border-purple-500/30 shadow-[0_0_20px_rgba(168,85,247,0.1)]"
                        : isOverdue
                        ? "bg-error/10 border-error/30"
                        : "bg-surface-container/60 border-white/5 hover:border-white/15"
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Left: Officer and Plan Info */}
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {item.priority && getPriorityBadge(item.priority)}
                          {getStatusBadge(item.status, isOverdue)}
                          <span className="text-xs font-mono text-on-surface-variant px-2 py-0.5 rounded bg-white/5">
                            {item.category ? item.category.replace(/_/g, " ") : "SKILL GAP REMEDIATION"}
                          </span>
                          {item.cohortName && (
                            <span className="text-xs text-primary-container px-2 py-0.5 rounded bg-primary-container/10 border border-primary-container/20">
                              {item.cohortName}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-base font-bold text-on-surface hover:text-primary-container transition-colors">
                            {item.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant mt-1">
                            <span className="font-semibold text-on-surface flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-primary-container" />
                              {item.learnerName} ({item.learnerDesignation})
                            </span>
                            <span>•</span>
                            <span>{item.departmentName}</span>
                            <span>•</span>
                            <span className="text-primary-container font-mono">
                              Competency: {item.competencyName}
                            </span>
                          </div>
                        </div>

                        {item.objective && (
                          <p className="text-xs text-on-surface-variant/90 line-clamp-1">
                            <span className="font-semibold text-on-surface">Objective:</span> {item.objective}
                          </p>
                        )}
                      </div>

                      {/* Middle: Metrics & Progress */}
                      <div className="flex items-center gap-6 lg:border-l lg:border-white/10 lg:pl-6">
                        <div className="space-y-1 text-center min-w-[90px]">
                          <span className="text-[10px] font-label-caps text-on-surface-variant block uppercase">
                            Baseline → Target
                          </span>
                          <div className="text-sm font-bold font-mono text-on-surface">
                            <span className="text-error">{item.baselineScore || 0}%</span>
                            <span className="text-on-surface-variant mx-1">→</span>
                            <span className="text-primary-container">{item.targetScore}%</span>
                          </div>
                          {item.finalScore !== undefined && (
                            <span className="text-xs font-mono text-purple-400 block font-semibold">
                              Achieved: {item.finalScore}%
                            </span>
                          )}
                        </div>

                        <div className="space-y-1 min-w-[130px]">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-on-surface-variant">Progress</span>
                            <span className="font-bold text-on-surface">{item.progressPercent}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-primary-container to-emerald-400 transition-all duration-500"
                              style={{ width: `${item.progressPercent}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-on-surface-variant block">
                            Target: {item.deadline ? new Date(item.deadline).toLocaleDateString() : "N/A"}
                          </span>
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-2 lg:border-l lg:border-white/10 lg:pl-6">
                        {isPendingVerif && (
                          <button
                            onClick={() => openVerificationModal(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-500 text-white font-bold text-xs shadow-[0_0_15px_rgba(168,85,247,0.4)] hover:bg-purple-600 transition-all active:scale-95"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verify & Close</span>
                          </button>
                        )}

                        <button
                          onClick={() => openDetailDrawer(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold text-on-surface transition-all border border-white/10"
                        >
                          <span>View Plan</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUTOMATED SKILL-GAP DETECTION RADAR */}
      {activeTab === "radar" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-gradient-to-r from-amber-500/10 via-surface-container to-primary-container/10 border border-amber-500/20">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-on-surface">
                  Automated Competency Deficit Radar & Remediation Engine
                </h2>
                <p className="text-xs text-on-surface-variant">
                  This engine monitors all statistical officers in real-time, scanning live competency scores against
                  MoSPI role profiles. Critical and high gaps trigger automated multi-activity remediation suggestions.
                </p>
                <div className="flex items-center gap-4 text-xs font-medium text-on-surface pt-2">
                  <span className="flex items-center gap-1.5 text-error">
                    <span className="w-2 h-2 rounded-full bg-error" />
                    Critical Gaps (≥40% deficit):{" "}
                    {detectedGaps.filter((g) => g.priority === "CRITICAL").length}
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-400">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    High Gaps (≥25% deficit): {detectedGaps.filter((g) => g.priority === "HIGH").length}
                  </span>
                  <span className="flex items-center gap-1.5 text-blue-400">
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                    Medium/Low Gaps:{" "}
                    {detectedGaps.filter((g) => g.priority === "MEDIUM" || g.priority === "LOW").length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {detectedGaps.map((gap, index) => (
              <div
                key={`${gap.employeeId}-${gap.competencyId}-${index}`}
                className="p-5 rounded-2xl bg-surface-container/60 border border-white/5 hover:border-white/15 transition-all space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      {getPriorityBadge(gap.priority)}
                      <span className="text-xs text-on-surface-variant font-mono">
                        {gap.department} • {gap.targetRole}
                      </span>
                      {gap.hasActiveIntervention && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                          Active Intervention Exists
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-on-surface">
                      {gap.learnerName}: Deficit in {gap.competencyName}
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      <span className="font-semibold text-on-surface">Risk Assessment:</span> {gap.riskReason}
                    </p>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <span className="text-[10px] uppercase font-label-caps text-on-surface-variant block">
                        Gap Amount
                      </span>
                      <span className="text-lg font-bold font-mono text-error">-{gap.gap} pts</span>
                      <span className="text-[11px] text-on-surface-variant block">
                        {gap.currentProficiency}% / {gap.requiredProficiency}%
                      </span>
                    </div>

                    <button
                      onClick={() => prefillFromDetectedGap(gap)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-xs shadow-[0_0_15px_rgba(57,255,20,0.2)] hover:shadow-[0_0_20px_rgba(57,255,20,0.35)] transition-all active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Generate Remediation Plan</span>
                    </button>
                  </div>
                </div>

                {/* Recommended Activities Sequence */}
                {gap.recommendedActivities && gap.recommendedActivities.length > 0 && (
                  <div className="pt-3 border-t border-white/5">
                    <span className="text-xs font-semibold text-on-surface block mb-2">
                      Recommended Multi-Activity Remediation Path:
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {gap.recommendedActivities.map((act, aIdx) => (
                        <div
                          key={aIdx}
                          className="p-2.5 rounded-xl bg-surface-container-highest/50 border border-white/5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-primary-container font-mono text-[10px]">
                              {aIdx + 1}. {act.type}
                            </span>
                            <span className="text-on-surface-variant text-[10px]">{act.durationMinutes} min</span>
                          </div>
                          <p className="font-medium text-on-surface line-clamp-1">{act.title}</p>
                          <p className="text-[10px] text-on-surface-variant line-clamp-1">{act.reason}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: REMEDIATION ANALYTICS */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-surface-container/60 border border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary-container" />
                Intervention Success Impact
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-on-surface-variant">Closed Interventions</span>
                  <span className="font-bold text-on-surface">{kpis.successfullyClosed}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-on-surface-variant">Overall Success Rate</span>
                  <span className="font-bold text-primary-container font-mono">
                    {kpis.interventionSuccessRate}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-on-surface-variant">Avg Competency Improvement</span>
                  <span className="font-bold text-primary-container font-mono">
                    +{kpis.averageCompetencyImprovement} points
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden mt-2">
                  <div
                    className="h-full bg-primary-container"
                    style={{ width: `${kpis.interventionSuccessRate}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-surface-container/60 border border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-400" />
                Category Distribution
              </h3>
              <div className="space-y-2 text-xs">
                {Object.entries(kpis.categoryBreakdown || {}).map(([cat, count]) => (
                  <div key={cat} className="flex items-center justify-between">
                    <span className="text-on-surface-variant">{cat.replace(/_/g, " ")}</span>
                    <span className="font-mono font-bold text-on-surface">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-surface-container/60 border border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Priority Breakdown
              </h3>
              <div className="space-y-2 text-xs">
                {Object.entries(kpis.priorityBreakdown || {}).map(([pri, count]) => (
                  <div key={pri} className="flex items-center justify-between">
                    <span className="text-on-surface-variant">{pri}</span>
                    <span className="font-mono font-bold text-on-surface">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Competency Level Improvement Matrix */}
          <div className="p-6 rounded-2xl bg-surface-container/60 border border-white/5 space-y-4">
            <h3 className="text-base font-bold text-on-surface flex items-center gap-2">
              <Award className="w-4 h-4 text-primary-container" />
              Competency-Level Improvement Matrix
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-on-surface">
                <thead>
                  <tr className="border-b border-white/10 text-on-surface-variant font-label-caps">
                    <th className="py-3 px-4">Competency</th>
                    <th className="py-3 px-4">Total Remediated</th>
                    <th className="py-3 px-4">Avg Baseline</th>
                    <th className="py-3 px-4">Avg Post Score</th>
                    <th className="py-3 px-4">Avg Gain</th>
                    <th className="py-3 px-4">Success Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {analytics?.competencyAnalytics?.map((ca: any) => (
                    <tr key={ca.competencyId} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 px-4 font-semibold">{ca.competencyName}</td>
                      <td className="py-3 px-4 font-mono">{ca.totalInterventions}</td>
                      <td className="py-3 px-4 font-mono text-error">{ca.averageBaseline}%</td>
                      <td className="py-3 px-4 font-mono text-primary-container">{ca.averagePostScore}%</td>
                      <td className="py-3 px-4 font-mono font-bold text-primary-container">+{ca.averageGain} pts</td>
                      <td className="py-3 px-4 font-mono">{ca.successRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CREATE INTERVENTION WIZARD MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto custom-scrollbar rounded-3xl bg-surface-container border border-white/10 p-6 md:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="space-y-1">
                <h2 className="text-xl font-display font-bold text-on-surface">
                  Create Targeted Training Intervention
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Configure structured multi-activity remediation plan for an identified statistical officer.
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateIntervention} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Learner Select */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Statistical Officer (Learner) *</label>
                  <select
                    value={newPlan.employeeId}
                    onChange={(e) => {
                      const empId = e.target.value;
                      setNewPlan((prev) => ({
                        ...prev,
                        employeeId: empId,
                      }));
                    }}
                    required
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} — {emp.designation} ({emp.departmentId})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Competency Select */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Target Competency *</label>
                  <select
                    value={newPlan.competencyId}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, competencyId: e.target.value }))}
                    required
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  >
                    {competencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.categoryId})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Priority */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Urgency / Priority *</label>
                  <select
                    value={newPlan.priority}
                    onChange={(e) =>
                      setNewPlan((prev) => ({ ...prev, priority: e.target.value as InterventionPriority }))
                    }
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  >
                    <option value="CRITICAL">Critical (Immediate remediation)</option>
                    <option value="HIGH">High Priority</option>
                    <option value="MEDIUM">Medium Priority</option>
                    <option value="LOW">Low Priority</option>
                  </select>
                </div>

                {/* Category */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Intervention Category *</label>
                  <select
                    value={newPlan.category}
                    onChange={(e) =>
                      setNewPlan((prev) => ({ ...prev, category: e.target.value as InterventionCategory }))
                    }
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  >
                    <option value="SKILL_GAP_REMEDIATION">Skill Gap Remediation</option>
                    <option value="PRACTICAL_TRAINING">Practical Training</option>
                    <option value="STATISTICAL_METHODOLOGY">Statistical Methodology</option>
                    <option value="TECHNICAL_SKILLS">Technical Skills (Python/R/SQL)</option>
                    <option value="DATA_QUALITY">Data Quality Assurance</option>
                    <option value="MICRODATA_ANALYSIS">Microdata Analysis</option>
                    <option value="ASSESSMENT_RECOVERY">Assessment Recovery</option>
                    <option value="ROLE_READINESS">Role Readiness</option>
                  </select>
                </div>

                {/* Title */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-on-surface">Intervention Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Accelerated Remediation: Sample Survey Design & Weighting"
                    value={newPlan.title}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  />
                </div>

                {/* Objective */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-on-surface">Remediation Objective *</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Define precise gap to address and target capabilities..."
                    value={newPlan.objective}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, objective: e.target.value }))}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  />
                </div>

                {/* Target Score & Deadline */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Target Competency Score (%) *</label>
                  <input
                    type="number"
                    min={60}
                    max={100}
                    value={newPlan.targetScore}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, targetScore: Number(e.target.value) }))}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Completion Deadline *</label>
                  <input
                    type="date"
                    required
                    value={newPlan.deadline}
                    onChange={(e) => setNewPlan((prev) => ({ ...prev, deadline: e.target.value }))}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  />
                </div>
              </div>

              {/* Multi-Activity Plan Builder */}
              <div className="space-y-3 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface">Curriculum Activities Sequence</h3>
                    <p className="text-xs text-on-surface-variant">
                      Activities must be completed by the learner before post-assessment verification.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setNewPlan((prev) => ({
                        ...prev,
                        activities: [
                          ...prev.activities,
                          {
                            title: `Remediation Module ${prev.activities.length + 1}`,
                            type: "ASSIGNMENT",
                            weight: 1,
                            isRequired: true,
                            minPassScore: 75,
                            instructions: "Complete practical task.",
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-semibold text-on-surface hover:bg-white/15"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Activity</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {newPlan.activities.map((act, index) => (
                    <div
                      key={index}
                      className="p-3 rounded-xl bg-surface-container-highest/40 border border-white/5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-primary-container">
                          Activity #{index + 1}
                        </span>
                        {newPlan.activities.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewPlan((prev) => ({
                                ...prev,
                                activities: prev.activities.filter((_, i) => i !== index),
                              }))
                            }
                            className="text-on-surface-variant hover:text-error text-xs"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <select
                          value={act.type}
                          onChange={(e) => {
                            const updated = [...newPlan.activities];
                            updated[index].type = e.target.value as InterventionActivityType;
                            setNewPlan({ ...newPlan, activities: updated });
                          }}
                          className="bg-surface-container border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-on-surface"
                        >
                          <option value="COURSE">Online Course</option>
                          <option value="ASSIGNMENT">Practical Assignment</option>
                          <option value="ASSESSMENT">Standard Assessment</option>
                          <option value="PRACTICAL">Lab / Field Exercise</option>
                          <option value="MICRODATA">Microdata Analysis</option>
                          <option value="TRAINER_SESSION">Trainer Mentoring Session</option>
                        </select>

                        <input
                          type="text"
                          placeholder="Activity Title"
                          value={act.title}
                          onChange={(e) => {
                            const updated = [...newPlan.activities];
                            updated[index].title = e.target.value;
                            setNewPlan({ ...newPlan, activities: updated });
                          }}
                          className="md:col-span-2 bg-surface-container border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-on-surface"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-surface-container text-xs font-semibold text-on-surface hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-xs shadow-[0_0_20px_rgba(57,255,20,0.25)] hover:shadow-[0_0_25px_rgba(57,255,20,0.4)] disabled:opacity-50"
                >
                  {submittingCreate ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Plan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Create & Dispatch Plan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INTERVENTION DETAIL DRAWER */}
      {selectedInterventionId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl h-full bg-surface-container border-l border-white/10 p-6 md:p-8 overflow-y-auto custom-scrollbar space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="space-y-1">
                <span className="text-[10px] font-mono text-primary-container uppercase tracking-wider">
                  Intervention #{selectedInterventionId}
                </span>
                <h2 className="text-xl font-bold text-on-surface">Plan Details & Progress</h2>
              </div>
              <button
                onClick={closeDetailDrawer}
                className="p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-20 text-center space-y-3">
                <RefreshCw className="w-8 h-8 text-primary-container animate-spin mx-auto" />
                <p className="text-xs text-on-surface-variant">Loading intervention intelligence...</p>
              </div>
            ) : interventionDetail ? (
              <div className="space-y-6">
                {/* Officer Card */}
                <div className="p-4 rounded-2xl bg-surface-container-highest/40 border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-on-surface">{interventionDetail.learner.name}</h3>
                      <p className="text-xs text-on-surface-variant">
                        {interventionDetail.learner.designation} • {interventionDetail.learner.department}
                      </p>
                    </div>
                    {interventionDetail.intervention.priority &&
                      getPriorityBadge(interventionDetail.intervention.priority)}
                  </div>
                  <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs font-mono">
                    <span className="text-on-surface-variant">Target Role:</span>
                    <span className="text-primary-container font-semibold">
                      {interventionDetail.learner.targetRole}
                    </span>
                  </div>
                </div>

                {/* Score Comparison Gauge */}
                <div className="p-4 rounded-2xl bg-surface-container-highest/40 border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-on-surface uppercase tracking-wider">
                      Competency Baseline vs Target
                    </h4>
                    <span className="text-xs font-bold text-primary-container">
                      {interventionDetail.metrics.progressPercent}% Complete
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-white/5">
                      <span className="text-on-surface-variant block text-[10px]">Baseline</span>
                      <span className="text-base font-bold text-error font-mono">
                        {interventionDetail.metrics.baselineScore}%
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5">
                      <span className="text-on-surface-variant block text-[10px]">Target</span>
                      <span className="text-base font-bold text-primary-container font-mono">
                        {interventionDetail.metrics.requiredScore}%
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5">
                      <span className="text-on-surface-variant block text-[10px]">Current Score</span>
                      <span className="text-base font-bold text-purple-400 font-mono">
                        {interventionDetail.metrics.currentScore}%
                      </span>
                    </div>
                  </div>

                  {interventionDetail.metrics.competencyImprovement > 0 && (
                    <div className="p-2.5 rounded-xl bg-primary-container/10 border border-primary-container/20 text-xs flex items-center justify-between text-primary-container">
                      <span>Verified Capability Gain:</span>
                      <span className="font-bold font-mono">
                        +{interventionDetail.metrics.competencyImprovement} pts (
                        {interventionDetail.metrics.gapReductionPercent}% gap closed)
                      </span>
                    </div>
                  )}
                </div>

                {/* Activities Checklist */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-on-surface">Curriculum Activities</h4>
                    <span className="text-xs text-on-surface-variant">
                      {interventionDetail.activities.filter((a) => a.progress?.status === "COMPLETED").length} /{" "}
                      {interventionDetail.activities.length} completed
                    </span>
                  </div>

                  <div className="space-y-2">
                    {interventionDetail.activities.map((act) => {
                      const isComplete = act.progress?.status === "COMPLETED";

                      return (
                        <div
                          key={act.id}
                          className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                            isComplete
                              ? "bg-primary-container/5 border-primary-container/20"
                              : "bg-surface-container-highest/30 border-white/5"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <span className="font-mono text-[10px] text-primary-container font-bold">
                                [{act.type}]
                              </span>
                              <h5 className="font-semibold text-on-surface">{act.title}</h5>
                              {act.instructions && (
                                <p className="text-[11px] text-on-surface-variant">{act.instructions}</p>
                              )}
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                isComplete
                                  ? "bg-primary-container/20 text-primary-container"
                                  : "bg-white/10 text-on-surface-variant"
                              }`}
                            >
                              {act.progress?.status || "NOT_STARTED"}
                            </span>
                          </div>

                          {/* Quick Trainer Checkoff */}
                          <div className="flex items-center justify-between pt-2 border-t border-white/5">
                            <span className="text-on-surface-variant text-[10px]">
                              {act.progress?.score !== undefined || act.progress?.scoreAchieved !== undefined
                                ? `Score: ${act.progress.score ?? act.progress.scoreAchieved}%`
                                : `Min Required: ${act.passingScore || act.minPassScore || 70}%`}
                            </span>

                            {!isComplete ? (
                              <button
                                onClick={() => handleUpdateActivityStatus(act.id, "COMPLETED", 100)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-primary-container/20 hover:text-primary-container text-[11px] font-semibold text-on-surface transition-all"
                              >
                                <CheckCircle className="w-3 h-3" />
                                <span>Mark Completed</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-primary-container font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                Verified Done
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Audit Lifecycle History */}
                {interventionDetail.statusHistory && interventionDetail.statusHistory.length > 0 && (
                  <div className="space-y-2 pt-4 border-t border-white/10">
                    <h4 className="text-xs font-semibold text-on-surface uppercase tracking-wider">
                      Audit Trail & Transitions
                    </h4>
                    <div className="space-y-1.5">
                      {interventionDetail.statusHistory.map((h) => (
                        <div
                          key={h.id}
                          className="flex items-start justify-between text-[11px] p-2 rounded-lg bg-white/5 text-on-surface-variant"
                        >
                          <div>
                            <span className="font-semibold text-on-surface">
                              {h.previousStatus} → {h.newStatus}
                            </span>
                            {h.reason && <p className="text-[10px] opacity-75">{h.reason}</p>}
                          </div>
                          <span className="font-mono text-[10px]">
                            {new Date(h.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* TRAINER VERIFICATION WORKSPACE MODAL */}
      {verifyingIntervention && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-2xl rounded-3xl bg-surface-container border border-purple-500/30 p-6 md:p-8 space-y-6 shadow-[0_0_50px_rgba(168,85,247,0.2)]">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Faculty Verification Gate</span>
                </div>
                <h2 className="text-xl font-display font-bold text-on-surface">
                  Verify & Close Remediation Plan
                </h2>
              </div>
              <button
                onClick={() => setVerifyingIntervention(null)}
                className="p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVerifyIntervention} className="space-y-5">
              {/* Officer & Competency Overview */}
              <div className="p-4 rounded-2xl bg-surface-container-highest/40 border border-white/5 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">Learner:</span>
                  <span className="font-bold text-on-surface">
                    {verifyingIntervention.learnerName} ({verifyingIntervention.learnerDesignation})
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">Target Competency:</span>
                  <span className="font-mono text-primary-container font-semibold">
                    {verifyingIntervention.competencyName}
                  </span>
                </div>
              </div>

              {/* Mathematical Metrics Live Box */}
              {(() => {
                const baseline = verifyingIntervention.baselineScore ?? verifyingIntervention.initialScore ?? 50;
                const required = verifyingIntervention.targetScore || 75;
                const post = Number(postScore) || 0;
                const initialGap = Math.max(0, required - baseline);
                const competencyGain = post - baseline;
                const remainingGap = Math.max(0, required - post);
                const gapReduction = initialGap - remainingGap;
                const gapReductionPercent =
                  initialGap > 0
                    ? Math.min(100, Math.max(0, Math.round((gapReduction / initialGap) * 100)))
                    : 100;

                return (
                  <div className="p-4 rounded-2xl bg-purple-950/20 border border-purple-500/30 space-y-3">
                    <h3 className="text-xs font-bold text-purple-300 uppercase tracking-wider">
                      Live Verification Analytics
                    </h3>
                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="p-2 rounded-xl bg-black/20">
                        <span className="text-on-surface-variant block text-[10px]">Baseline</span>
                        <span className="font-bold text-error font-mono">{baseline}%</span>
                      </div>
                      <div className="p-2 rounded-xl bg-black/20">
                        <span className="text-on-surface-variant block text-[10px]">Post Score</span>
                        <span className="font-bold text-primary-container font-mono">{post}%</span>
                      </div>
                      <div className="p-2 rounded-xl bg-black/20">
                        <span className="text-on-surface-variant block text-[10px]">Capability Gain</span>
                        <span
                          className={`font-bold font-mono ${
                            competencyGain >= 0 ? "text-primary-container" : "text-error"
                          }`}
                        >
                          {competencyGain >= 0 ? `+${competencyGain}` : competencyGain} pts
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-black/20">
                        <span className="text-on-surface-variant block text-[10px]">Gap Closed</span>
                        <span className="font-bold text-purple-400 font-mono">{gapReductionPercent}%</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Form Inputs */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">
                    Post-Training Assessment / Evaluation Score (%) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={postScore}
                    onChange={(e) => setPostScore(Number(e.target.value))}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface font-mono font-bold focus:outline-none focus:border-purple-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Verification Determination *</label>
                  <select
                    value={verificationOutcome}
                    onChange={(e) => setVerificationOutcome(e.target.value as VerificationOutcome)}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-purple-400"
                  >
                    <option value="SUCCESSFULLY_REMEDIATED">
                      SUCCESSFULLY REMEDIATED (Competency deficit resolved)
                    </option>
                    <option value="PARTIALLY_IMPROVED">
                      PARTIALLY IMPROVED (Progress demonstrated, minor gap remains)
                    </option>
                    <option value="FURTHER_TRAINING_REQUIRED">
                      FURTHER TRAINING REQUIRED (Did not achieve benchmark)
                    </option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Faculty Appraisal & Notes *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Provide detailed feedback on learner capability, verified competencies, and recommended next steps..."
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-purple-400"
                  />
                </div>
              </div>

              {/* Verification Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setVerifyingIntervention(null)}
                  className="px-4 py-2.5 rounded-xl border border-white/10 bg-surface-container text-xs font-semibold text-on-surface hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingVerification}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-[0_0_20px_rgba(168,85,247,0.3)] disabled:opacity-50 transition-all active:scale-95"
                >
                  {submittingVerification ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Updating Database...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Finalize Verification & Update Official Competency Record</span>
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
