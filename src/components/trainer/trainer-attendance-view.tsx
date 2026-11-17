"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Stat } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Search,
  Filter,
  Plus,
  X,
  ChevronRight,
  TrendingUp,
  Download,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Briefcase,
  MapPin,
  RefreshCw,
  Sparkles,
  BarChart3,
  Layers,
  ArrowRight,
  UserCheck,
  UserX,
  Hourglass,
  CalendarDays,
} from "lucide-react";
import type {
  Cohort,
  Course,
  Employee,
  AttendanceStatus,
  TrainingMode,
  SessionRegisterStatus,
  CorrectionStatus,
  AttendanceRiskCategory,
  AttendanceRiskAlert,
  AttendanceCorrectionRequest,
} from "@/types/domain";
import type {
  AttendanceDashboardSummary,
  EnrichedTrainingSession,
  SessionRosterItem,
  AttendanceDateFilter,
} from "@/lib/services/attendance-service";

interface TrainerAttendanceViewProps {
  initialSummary: AttendanceDashboardSummary;
  initialSessions: EnrichedTrainingSession[];
  initialAlerts: AttendanceRiskAlert[];
  initialCorrections: AttendanceCorrectionRequest[];
  cohorts: Cohort[];
  courses: Course[];
  employees: Employee[];
  trainerName?: string;
}

