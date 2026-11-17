"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Filter,
  Search,
  ShieldCheck,
  Send,
  Check,
  X,
  Info,
  AlertCircle,
  CalendarCheck,
  UserCheck,
  MapPin,
  Laptop,
  Building,
  RefreshCw,
  Award,
  ChevronRight,
} from "lucide-react";
import type {
  AttendanceStatus,
  TrainingMode,
  AttendanceCorrectionRequest,
  AttendancePolicy,
} from "@/types/domain";

interface SessionHistoryItem {
  sessionId: string;
  sessionTitle: string;
  sessionDate: string;
  cohortName: string;
  courseTitle: string;
  trainingMode: TrainingMode;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  trainerRemarks?: string;
  isFinalized: boolean;
}

interface CourseBreakdownItem {
  courseId: string;
  courseTitle: string;
  totalSessions: number;
  attendedSessions: number;
  rate: number;
}

interface LearnerAttendanceSummary {
  overallRate: number;
  totalScheduledSessions: number;
  sessionsAttended: number;
  absentCount: number;
  lateArrivals: number;
  excusedAbsences: number;
  halfDayCount: number;
  upcomingSessions: SessionHistoryItem[];
  history: SessionHistoryItem[];
  courseBreakdown: CourseBreakdownItem[];
  corrections: AttendanceCorrectionRequest[];
}

interface LearnerAttendanceViewProps {
  employeeId: string;
  employeeName: string;
  initialSummary: LearnerAttendanceSummary;
  policy: AttendancePolicy;
}

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  PRESENT: {
    label: "Present",
    bg: "bg-emerald-500/10",
    text: "text-emerald-400",
    border: "border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  LATE: {
    label: "Late Arrival",
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    border: "border-amber-500/30",
    dot: "bg-amber-400",
  },
  HALF_DAY: {
    label: "Half Day",
    bg: "bg-indigo-500/10",
    text: "text-indigo-400",
    border: "border-indigo-500/30",
    dot: "bg-indigo-400",
  },
  EXCUSED: {
    label: "Excused Leave",
    bg: "bg-sky-500/10",
    text: "text-sky-400",
    border: "border-sky-500/30",
    dot: "bg-sky-400",
  },
  ABSENT: {
    label: "Absent",
    bg: "bg-rose-500/10",
    text: "text-rose-400",
    border: "border-rose-500/30",
    dot: "bg-rose-400",
  },
  NOT_MARKED: {
    label: "Unmarked",
    bg: "bg-slate-500/10",
    text: "text-slate-400",
    border: "border-slate-500/30",
    dot: "bg-slate-400",
  },
};

const MODE_ICONS: Record<TrainingMode, typeof Laptop> = {
  IN_PERSON: Building,
  VIRTUAL: Laptop,
  HYBRID: Building,
  FIELD_PRACTICUM: MapPin,
  OFFLINE: Building,
  ONLINE: Laptop,
  CLASSROOM: Building,
  WORKSHOP: Building,
  PRACTICAL_LAB: Building,
};

const CORRECTION_REASONS = [
  "Official MoSPI Field Survey / Duty",
  "Medical Leave (Certificate on file)",
  "Virtual Session Connectivity / Power Glitch",
  "Authorized Official Tour / Travel",
  "Administrative Election / Census Assignment",
  "Other Documented Exemption",
];