export function TrainerAttendanceView({
  initialSummary,
  initialSessions,
  initialAlerts,
  initialCorrections,
  cohorts,
  courses,
  employees,
  trainerName = "Dr. Rajeshwar Rao",
}: TrainerAttendanceViewProps) {
  const { t } = useTranslation();

  // Primary State
  const [summary, setSummary] = useState<AttendanceDashboardSummary>(initialSummary);
  const [sessions, setSessions] = useState<EnrichedTrainingSession[]>(initialSessions);
  const [alerts, setAlerts] = useState<AttendanceRiskAlert[]>(initialAlerts);
  const [corrections, setCorrections] = useState<AttendanceCorrectionRequest[]>(initialCorrections);
  const [activeTab, setActiveTab] = useState<"sessions" | "register" | "alerts" | "corrections" | "analytics">("sessions");

  // Filters
  const [dateFilter, setDateFilter] = useState<AttendanceDateFilter>("ALL");
  const [cohortFilter, setCohortFilter] = useState<string>("ALL");
  const [courseFilter, setCourseFilter] = useState<string>("ALL");
  const [modeFilter, setModeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Toast
  const [toastMessage, setToastMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const showToast = (type: "success" | "error" | "info", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Active Register State
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(initialSessions[0]?.id || null);
  const [registerData, setRegisterData] = useState<{
    session: EnrichedTrainingSession;
    roster: SessionRosterItem[];
    summary: any;
  } | null>(null);
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [selectedLearnerIds, setSelectedLearnerIds] = useState<Set<string>>(new Set());
  const [submittingRegister, setSubmittingRegister] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Create Session Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [newSessionForm, setNewSessionForm] = useState({
    title: "",
    description: "",
    cohortId: cohorts[0]?.id || "",
    courseId: courses[0]?.id || "",
    sessionDate: new Date().toISOString().split("T")[0],
    startTime: "09:30",
    endTime: "12:30",
    venue: "NSSTA Campus Greater Noida / Hall A",
    trainingMode: "CLASSROOM" as TrainingMode,
    maxParticipants: 35,
  });

  // Review Correction State
  const [reviewingCorrection, setReviewingCorrection] = useState<AttendanceCorrectionRequest | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Refresh data from server
  const refreshAllData = async () => {
    try {
      const [sumRes, sessRes, alertRes, corrRes] = await Promise.all([
        fetch(`/api/trainer/attendance/summary?dateRange=${dateFilter}&cohortId=${cohortFilter}`),
        fetch(`/api/trainer/attendance/sessions?dateRange=${dateFilter}&cohortId=${cohortFilter}&courseId=${courseFilter}&trainingMode=${modeFilter}&registerStatus=${statusFilter}&search=${encodeURIComponent(searchQuery)}`),
        fetch("/api/trainer/attendance/alerts"),
        fetch("/api/trainer/attendance/corrections"),
      ]);

      if (sumRes.ok) setSummary(await sumRes.json());
      if (sessRes.ok) {
        const d = await sessRes.json();
        setSessions(d.sessions || []);
      }
      if (alertRes.ok) {
        const d = await alertRes.json();
        setAlerts(d.alerts || []);
      }
      if (corrRes.ok) {
        const d = await corrRes.json();
        setCorrections(d.corrections || []);
      }
    } catch (err) {
      console.warn("Refresh failed:", err);
    }
  };

  // Open Attendance Register for a Session
  const openAttendanceRegister = async (sessionId: string) => {
    setSelectedSessionId(sessionId);
    setLoadingRegister(true);
    setActiveTab("register");
    try {
      const res = await fetch(`/api/trainer/attendance/sessions/${sessionId}/register`);
      if (!res.ok) throw new Error("Failed to load attendance register");
      const data = await res.json();
      setRegisterData(data);
      setSelectedLearnerIds(new Set());
    } catch (err: any) {
      showToast("error", err.message || "Failed to load register");
    } finally {
      setLoadingRegister(false);
    }
  };

  // Update Status for an individual learner in active register
  const handleRosterStatusChange = (employeeId: string, status: AttendanceStatus) => {
    if (!registerData) return;
    const nowTime = new Date().toTimeString().slice(0, 5); // "09:30"

    const updatedRoster = registerData.roster.map((item) => {
      if (item.employeeId === employeeId) {
        return {
          ...item,
          status,
          checkInTime: status === "PRESENT" || status === "LATE" ? item.checkInTime || nowTime : item.checkInTime,
        };
      }
      return item;
    });

    setRegisterData({
      ...registerData,
      roster: updatedRoster,
    });
  };

  // Update Remarks for learner
  const handleRosterRemarksChange = (employeeId: string, trainerRemarks: string) => {
    if (!registerData) return;
    const updatedRoster = registerData.roster.map((item) => {
      if (item.employeeId === employeeId) {
        return { ...item, trainerRemarks };
      }
      return item;
    });
    setRegisterData({ ...registerData, roster: updatedRoster });
  };

  // Bulk Actions
  const handleBulkMark = (status: AttendanceStatus) => {
    if (!registerData) return;
    const nowTime = new Date().toTimeString().slice(0, 5);

    const targetIds = selectedLearnerIds.size > 0 ? selectedLearnerIds : null;

    const updatedRoster = registerData.roster.map((item) => {
      if (!targetIds || targetIds.has(item.employeeId)) {
        return {
          ...item,
          status,
          checkInTime: status === "PRESENT" || status === "LATE" ? item.checkInTime || nowTime : item.checkInTime,
        };
      }
      return item;
    });

    setRegisterData({ ...registerData, roster: updatedRoster });
    showToast("info", targetIds ? `Marked ${targetIds.size} selected learners as ${status}` : `Marked all learners as ${status}`);
  };

  // Save Register (Draft or Final)
  const handleSaveRegister = async (isFinalSubmission: boolean) => {
    if (!selectedSessionId || !registerData) return;
    setSubmittingRegister(true);
    try {
      const records = registerData.roster.map((r) => ({
        employeeId: r.employeeId,
        status: r.status,
        checkInTime: r.checkInTime,
        checkOutTime: r.checkOutTime,
        trainerRemarks: r.trainerRemarks,
      }));

      const res = await fetch(`/api/trainer/attendance/sessions/${selectedSessionId}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          records,
          isFinalSubmission,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to save register");
      }

      showToast(
        "success",
        isFinalSubmission
          ? "Attendance register finalized and locked! Learner notifications dispatched."
          : "Draft attendance saved successfully."
      );

      setShowConfirmModal(false);
      await refreshAllData();
      await openAttendanceRegister(selectedSessionId);
    } catch (err: any) {
      showToast("error", err.message || "Failed to save attendance");
    } finally {
      setSubmittingRegister(false);
    }
  };

  // Create Session
  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSessionForm.title.trim() || !newSessionForm.cohortId) {
      showToast("error", "Session title and cohort are required");
      return;
    }

    setCreatingSession(true);
    try {
      const res = await fetch("/api/trainer/attendance/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSessionForm),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create session");
      }

      const created = await res.json();
      showToast("success", `Training session "${created.title}" scheduled and synced with calendar!`);
      setShowCreateModal(false);
      await refreshAllData();
      openAttendanceRegister(created.id);
    } catch (err: any) {
      showToast("error", err.message || "Failed to create session");
    } finally {
      setCreatingSession(false);
    }
  };

  // Review Correction (Approve / Reject)
  const handleReviewCorrection = async (decision: "APPROVED" | "REJECTED") => {
    if (!reviewingCorrection) return;
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/trainer/attendance/corrections/${reviewingCorrection.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewerNotes,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to review correction");
      }

      showToast(
        "success",
        decision === "APPROVED"
          ? `Correction approved! Official attendance record updated for ${reviewingCorrection.learnerName}.`
          : `Correction request rejected.`
      );
      setReviewingCorrection(null);
      setReviewerNotes("");
      await refreshAllData();
    } catch (err: any) {
      showToast("error", err.message || "Failed to review correction");
    } finally {
      setSubmittingReview(false);
    }
  };

  // Status Badge Helper
  const getStatusBadge = (status: AttendanceStatus) => {
    switch (status) {
      case "PRESENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary-container/20 text-primary-container border border-primary-container/30">
            <CheckCircle2 className="w-3 h-3" />
            PRESENT
          </span>
        );
      case "ABSENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-error/20 text-error border border-error/30">
            <UserX className="w-3 h-3" />
            ABSENT
          </span>
        );
      case "LATE":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <Clock className="w-3 h-3" />
            LATE
          </span>
        );
      case "EXCUSED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
            <ShieldCheck className="w-3 h-3" />
            EXCUSED
          </span>
        );
      case "HALF_DAY":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-500/20 text-purple-400 border border-purple-500/30">
            HALF DAY
          </span>
        );
      case "NOT_MARKED":
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/10 text-on-surface-variant">
            NOT MARKED
          </span>
        );
    }
  };

  // Register Status Badge Helper
  const getRegisterStatusBadge = (status: SessionRegisterStatus, isOverdue: boolean) => {
    if (isOverdue && status === "DRAFT") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-error/20 text-error border border-error/30 animate-pulse">
          <AlertTriangle className="w-3 h-3" />
          PENDING SUBMISSION
        </span>
      );
    }

    switch (status) {
      case "FINALIZED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary-container/20 text-primary-container border border-primary-container/30">
            <CheckCircle2 className="w-3 h-3" />
            FINALIZED
          </span>
        );
      case "SUBMITTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-500/20 text-purple-400 border border-purple-500/30">
            SUBMITTED
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-error/10 text-error">
            CANCELLED
          </span>
        );
      case "DRAFT":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Hourglass className="w-3 h-3" />
            DRAFT REGISTER
          </span>
        );
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl border shadow-2xl backdrop-blur-md transition-all ${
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
            <UserCheck className="w-3.5 h-3.5 text-primary-container" />
            <span className="text-xs font-label-caps uppercase text-primary-container tracking-wider font-bold">
              Workforce Attendance Command Center
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-on-surface tracking-tight">
            Attendance Management
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Trainer-controlled attendance registers, multi-session tracking, authorized corrections, and MoSPI
            compliance monitoring.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <a
            href={`/api/trainer/attendance/sessions/${selectedSessionId || sessions[0]?.id || ""}/export`}
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-surface-container-high hover:bg-surface-container-highest text-sm font-semibold text-on-surface transition-all active:scale-95"
          >
            <Download className="w-4 h-4 text-on-surface-variant" />
            <span>Export CSV</span>
          </a>

          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-sm shadow-[0_0_20px_rgba(57,255,20,0.25)] hover:shadow-[0_0_25px_rgba(57,255,20,0.4)] transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Create Session</span>
          </button>
        </div>
      </div>

      {/* Executive 10-Metric KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat
          label="Total Sessions"
          value={String(summary.totalTrainingSessions)}
          hint="All training events"
        />
        <Stat
          label="Conducted"
          value={String(summary.sessionsConducted)}
          hint="Completed or held"
        />
        <Stat
          label="Upcoming"
          value={String(summary.upcomingSessions)}
          hint="Scheduled on calendar"
        />
        <Stat
          label="Enrolled Officers"
          value={String(summary.totalRegisteredLearners)}
          hint="Across active cohorts"
        />
        <Stat
          label="Attendance Rate"
          value={`${summary.averageAttendanceRate}%`}
          hint="Overall credit score"
        />
        <Stat
          label="Present Marks"
          value={String(summary.presentLearners)}
          hint="Full attendance credits"
        />
        <Stat
          label="Absent Marks"
          value={String(summary.absentLearners)}
          hint="Unexcused absence"
        />
        <Stat
          label="Late Arrivals"
          value={String(summary.lateArrivals)}
          hint="Recorded tardiness"
        />
        <Stat
          label="Excused Absences"
          value={String(summary.excusedAbsences)}
          hint="Deputation / Medical"
        />
        <Stat
          label="Pending Registers"
          value={String(summary.attendancePendingSubmission)}
          hint="Awaiting finalization"
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto custom-scrollbar">
        <button
          onClick={() => setActiveTab("sessions")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "sessions"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>Training Sessions</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-white/10">{sessions.length}</span>
        </button>

        <button
          onClick={() => {
            if (selectedSessionId) openAttendanceRegister(selectedSessionId);
            else if (sessions[0]?.id) openAttendanceRegister(sessions[0].id);
            setActiveTab("register");
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "register"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Attendance Register</span>
          {registerData?.session && (
            <span className="px-2 py-0.5 rounded-full text-xs bg-primary-container/20 text-primary-container font-mono">
              {registerData.session.title.slice(0, 15)}...
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("alerts")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "alerts"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span>Compliance Alerts</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-amber-500/20 text-amber-400">
            {alerts.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("corrections")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "corrections"
              ? "bg-primary-container/15 text-primary-container border border-primary-container/30"
              : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-purple-400" />
          <span>Correction Requests</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-purple-500/20 text-purple-400">
            {corrections.filter((c) => c.status === "PENDING_REVIEW").length} pending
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
          <span>Attendance Analytics</span>
        </button>
      </div>

      {/* TAB 1: TRAINING SESSIONS & TIMETABLE */}
      {activeTab === "sessions" && (
        <div className="space-y-6">
          {/* Multi-Factor Filter Bar */}
          <div className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-2xl bg-surface-container/60 border border-white/5">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-3.5" />
              <input
                type="text"
                placeholder="Search session title, venue, cohort..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
              />
            </div>

            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as AttendanceDateFilter)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="THIS_WEEK">This Week</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="LAST_30_DAYS">Last 30 Days</option>
              <option value="CURRENT_QUARTER">Current Quarter</option>
            </select>

            <select
              value={cohortFilter}
              onChange={(e) => setCohortFilter(e.target.value)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Cohorts & Batches</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Training Modes</option>
              <option value="CLASSROOM">Classroom</option>
              <option value="WORKSHOP">Workshop</option>
              <option value="PRACTICAL_LAB">Practical Lab</option>
              <option value="ONLINE">Online</option>
              <option value="HYBRID">Hybrid</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
            >
              <option value="ALL">All Register Statuses</option>
              <option value="DRAFT">Draft Register</option>
              <option value="FINALIZED">Finalized</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {/* Sessions List */}
          {sessions.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-surface-container/40 border border-white/5 space-y-3">
              <Calendar className="w-12 h-12 text-on-surface-variant mx-auto opacity-40" />
              <p className="text-base font-semibold text-on-surface">No training sessions found for these filters.</p>
              <p className="text-xs text-on-surface-variant">Adjust your date range or create a new session.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((sess) => (
                <div
                  key={sess.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    sess.isOverdueForSubmission
                      ? "bg-amber-950/20 border-amber-500/30"
                      : "bg-surface-container/60 border-white/5 hover:border-white/15"
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {getRegisterStatusBadge(sess.registerStatus, sess.isOverdueForSubmission)}
                        <span className="text-xs font-mono text-primary-container px-2 py-0.5 rounded bg-primary-container/10 border border-primary-container/20">
                          {sess.trainingMode}
                        </span>
                        <span className="text-xs text-on-surface-variant px-2 py-0.5 rounded bg-white/5">
                          {sess.cohortName}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-on-surface hover:text-primary-container transition-colors">
                          {sess.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant mt-1">
                          <span className="flex items-center gap-1 font-semibold text-on-surface">
                            <Calendar className="w-3.5 h-3.5 text-primary-container" />
                            {sess.sessionDate} ({sess.startTime} - {sess.endTime})
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-on-surface-variant" />
                            {sess.venue}
                          </span>
                          <span>•</span>
                          <span>Course: {sess.courseTitle}</span>
                        </div>
                      </div>
                    </div>

                    {/* Middle: Attendance Metrics */}
                    <div className="flex items-center gap-6 lg:border-l lg:border-white/10 lg:pl-6">
                      <div className="text-center min-w-[80px]">
                        <span className="text-[10px] font-label-caps text-on-surface-variant block uppercase">
                          Attendance Rate
                        </span>
                        <span className="text-lg font-bold font-mono text-primary-container">
                          {sess.attendanceRate}%
                        </span>
                        <span className="text-[10px] text-on-surface-variant block">
                          {sess.presentCount} present / {sess.absentCount} absent
                        </span>
                      </div>

                      <div className="text-center min-w-[80px]">
                        <span className="text-[10px] font-label-caps text-on-surface-variant block uppercase">
                          Roster Marked
                        </span>
                        <span className="text-sm font-bold font-mono text-on-surface">
                          {sess.markedRatio}
                        </span>
                        <span className="text-[10px] text-on-surface-variant block">officers</span>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 lg:border-l lg:border-white/10 lg:pl-6">
                      <button
                        onClick={() => openAttendanceRegister(sess.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-black font-bold text-xs shadow-[0_0_15px_rgba(57,255,20,0.2)] hover:shadow-[0_0_20px_rgba(57,255,20,0.35)] transition-all active:scale-95"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Open Register</span>
                      </button>

                      <a
                        href={`/api/trainer/attendance/sessions/${sess.id}/export`}
                        download
                        className="p-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-white/10 text-on-surface-variant hover:text-on-surface transition-all"
                        title="Download CSV Register"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ATTENDANCE REGISTER WORKSPACE */}
      {activeTab === "register" && (
        <div className="space-y-6">
          {loadingRegister ? (
            <div className="py-20 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-primary-container animate-spin mx-auto" />
              <p className="text-xs text-on-surface-variant">Loading session roster and register...</p>
            </div>
          ) : registerData ? (
            <div className="space-y-6">
              {/* Register Banner */}
              <div className="p-6 rounded-2xl bg-surface-container/80 border border-white/10 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {getRegisterStatusBadge(registerData.session.registerStatus, false)}
                      <span className="text-xs font-mono text-primary-container px-2 py-0.5 rounded bg-primary-container/10">
                        {registerData.session.cohortName}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-on-surface">{registerData.session.title}</h2>
                    <p className="text-xs text-on-surface-variant flex items-center gap-3">
                      <span>Date: {registerData.session.sessionDate}</span>
                      <span>•</span>
                      <span>Time: {registerData.session.startTime} - {registerData.session.endTime}</span>
                      <span>•</span>
                      <span>Venue: {registerData.session.venue}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSaveRegister(false)}
                      disabled={submittingRegister}
                      className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-white/10 text-xs font-semibold text-on-surface transition-all"
                    >
                      Save Draft
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowConfirmModal(true)}
                      disabled={submittingRegister}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-xs shadow-[0_0_20px_rgba(57,255,20,0.25)] hover:shadow-[0_0_25px_rgba(57,255,20,0.4)] transition-all active:scale-95"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Submit & Finalize Register</span>
                    </button>
                  </div>
                </div>

                {/* Bulk Marking Toolbar */}
                <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-on-surface-variant font-medium">Bulk Action:</span>
                    <button
                      type="button"
                      onClick={() => handleBulkMark("PRESENT")}
                      className="px-2.5 py-1 rounded-lg bg-primary-container/20 text-primary-container border border-primary-container/30 font-semibold hover:bg-primary-container/30 transition-all"
                    >
                      Mark All Present
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkMark("ABSENT")}
                      className="px-2.5 py-1 rounded-lg bg-error/20 text-error border border-error/30 font-semibold hover:bg-error/30 transition-all"
                    >
                      Mark All Absent
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkMark("EXCUSED")}
                      className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30 font-semibold hover:bg-blue-500/30 transition-all"
                    >
                      Mark Excused
                    </button>
                  </div>

                  <div className="flex items-center gap-4 text-on-surface-variant">
                    <span>Enrolled: {registerData.summary.totalEnrolled}</span>
                    <span>•</span>
                    <span className="text-primary-container font-bold">Present: {registerData.summary.presentCount}</span>
                    <span>•</span>
                    <span className="text-error font-bold">Absent: {registerData.summary.absentCount}</span>
                  </div>
                </div>
              </div>

              {/* Roster Table */}
              <div className="rounded-2xl bg-surface-container/60 border border-white/5 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-on-surface">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/5 font-label-caps text-on-surface-variant">
                        <th className="py-3 px-4 w-10">#</th>
                        <th className="py-3 px-4">Statistical Officer</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Attendance Status</th>
                        <th className="py-3 px-4">Check-In</th>
                        <th className="py-3 px-4">Trainer Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {registerData.roster.map((item, idx) => (
                        <tr key={item.employeeId} className="hover:bg-white/5 transition-colors">
                          <td className="py-3 px-4 text-on-surface-variant font-mono">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-on-surface block">{item.learnerName}</span>
                            <span className="text-[11px] text-on-surface-variant">{item.learnerDesignation}</span>
                          </td>
                          <td className="py-3 px-4 text-on-surface-variant">{item.departmentName}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              {(["PRESENT", "ABSENT", "LATE", "EXCUSED", "HALF_DAY"] as AttendanceStatus[]).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleRosterStatusChange(item.employeeId, st)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                    item.status === st
                                      ? st === "PRESENT"
                                        ? "bg-primary-container text-black font-extrabold shadow-[0_0_10px_rgba(57,255,20,0.4)]"
                                        : st === "ABSENT"
                                        ? "bg-error text-white font-extrabold"
                                        : st === "LATE"
                                        ? "bg-amber-500 text-black font-extrabold"
                                        : st === "EXCUSED"
                                        ? "bg-blue-500 text-white font-extrabold"
                                        : "bg-purple-500 text-white font-extrabold"
                                      : "bg-white/5 text-on-surface-variant hover:bg-white/10"
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="09:30"
                              value={item.checkInTime || ""}
                              onChange={(e) => {
                                const updated = registerData.roster.map((r) =>
                                  r.employeeId === item.employeeId ? { ...r, checkInTime: e.target.value } : r
                                );
                                setRegisterData({ ...registerData, roster: updated });
                              }}
                              className="w-20 bg-surface-container border border-white/10 rounded-lg px-2 py-1 text-xs font-mono text-on-surface"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="Remarks..."
                              value={item.trainerRemarks || ""}
                              onChange={(e) => handleRosterRemarksChange(item.employeeId, e.target.value)}
                              className="w-full bg-surface-container border border-white/10 rounded-lg px-2 py-1 text-xs text-on-surface"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center rounded-2xl bg-surface-container/40 border border-white/5 space-y-3">
              <UserCheck className="w-12 h-12 text-on-surface-variant mx-auto opacity-40" />
              <p className="text-base font-semibold text-on-surface">Select a training session to open its register.</p>
              <button
                onClick={() => setActiveTab("sessions")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-black font-bold text-xs"
              >
                <span>Browse Sessions</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: COMPLIANCE & RISK ALERTS */}
      {activeTab === "alerts" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-gradient-to-r from-amber-500/10 via-surface-container to-error/10 border border-amber-500/20">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-on-surface">
                  Automated Attendance Compliance & Habitual Absence Monitor
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Monitors officers across all training cohorts against MoSPI guidelines. Flags learners falling
                  below compliance thresholds (&lt;60% Critical, 60-74% Needs Attention) or with consecutive absences.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {alerts.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-surface-container/40 border border-white/5 space-y-2">
                <CheckCircle2 className="w-12 h-12 text-primary-container mx-auto" />
                <p className="text-base font-semibold text-on-surface">Full Attendance Compliance</p>
                <p className="text-xs text-on-surface-variant">No officers currently fall below attendance standards.</p>
              </div>
            ) : (
              alerts.map((alert) => (
                <div
                  key={`${alert.cohortId}-${alert.employeeId}`}
                  className="p-5 rounded-2xl bg-surface-container/60 border border-white/5 hover:border-white/15 transition-all space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            alert.riskCategory === "CRITICAL"
                              ? "bg-error/20 text-error border border-error/30 animate-pulse"
                              : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {alert.riskCategory}
                        </span>
                        <span className="text-xs text-on-surface-variant font-mono">
                          {alert.cohortName} • {alert.departmentName}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-on-surface">
                        {alert.learnerName} ({alert.learnerDesignation})
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        Action Recommended: <span className="text-on-surface font-semibold">{alert.suggestedAction}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-center">
                        <span className="text-[10px] uppercase font-label-caps text-on-surface-variant block">
                          Attendance Rate
                        </span>
                        <span
                          className={`text-xl font-bold font-mono ${
                            alert.riskCategory === "CRITICAL" ? "text-error" : "text-amber-400"
                          }`}
                        >
                          {alert.attendanceRate}%
                        </span>
                        <span className="text-[10px] text-on-surface-variant block">
                          {alert.attendedSessions}/{alert.totalEligibleSessions} sessions attended
                        </span>
                      </div>

                      <Link
                        href={`/trainer/interventions`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-black font-bold text-xs shadow-[0_0_15px_rgba(57,255,20,0.2)] hover:shadow-[0_0_20px_rgba(57,255,20,0.35)] transition-all active:scale-95"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Create Intervention</span>
                      </Link>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CORRECTION REQUESTS */}
      {activeTab === "corrections" && (
        <div className="space-y-6">
          <div className="space-y-3">
            {corrections.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-surface-container/40 border border-white/5 space-y-2">
                <CheckCircle2 className="w-12 h-12 text-primary-container mx-auto" />
                <p className="text-base font-semibold text-on-surface">No Attendance Correction Requests</p>
                <p className="text-xs text-on-surface-variant">All attendance registers are aligned with faculty records.</p>
              </div>
            ) : (
              corrections.map((corr) => (
                <div
                  key={corr.id}
                  className={`p-5 rounded-2xl border transition-all space-y-4 ${
                    corr.status === "PENDING_REVIEW"
                      ? "bg-purple-950/20 border-purple-500/30"
                      : "bg-surface-container/60 border-white/5"
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            corr.status === "PENDING_REVIEW"
                              ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                              : corr.status === "APPROVED"
                              ? "bg-primary-container/20 text-primary-container"
                              : "bg-error/20 text-error"
                          }`}
                        >
                          {corr.status.replace(/_/g, " ")}
                        </span>
                        <span className="text-xs font-mono text-on-surface-variant">
                          Requested by {corr.requestedByName} ({corr.requestedByRole})
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-on-surface">
                        {corr.learnerName} — {corr.sessionTitle}
                      </h3>

                      <p className="text-xs text-on-surface-variant">
                        <span className="font-semibold text-on-surface">Reason:</span> {corr.reason}
                      </p>
                      {corr.supportingRemarks && (
                        <p className="text-xs text-on-surface-variant">
                          <span className="font-semibold text-on-surface">Supporting Details:</span>{" "}
                          {corr.supportingRemarks}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-center font-mono">
                        <span className="text-[10px] uppercase font-label-caps text-on-surface-variant block">
                          Status Transition
                        </span>
                        <div className="flex items-center gap-1.5 text-sm font-bold">
                          <span className="text-error">{corr.existingStatus}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant" />
                          <span className="text-primary-container">{corr.requestedStatus}</span>
                        </div>
                      </div>

                      {corr.status === "PENDING_REVIEW" && (
                        <button
                          onClick={() => setReviewingCorrection(corr)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-500 text-white font-bold text-xs shadow-[0_0_15px_rgba(168,85,247,0.3)] hover:bg-purple-600 transition-all active:scale-95"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Review & Decide</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: ANALYTICS & REPORTS */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-surface-container/60 border border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary-container" />
                Participation Breakdown
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Present Marks:</span>
                  <span className="font-mono font-bold text-primary-container">{summary.presentLearners}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Late Arrivals:</span>
                  <span className="font-mono font-bold text-amber-400">{summary.lateArrivals}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Excused Absences:</span>
                  <span className="font-mono font-bold text-blue-400">{summary.excusedAbsences}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Unexcused Absences:</span>
                  <span className="font-mono font-bold text-error">{summary.absentLearners}</span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-surface-container/60 border border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-400" />
                Training Mode Delivery
              </h3>
              <div className="space-y-2 text-xs">
                {Object.entries(summary.modeBreakdown || {}).map(([mode, count]) => (
                  <div key={mode} className="flex items-center justify-between">
                    <span className="text-on-surface-variant">{mode}</span>
                    <span className="font-mono font-bold text-on-surface">{count} sessions</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-surface-container/60 border border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                Cohort-Wise Compliance
              </h3>
              <div className="space-y-2 text-xs">
                {summary.cohortBreakdown?.map((c) => (
                  <div key={c.cohortId} className="flex items-center justify-between">
                    <span className="text-on-surface-variant truncate max-w-[160px]">{c.cohortName}</span>
                    <span className="font-mono font-bold text-primary-container">{c.attendanceRate}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FINALIZATION CONFIRMATION MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl bg-surface-container border border-primary-container/30 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-primary-container font-bold text-base">
                <ShieldCheck className="w-5 h-5" />
                <span>Confirm Final Register Submission</span>
              </div>
              <button onClick={() => setShowConfirmModal(false)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-on-surface-variant leading-relaxed">
              Submitting and finalizing this register will permanently record the attendance for this session, lock it
              against silent edits, update cohort member compliance percentages, and dispatch notifications to all
              enrolled officers. Future changes will require an authorized correction workflow.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-white/10 bg-surface-container text-xs font-semibold text-on-surface hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveRegister(true)}
                disabled={submittingRegister}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-xs shadow-[0_0_15px_rgba(57,255,20,0.3)] disabled:opacity-50"
              >
                {submittingRegister ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Confirm & Finalize</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE SESSION MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar rounded-3xl bg-surface-container border border-white/10 p-6 md:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <span className="text-[10px] font-mono text-primary-container uppercase tracking-wider font-bold">
                  Training Calendar Integration
                </span>
                <h2 className="text-xl font-display font-bold text-on-surface">Schedule Training Session</h2>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSession} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-on-surface">Session Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Session 3: Survey Data Anonymization & Confidentiality"
                    value={newSessionForm.title}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, title: e.target.value })}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Target Cohort & Batch *</label>
                  <select
                    value={newSessionForm.cohortId}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, cohortId: e.target.value })}
                    required
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  >
                    {cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Related Course</label>
                  <select
                    value={newSessionForm.courseId}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, courseId: e.target.value })}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Session Date *</label>
                  <input
                    type="date"
                    required
                    value={newSessionForm.sessionDate}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, sessionDate: e.target.value })}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">Start Time *</label>
                    <input
                      type="time"
                      required
                      value={newSessionForm.startTime}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, startTime: e.target.value })}
                      className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-on-surface">End Time *</label>
                    <input
                      type="time"
                      required
                      value={newSessionForm.endTime}
                      onChange={(e) => setNewSessionForm({ ...newSessionForm, endTime: e.target.value })}
                      className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Training Mode *</label>
                  <select
                    value={newSessionForm.trainingMode}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, trainingMode: e.target.value as TrainingMode })}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  >
                    <option value="CLASSROOM">Classroom</option>
                    <option value="WORKSHOP">Workshop</option>
                    <option value="PRACTICAL_LAB">Practical Laboratory</option>
                    <option value="ONLINE">Online Virtual</option>
                    <option value="HYBRID">Hybrid</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-on-surface">Venue / Link *</label>
                  <input
                    type="text"
                    required
                    value={newSessionForm.venue}
                    onChange={(e) => setNewSessionForm({ ...newSessionForm, venue: e.target.value })}
                    className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary-container/50"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-white/10 bg-surface-container text-xs font-semibold text-on-surface hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingSession}
                  className="inline-flex items-center gap-2 px-6 py-2 rounded-xl bg-gradient-to-r from-primary-container to-emerald-400 text-black font-bold text-xs shadow-[0_0_20px_rgba(57,255,20,0.25)] disabled:opacity-50"
                >
                  {creatingSession ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Scheduling...</span>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Schedule & Sync Calendar</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW CORRECTION MODAL */}
      {reviewingCorrection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-lg rounded-3xl bg-surface-container border border-purple-500/30 p-6 md:p-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="space-y-0.5">
                <span className="text-[10px] font-mono text-purple-400 uppercase tracking-wider font-bold">
                  Authorized Correction Review
                </span>
                <h3 className="text-lg font-bold text-on-surface">Review Attendance Request</h3>
              </div>
              <button onClick={() => setReviewingCorrection(null)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-surface-container-highest/40 border border-white/5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant">Officer:</span>
                <span className="font-bold text-on-surface">{reviewingCorrection.learnerName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant">Session:</span>
                <span className="font-semibold text-primary-container">{reviewingCorrection.sessionTitle}</span>
              </div>
              <div className="flex items-center justify-between font-mono">
                <span className="text-on-surface-variant">Status Requested:</span>
                <span className="font-bold text-purple-400">
                  {reviewingCorrection.existingStatus} → {reviewingCorrection.requestedStatus}
                </span>
              </div>
              <div className="pt-2 border-t border-white/5">
                <span className="font-semibold text-on-surface">Officer Reason:</span>
                <p className="text-on-surface-variant mt-0.5">{reviewingCorrection.reason}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface">Faculty Notes / Appraisal</label>
              <textarea
                rows={2}
                placeholder="Optional decision remarks..."
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                className="w-full bg-surface-container-highest/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-purple-400"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => handleReviewCorrection("REJECTED")}
                disabled={submittingReview}
                className="px-4 py-2 rounded-xl border border-error/30 text-error hover:bg-error/10 text-xs font-semibold"
              >
                Reject Request
              </button>
              <button
                type="button"
                onClick={() => handleReviewCorrection("APPROVED")}
                disabled={submittingReview}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-[0_0_15px_rgba(168,85,247,0.3)] disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve & Update Record</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