export function LearnerAttendanceView({
  employeeId,
  employeeName,
  initialSummary,
  policy,
}: LearnerAttendanceViewProps) {
  const [summary, setSummary] = useState<LearnerAttendanceSummary>(initialSummary);
  const [activeTab, setActiveTab] = useState<"history" | "upcoming" | "courses" | "corrections">("history");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Correction Modal state
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);
  const [selectedSessionForCorrection, setSelectedSessionForCorrection] = useState<SessionHistoryItem | null>(null);
  const [requestedStatus, setRequestedStatus] = useState<AttendanceStatus>("PRESENT");
  const [selectedReason, setSelectedReason] = useState(CORRECTION_REASONS[0]);
  const [supportingRemarks, setSupportingRemarks] = useState("");
  const [isSubmittingCorrection, setIsSubmittingCorrection] = useState(false);
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);
  const [actionErrorNotice, setActionErrorNotice] = useState<string | null>(null);

  // Filtered session history
  const filteredHistory = useMemo(() => {
    return summary.history.filter((s) => {
      const matchesStatus = statusFilter === "ALL" || s.status === statusFilter;
      const matchesSearch =
        searchQuery.trim() === "" ||
        s.sessionTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.cohortName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.courseTitle.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [summary.history, statusFilter, searchQuery]);

  // Handle open correction modal
  const handleOpenCorrection = (sessionItem?: SessionHistoryItem) => {
    if (sessionItem) {
      setSelectedSessionForCorrection(sessionItem);
    } else if (summary.history.length > 0) {
      setSelectedSessionForCorrection(summary.history[0]);
    }
    setRequestedStatus("PRESENT");
    setSelectedReason(CORRECTION_REASONS[0]);
    setSupportingRemarks("");
    setActionErrorNotice(null);
    setIsCorrectionModalOpen(true);
  };

  // Submit correction request
  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionForCorrection) return;

    setIsSubmittingCorrection(true);
    setActionErrorNotice(null);

    try {
      const res = await fetch("/api/learner/attendance/corrections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: selectedSessionForCorrection.sessionId,
          requestedStatus,
          reason: selectedReason,
          supportingRemarks,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to submit correction request");
      }

      const createdCorrection: AttendanceCorrectionRequest = await res.json();

      // Update state locally
      setSummary((prev) => ({
        ...prev,
        corrections: [createdCorrection, ...prev.corrections],
      }));

      setIsCorrectionModalOpen(false);
      setActionSuccessNotice(
        `Attendance correction request for "${selectedSessionForCorrection.sessionTitle}" submitted successfully to trainer for review.`
      );
      setTimeout(() => setActionSuccessNotice(null), 6000);
    } catch (err: any) {
      setActionErrorNotice(err.message || "Failed to submit correction request");
    } finally {
      setIsSubmittingCorrection(false);
    }
  };

  // Determine compliance tier
  const complianceStatus = useMemo(() => {
    const rate = summary.overallRate;
    const minThreshold = policy.goodThreshold || policy.minimumThresholdPercent || 75;
    const warningThreshold = policy.needsAttentionThreshold || policy.warningThresholdPercent || 60;

    if (rate >= 85) {
      return {
        label: "MoSPI Commendation Tier",
        desc: "Exceeds required attendance benchmark with distinction. Eligible for all certifications.",
        badge: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        barColor: "bg-emerald-500",
        textColor: "text-emerald-400",
      };
    } else if (rate >= minThreshold) {
      return {
        label: "Standard Compliance",
        desc: "Meets minimum MoSPI 75% attendance criteria for cohort completion.",
        badge: "bg-sky-500/20 text-sky-400 border-sky-500/30",
        barColor: "bg-sky-500",
        textColor: "text-sky-400",
      };
    } else if (rate >= warningThreshold) {
      return {
        label: "Attendance Warning",
        desc: `Below official ${minThreshold}% threshold. Regular attendance required to avoid remediation.`,
        badge: "bg-amber-500/20 text-amber-400 border-amber-500/30",
        barColor: "bg-amber-500",
        textColor: "text-amber-400",
      };
    } else {
      return {
        label: "Critical Non-Compliance",
        desc: `Severely below ${minThreshold}% threshold. Subject to mandatory training remediation.`,
        badge: "bg-rose-500/20 text-rose-400 border-rose-500/30",
        barColor: "bg-rose-500",
        textColor: "text-rose-400",
      };
    }
  }, [summary.overallRate, policy]);

  return (
    <div className="space-y-8 animate-fade-up max-w-6xl mx-auto pb-16">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary-container/30 bg-primary-container/10 text-xs font-bold font-mono text-primary-container">
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>OFFICIAL ATTENDANCE & PARTICIPATION REGISTER</span>
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-on-surface tracking-tight">
            Learner Attendance Portal
          </h1>
          <p className="text-on-surface-variant text-sm max-w-2xl">
            Monitor your official session presence, verify attendance records across enrolled cohorts, review timetable schedules, and request verified attendance corrections.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => handleOpenCorrection()}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container font-semibold text-sm hover:brightness-110 active:scale-95 transition-all shadow-md flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>Request Correction</span>
          </button>
        </div>
      </header>

      {/* Success Banner */}
      {actionSuccessNotice && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3 animate-fade-in text-emerald-400 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{actionSuccessNotice}</div>
          <button
            onClick={() => setActionSuccessNotice(null)}
            className="p-1 hover:bg-emerald-500/20 rounded-lg text-emerald-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MoSPI Compliance Status Banner */}
      <div className="glass-panel p-6 rounded-2xl relative overflow-hidden border-l-4 border-l-primary-container">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${complianceStatus.badge}`}>
                {complianceStatus.label}
              </span>
              <span className="text-xs text-on-surface-variant">
                Policy: {policy.name} (Min: {policy.goodThreshold || policy.minimumThresholdPercent || 75}%)
              </span>
            </div>
            <p className="text-sm text-on-surface-variant">{complianceStatus.desc}</p>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-xs uppercase tracking-wider text-on-surface-variant font-mono font-bold">
                Overall Rate
              </div>
              <div className={`font-display text-4xl font-bold ${complianceStatus.textColor}`}>
                {summary.overallRate}%
              </div>
            </div>

            <div className="w-36 sm:w-48 space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono text-on-surface-variant">
                <span>0%</span>
                <span className="text-amber-400 font-bold">Min 75%</span>
                <span>100%</span>
              </div>
              <div className="h-2.5 w-full bg-surface-container-high rounded-full overflow-hidden border border-outline-variant/30">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${complianceStatus.barColor}`}
                  style={{ width: `${Math.min(100, Math.max(0, summary.overallRate))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="glass-panel p-4 rounded-xl border border-outline-variant/30 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Attended</span>
          </div>
          <div className="font-display text-2xl font-bold text-on-surface">
            {summary.sessionsAttended}
          </div>
          <div className="text-[11px] text-on-surface-variant">Present & on time</div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-outline-variant/30 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Late</span>
          </div>
          <div className="font-display text-2xl font-bold text-amber-400">
            {summary.lateArrivals}
          </div>
          <div className="text-[11px] text-on-surface-variant">Recorded arrivals</div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-outline-variant/30 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-indigo-400" />
            <span>Half-Day</span>
          </div>
          <div className="font-display text-2xl font-bold text-indigo-400">
            {summary.halfDayCount}
          </div>
          <div className="text-[11px] text-on-surface-variant">50% attendance credit</div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-outline-variant/30 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
            <span>Excused</span>
          </div>
          <div className="font-display text-2xl font-bold text-sky-400">
            {summary.excusedAbsences}
          </div>
          <div className="text-[11px] text-on-surface-variant">Official duties / leaves</div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-outline-variant/30 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5 text-rose-400" />
            <span>Absent</span>
          </div>
          <div className="font-display text-2xl font-bold text-rose-400">
            {summary.absentCount}
          </div>
          <div className="text-[11px] text-on-surface-variant">Unexcused missed</div>
        </div>

        <div className="glass-panel p-4 rounded-xl border border-outline-variant/30 space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-primary-container" />
            <span>Upcoming</span>
          </div>
          <div className="font-display text-2xl font-bold text-primary-container">
            {summary.upcomingSessions.length}
          </div>
          <div className="text-[11px] text-on-surface-variant">Future scheduled</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-outline-variant/20 flex items-center gap-2 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab("history")}
          className={`px-4 py-2.5 font-semibold text-sm rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "history"
              ? "border-primary-container text-primary-container bg-primary-container/10"
              : "border-transparent text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Attendance History</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-surface-container-high font-mono">
            {summary.history.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("upcoming")}
          className={`px-4 py-2.5 font-semibold text-sm rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "upcoming"
              ? "border-primary-container text-primary-container bg-primary-container/10"
              : "border-transparent text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Upcoming Sessions</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-surface-container-high font-mono">
            {summary.upcomingSessions.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("courses")}
          className={`px-4 py-2.5 font-semibold text-sm rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "courses"
              ? "border-primary-container text-primary-container bg-primary-container/10"
              : "border-transparent text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Course Breakdown</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-surface-container-high font-mono">
            {summary.courseBreakdown.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("corrections")}
          className={`px-4 py-2.5 font-semibold text-sm rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "corrections"
              ? "border-primary-container text-primary-container bg-primary-container/10"
              : "border-transparent text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Send className="w-4 h-4" />
          <span>Correction Requests</span>
          {summary.corrections.length > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-mono">
              {summary.corrections.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: Attendance History */}
      {activeTab === "history" && (
        <div className="space-y-4">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
              <input
                type="text"
                placeholder="Search session or course..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-sm text-on-surface focus:outline-none focus:border-primary-container"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs text-on-surface-variant font-mono">Status:</span>
              {["ALL", "PRESENT", "LATE", "HALF_DAY", "EXCUSED", "ABSENT"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? "bg-primary-container text-on-primary-container"
                      : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {st === "ALL" ? "All" : st.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          {filteredHistory.length > 0 ? (
            <div className="glass-panel rounded-2xl overflow-hidden border border-outline-variant/30">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-container-high/60 text-xs font-mono uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                    <tr>
                      <th className="py-3 px-4">Session Date & Title</th>
                      <th className="py-3 px-4">Cohort & Course</th>
                      <th className="py-3 px-4">Mode</th>
                      <th className="py-3 px-4">Official Status</th>
                      <th className="py-3 px-4">Check-in / Out</th>
                      <th className="py-3 px-4">Trainer Remarks</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {filteredHistory.map((item) => {
                      const st = STATUS_CONFIG[item.status] || STATUS_CONFIG.NOT_MARKED;
                      const ModeIcon = MODE_ICONS[item.trainingMode] || Building;

                      return (
                        <tr key={item.sessionId} className="hover:bg-surface-container-high/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-on-surface">{item.sessionTitle}</div>
                            <div className="text-xs font-mono text-on-surface-variant">
                              {item.sessionDate}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-on-surface">{item.cohortName}</div>
                            <div className="text-xs text-on-surface-variant line-clamp-1">{item.courseTitle}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs bg-surface-container text-on-surface-variant border border-outline-variant/30">
                              <ModeIcon className="w-3 h-3" />
                              <span className="capitalize">{item.trainingMode.toLowerCase().replace("_", " ")}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${st.bg} ${st.text} ${st.border}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                              <span>{st.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-on-surface-variant">
                            {item.checkInTime ? (
                              <div>
                                <span>In: {item.checkInTime.slice(11, 16)}</span>
                                {item.checkOutTime && <span> | Out: {item.checkOutTime.slice(11, 16)}</span>}
                              </div>
                            ) : (
                              <span>—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-on-surface-variant max-w-xs">
                            {item.trainerRemarks ? (
                              <span className="italic">{item.trainerRemarks}</span>
                            ) : (
                              <span className="text-on-surface-variant/50">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => handleOpenCorrection(item)}
                              className="px-2.5 py-1 rounded-lg text-xs font-medium text-primary-container bg-primary-container/10 border border-primary-container/20 hover:bg-primary-container/20 transition-all"
                            >
                              Correction
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="glass-panel p-12 text-center rounded-2xl border border-outline-variant/30 space-y-3">
              <CalendarCheck className="w-10 h-10 text-on-surface-variant/50 mx-auto" />
              <div className="font-semibold text-on-surface">No Attendance Records Found</div>
              <p className="text-xs text-on-surface-variant max-w-md mx-auto">
                No session attendance records match your current status or search filter.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Upcoming Sessions */}
      {activeTab === "upcoming" && (
        <div className="space-y-4">
          {summary.upcomingSessions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {summary.upcomingSessions.map((session) => {
                const ModeIcon = MODE_ICONS[session.trainingMode] || Building;
                return (
                  <div
                    key={session.sessionId}
                    className="glass-panel p-5 rounded-2xl border border-outline-variant/30 space-y-3 hover:border-primary-container/40 transition-all"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-mono font-bold text-primary-container px-2 py-0.5 rounded bg-primary-container/10 border border-primary-container/20">
                          {session.sessionDate}
                        </span>
                        <h3 className="font-display text-lg font-bold text-on-surface mt-1.5">
                          {session.sessionTitle}
                        </h3>
                        <p className="text-xs text-on-surface-variant">{session.cohortName}</p>
                      </div>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-surface-container text-on-surface-variant border border-outline-variant/30 font-medium">
                        <ModeIcon className="w-3.5 h-3.5" />
                        <span className="capitalize">{session.trainingMode.toLowerCase().replace("_", " ")}</span>
                      </span>
                    </div>

                    <div className="text-xs text-on-surface-variant/80 border-t border-outline-variant/20 pt-2.5 flex items-center justify-between">
                      <span>Curriculum: {session.courseTitle}</span>
                      <span className="text-emerald-400 font-mono text-[11px] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Scheduled & Synced
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-panel p-12 text-center rounded-2xl border border-outline-variant/30 space-y-3">
              <Calendar className="w-10 h-10 text-on-surface-variant/50 mx-auto" />
              <div className="font-semibold text-on-surface">No Upcoming Sessions</div>
              <p className="text-xs text-on-surface-variant max-w-md mx-auto">
                You do not have any upcoming training sessions scheduled in your enrolled cohorts.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Course-wise Performance */}
      {activeTab === "courses" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.courseBreakdown.map((course) => {
              const meetsMin = course.rate >= (policy.goodThreshold || policy.minimumThresholdPercent || 75);
              return (
                <div
                  key={course.courseId}
                  className="glass-panel p-5 rounded-2xl border border-outline-variant/30 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-on-surface text-base">
                        {course.courseTitle}
                      </h3>
                      <span className="text-xs text-on-surface-variant font-mono">
                        ID: {course.courseId}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                        meetsMin
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                      }`}
                    >
                      {course.rate}% Rate
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-on-surface-variant">
                      <span>
                        Attended: <strong className="text-on-surface">{course.attendedSessions}</strong> / {course.totalSessions} sessions
                      </span>
                      <span>Target: {policy.goodThreshold || policy.minimumThresholdPercent || 75}%</span>
                    </div>
                    <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden border border-outline-variant/30">
                      <div
                        className={`h-full rounded-full transition-all ${
                          meetsMin ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, course.rate))}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: Correction Requests */}
      {activeTab === "corrections" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-on-surface">
              Submitted Attendance Correction Requests
            </h2>
            <button
              onClick={() => handleOpenCorrection()}
              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container font-semibold text-xs hover:brightness-110 flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>New Request</span>
            </button>
          </div>

          {summary.corrections.length > 0 ? (
            <div className="glass-panel rounded-2xl overflow-hidden border border-outline-variant/30">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-container-high/60 text-xs font-mono uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/30">
                    <tr>
                      <th className="py-3 px-4">Session Date & Title</th>
                      <th className="py-3 px-4">Current → Requested</th>
                      <th className="py-3 px-4">Reason & Justification</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Reviewer Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {summary.corrections.map((corr) => {
                      const isPending = corr.status === "PENDING_REVIEW";
                      const isApproved = corr.status === "APPROVED";
                      const isRejected = corr.status === "REJECTED";

                      return (
                        <tr key={corr.id} className="hover:bg-surface-container-high/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-on-surface">{corr.sessionTitle}</div>
                            <div className="text-xs font-mono text-on-surface-variant">
                              {corr.sessionDate}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs">
                            <span className="text-rose-400">{corr.existingStatus}</span>
                            <span className="text-on-surface-variant mx-1.5">→</span>
                            <span className="text-emerald-400 font-bold">{corr.requestedStatus}</span>
                          </td>
                          <td className="py-3.5 px-4 text-xs max-w-sm">
                            <div className="font-semibold text-on-surface">{corr.reason}</div>
                            {corr.supportingRemarks && (
                              <div className="text-on-surface-variant text-[11px] mt-0.5 line-clamp-2">
                                &quot;{corr.supportingRemarks}&quot;
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                isApproved
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                  : isRejected
                                  ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                                  : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                              }`}
                            >
                              {isApproved && <CheckCircle2 className="w-3.5 h-3.5" />}
                              {isRejected && <XCircle className="w-3.5 h-3.5" />}
                              {isPending && <Clock className="w-3.5 h-3.5" />}
                              <span>{corr.status.replace("_", " ")}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-on-surface-variant">
                            {corr.reviewerNotes ? (
                              <div>
                                <span className="font-medium text-on-surface">{corr.reviewerNotes}</span>
                                {corr.reviewedByName && (
                                  <div className="text-[11px] text-on-surface-variant/70">
                                    By: {corr.reviewedByName}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-on-surface-variant/50">Awaiting trainer review</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="glass-panel p-12 text-center rounded-2xl border border-outline-variant/30 space-y-3">
              <Send className="w-10 h-10 text-on-surface-variant/50 mx-auto" />
              <div className="font-semibold text-on-surface">No Correction Requests</div>
              <p className="text-xs text-on-surface-variant max-w-md mx-auto">
                You have not submitted any attendance correction requests. If an attendance record was recorded incorrectly, you can request a correction here.
              </p>
            </div>
          )}
        </div>
      )}

      {/* REQUEST CORRECTION MODAL */}
      {isCorrectionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel bg-surface-container p-6 rounded-2xl max-w-lg w-full border border-outline-variant/30 shadow-2xl space-y-5 animate-scale-in">
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-primary-container" />
                <h3 className="font-display font-bold text-lg text-on-surface">
                  Request Attendance Correction
                </h3>
              </div>
              <button
                onClick={() => setIsCorrectionModalOpen(false)}
                className="p-1 hover:bg-surface-container-high rounded-lg text-on-surface-variant hover:text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionErrorNotice && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionErrorNotice}</span>
              </div>
            )}

            <form onSubmit={handleSubmitCorrection} className="space-y-4">
              {/* Session Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-bold text-on-surface-variant uppercase">
                  Select Training Session
                </label>
                <select
                  value={selectedSessionForCorrection?.sessionId || ""}
                  onChange={(e) => {
                    const match = summary.history.find((s) => s.sessionId === e.target.value);
                    if (match) setSelectedSessionForCorrection(match);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                  required
                >
                  {summary.history.map((s) => (
                    <option key={s.sessionId} value={s.sessionId}>
                      {s.sessionDate} — {s.sessionTitle} (Current: {s.status})
                    </option>
                  ))}
                </select>
              </div>

              {/* Current Status Display */}
              {selectedSessionForCorrection && (
                <div className="p-3 rounded-xl bg-surface-container-high/60 border border-outline-variant/20 flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">Current Recorded Status:</span>
                  <span className="font-bold text-rose-400">
                    {selectedSessionForCorrection.status}
                  </span>
                </div>
              )}

              {/* Requested Status */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-bold text-on-surface-variant uppercase">
                  Requested Official Status
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["PRESENT", "LATE", "EXCUSED", "HALF_DAY"] as AttendanceStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setRequestedStatus(st)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-center ${
                        requestedStatus === st
                          ? "bg-primary-container text-on-primary-container border-primary-container"
                          : "bg-surface-container-high text-on-surface-variant border-outline-variant/30 hover:border-outline-variant"
                      }`}
                    >
                      {st.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reason Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-bold text-on-surface-variant uppercase">
                  Official Justification Category
                </label>
                <select
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-sm text-on-surface focus:outline-none focus:border-primary-container"
                  required
                >
                  {CORRECTION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {/* Supporting Remarks */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-bold text-on-surface-variant uppercase">
                  Detailed Justification / Official Remarks
                </label>
                <textarea
                  rows={3}
                  value={supportingRemarks}
                  onChange={(e) => setSupportingRemarks(e.target.value)}
                  placeholder="Provide reference numbers, duty order details, or explanation for trainer verification..."
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-sm text-on-surface focus:outline-none focus:border-primary-container resize-none"
                  required
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setIsCorrectionModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCorrection}
                  className="px-4 py-2 rounded-xl bg-primary-container text-on-primary-container font-semibold text-xs hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  {isSubmittingCorrection ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Request</span>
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
