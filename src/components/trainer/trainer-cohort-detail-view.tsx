"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice, Stat } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Users,
  Layers,
  BookOpen,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Plus,
  Search,
  Clock,
  MapPin,
  Award,
  Sparkles,
  BarChart3,
  Activity,
  UserCheck,
  FileText,
  Trash2,
  X,
  Send,
  ShieldCheck,
  Filter,
  Check,
  TrendingUp,
  AlertCircle,
  Eye,
} from "lucide-react";
import type { Course, Assessment, Employee } from "@/types/domain";

interface TrainerCohortDetailViewProps {
  initialData: any;
  allCourses: Course[];
  allAssessments: Assessment[];
  allEmployees: Employee[];
  trainerName?: string;
}

export function TrainerCohortDetailView({
  initialData,
  allCourses,
  allAssessments,
  allEmployees,
  trainerName = "Faculty Trainer",
}: TrainerCohortDetailViewProps) {
  const { t, tEntity } = useTranslation();

  // Tab State
  const [activeTab, setActiveTab] = useState<
    "overview" | "learners" | "courses" | "assessments" | "attendance" | "analytics" | "activity"
  >("overview");

  const [data, setData] = useState<any>(initialData);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Search & Filter state for Learners tab
  const [learnerSearch, setLearnerSearch] = useState("");
  const [learnerRiskFilter, setLearnerRiskFilter] = useState("ALL");

  // Modals
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [assignCourseModalOpen, setAssignCourseModalOpen] = useState(false);
  const [assignAssessmentModalOpen, setAssignAssessmentModalOpen] = useState(false);
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);

  // Enroll modal selection
  const [selectedEmployeesToEnroll, setSelectedEmployeesToEnroll] = useState<string[]>([]);
  const [enrolling, setEnrolling] = useState(false);

  // Assign Course modal state
  const [courseForm, setCourseForm] = useState({
    courseId: allCourses[0]?.id || "",
    isMandatory: true,
    deadline: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
  });
  const [assigningCourse, setAssigningCourse] = useState(false);

  // Assign Assessment modal state
  const [assessmentForm, setAssessmentForm] = useState({
    assessmentId: allAssessments[0]?.id || "",
    windowStart: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    windowEnd: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
    attemptLimit: 2,
  });
  const [assigningAssessment, setAssigningAssessment] = useState(false);

  // Attendance Form state
  const [attendanceForm, setAttendanceForm] = useState<{
    sessionTitle: string;
    sessionDate: string;
    records: Record<string, "PRESENT" | "ABSENT" | "LATE" | "EXCUSED">;
  }>({
    sessionTitle: "Session: Statistical Methods Hands-on Review",
    sessionDate: new Date().toISOString().split("T")[0],
    records: {},
  });
  const [savingAttendance, setSavingAttendance] = useState(false);

  const cohort = data.cohort;
  const kpis = data.kpis;
  const enrolledLearners = data.learners || [];
  const assignedCourses = data.courses || [];
  const assignedAssessments = data.assessments || [];
  const domainBreakdown = data.domainBreakdown || [];
  const attendanceSessions = data.attendanceSessions || [];
  const activityLogs = data.activityLogs || [];

  // Available employees not yet enrolled
  const enrolledEmpIds = new Set(enrolledLearners.map((l: any) => l.employeeId));
  const availableEmployeesToEnroll = allEmployees.filter((e) => !enrolledEmpIds.has(e.id));

  // Refresh cohort detail
  async function reloadCohort() {
    try {
      const res = await fetch(`/api/trainer/cohorts/${cohort.id}`);
      if (res.ok) {
        setData(await res.json());
      }
    } catch (err) {
      console.warn("Failed to reload cohort:", err);
    }
  }

  // Handle Status Change
  async function handleStatusChange(newStatus: string) {
    try {
      const res = await fetch(`/api/trainer/cohorts/${cohort.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setToastMessage(`Cohort status changed to ${newStatus}.`);
        await reloadCohort();
      }
    } catch {
      setToastMessage("Failed to update status.");
    } finally {
      setTimeout(() => setToastMessage(null), 3500);
    }
  }

  // Handle Enroll Learners Submit
  async function handleEnrollLearners(e: React.FormEvent) {
    e.preventDefault();
    if (selectedEmployeesToEnroll.length === 0) return;

    setEnrolling(true);
    try {
      const res = await fetch(`/api/trainer/cohorts/${cohort.id}/enroll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeIds: selectedEmployeesToEnroll }),
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || "Failed to enroll learners");

      setToastMessage(`Enrolled ${resJson.enrolledCount} learners into ${cohort.name}!`);
      setEnrollModalOpen(false);
      setSelectedEmployeesToEnroll([]);
      await reloadCohort();
    } catch (err: any) {
      setToastMessage(err.message || "Enrollment failed.");
    } finally {
      setEnrolling(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  // Handle Remove Learner
  async function handleRemoveLearner(empId: string, name: string) {
    if (!confirm(`Are you sure you want to remove ${name} from this cohort? Their personal account and course progress will remain intact.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/trainer/cohorts/${cohort.id}/enroll?employeeId=${empId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setToastMessage(`Removed ${name} from cohort.`);
        await reloadCohort();
      }
    } catch {
      setToastMessage("Failed to remove learner.");
    } finally {
      setTimeout(() => setToastMessage(null), 3500);
    }
  }

  // Handle Assign Course Submit
  async function handleAssignCourse(e: React.FormEvent) {
    e.preventDefault();
    setAssigningCourse(true);
    try {
      const res = await fetch(`/api/trainer/cohorts/${cohort.id}/courses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseIds: [courseForm.courseId],
          isMandatory: courseForm.isMandatory,
          deadline: courseForm.deadline,
        }),
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || "Failed to assign course");

      setToastMessage(`Course assigned to all cohort learners! (${resJson.result.newEnrollmentsCount} new enrollments created)`);
      setAssignCourseModalOpen(false);
      await reloadCohort();
    } catch (err: any) {
      setToastMessage(err.message || "Failed to assign course.");
    } finally {
      setAssigningCourse(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  // Handle Assign Assessment Submit
  async function handleAssignAssessment(e: React.FormEvent) {
    e.preventDefault();
    setAssigningAssessment(true);
    try {
      const res = await fetch(`/api/trainer/cohorts/${cohort.id}/assessments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(assessmentForm),
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || "Failed to assign assessment");

      setToastMessage("Assessment window scheduled & assigned to cohort!");
      setAssignAssessmentModalOpen(false);
      await reloadCohort();
    } catch (err: any) {
      setToastMessage(err.message || "Failed to assign assessment.");
    } finally {
      setAssigningAssessment(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  // Handle Open Attendance Modal
  function handleOpenAttendanceModal() {
    const initialRecords: Record<string, "PRESENT" | "ABSENT" | "LATE" | "EXCUSED"> = {};
    for (const l of enrolledLearners) {
      initialRecords[l.employeeId] = "PRESENT";
    }
    setAttendanceForm({
      sessionTitle: `Session ${attendanceSessions.length + 1}: Practical Application & Verification`,
      sessionDate: new Date().toISOString().split("T")[0],
      records: initialRecords,
    });
    setAttendanceModalOpen(true);
  }

  // Handle Save Attendance Submit
  async function handleSaveAttendance(e: React.FormEvent) {
    e.preventDefault();
    setSavingAttendance(true);
    try {
      const attendanceList = Object.entries(attendanceForm.records).map(([empId, status]) => ({
        employeeId: empId,
        status,
      }));

      const res = await fetch(`/api/trainer/cohorts/${cohort.id}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionTitle: attendanceForm.sessionTitle,
          sessionDate: attendanceForm.sessionDate,
          attendance: attendanceList,
        }),
      });

      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || "Failed to record attendance");

      setToastMessage(`Attendance recorded for ${attendanceForm.sessionTitle} (${resJson.presentCount}/${attendanceList.length} present)!`);
      setAttendanceModalOpen(false);
      await reloadCohort();
    } catch (err: any) {
      setToastMessage(err.message || "Failed to save attendance.");
    } finally {
      setSavingAttendance(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  // Filtered learners
  const filteredLearners = enrolledLearners.filter((l: any) => {
    const matchesSearch =
      !learnerSearch ||
      l.name.toLowerCase().includes(learnerSearch.toLowerCase()) ||
      l.department.toLowerCase().includes(learnerSearch.toLowerCase());
    const matchesRisk = learnerRiskFilter === "ALL" || l.riskLevel === learnerRiskFilter;
    return matchesSearch && matchesRisk;
  });

  return (
    <div className="space-y-8 animate-fade-up max-w-6xl mx-auto pb-16 relative">
      <Notice />

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-surface-container-high border border-primary/40 text-on-surface px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
          <p className="text-sm font-medium">{toastMessage}</p>
        </div>
      )}

      {/* Breadcrumb & Navigation */}
      <div className="flex items-center gap-2 text-xs font-mono text-on-surface-variant">
        <Link href="/trainer/cohorts" className="hover:text-primary transition-colors flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          Cohorts & Batches
        </Link>
        <span>/</span>
        <span className="text-on-surface font-semibold truncate max-w-xs">{cohort.name}</span>
      </div>

      {/* ====================================================================== */}
      {/* COHORT HERO HEADER                                                     */}
      {/* ====================================================================== */}
      <header className="glass-panel p-6 md:p-8 rounded-3xl border border-outline-variant/30 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-4 border-b border-outline-variant/20">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md font-mono text-xs font-bold bg-primary-container/20 text-primary-container border border-primary-container/30">
                {cohort.code}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-label-caps uppercase font-bold bg-surface-container-high text-on-surface-variant border border-outline-variant/30">
                {cohort.category || "Statistical Methodology"}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-label-caps uppercase font-bold bg-surface-container-high text-on-surface-variant border border-outline-variant/30">
                {cohort.level} LEVEL
              </span>
            </div>

            <h1 className="font-display text-3xl md:text-4xl font-bold text-on-surface tracking-tight">
              {cohort.name}
            </h1>
            <p className="text-on-surface-variant text-sm max-w-2xl leading-relaxed">
              {cohort.description || "Structured statistical workforce training cohort."}
            </p>
          </div>

          {/* Status Changer & Quick Actions */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-label-caps text-on-surface-variant uppercase">Status:</span>
              <select
                value={cohort.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="rounded-xl border border-outline-variant/40 bg-surface-container-high px-3 py-1.5 text-xs font-bold text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="ENROLLMENT_OPEN">ENROLLMENT OPEN</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="ARCHIVED">ARCHIVED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4 Mini Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
          <div className="space-y-1">
            <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Capacity Utilization</p>
            <p className="text-xl font-bold font-mono text-on-surface">
              {kpis.totalLearners} <span className="text-xs text-on-surface-variant font-normal">/ {cohort.capacity} seats</span>
            </p>
            <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.round((kpis.totalLearners / cohort.capacity) * 100))}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Average Readiness</p>
            <p className="text-xl font-bold font-mono text-emerald-400">{kpis.avgReadiness}%</p>
            <span className="text-[10px] text-on-surface-variant font-mono">Target: 80%</span>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Course Completion</p>
            <p className="text-xl font-bold font-mono text-on-surface">{kpis.avgCompletion}%</p>
            <span className="text-[10px] text-on-surface-variant font-mono">Curriculum Throughput</span>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Attendance Rate</p>
            <p className="text-xl font-bold font-mono text-primary">{kpis.avgAttendance}%</p>
            <span className="text-[10px] text-on-surface-variant font-mono">Threshold: {cohort.attendanceThreshold}%</span>
          </div>
        </div>
      </header>

      {/* ====================================================================== */}
      {/* 7 NAVIGATION TABS                                                      */}
      {/* ====================================================================== */}
      <div className="flex items-center gap-1 border-b border-outline-variant/20 overflow-x-auto pb-1 text-xs font-label-caps uppercase tracking-wider">
        {[
          { id: "overview", label: "Overview", icon: Layers },
          { id: "learners", label: `Learners (${kpis.totalLearners})`, icon: Users },
          { id: "courses", label: `Courses (${assignedCourses.length})`, icon: BookOpen },
          { id: "assessments", label: `Assessments (${assignedAssessments.length})`, icon: Award },
          { id: "attendance", label: `Attendance (${attendanceSessions.length})`, icon: Calendar },
          { id: "analytics", label: "Performance Analytics", icon: BarChart3 },
          { id: "activity", label: `Activity (${activityLogs.length})`, icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap ${
                isActive
                  ? "bg-primary text-black font-bold shadow-md"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ====================================================================== */}
      {/* TAB 1: OVERVIEW                                                        */}
      {/* ====================================================================== */}
      {activeTab === "overview" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Cohort Specifications */}
            <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-4">
              <h3 className="font-display text-base font-bold text-on-surface flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                Training Specifications
              </h3>
              <div className="divide-y divide-outline-variant/15 text-xs">
                <div className="py-2.5 flex justify-between">
                  <span className="text-on-surface-variant">Training Programme:</span>
                  <span className="font-semibold text-on-surface">{cohort.trainingProgramme || "Official Cadre Training"}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-on-surface-variant">Target Department:</span>
                  <span className="font-semibold text-on-surface">{cohort.departmentName}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-on-surface-variant">Target Role / Promotion Cadre:</span>
                  <span className="font-semibold text-primary">{cohort.targetRoleName}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-on-surface-variant">Training Mode & Venue:</span>
                  <span className="font-semibold text-on-surface">{cohort.mode} · {cohort.venue}</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-on-surface-variant">Start & End Dates:</span>
                  <span className="font-semibold text-on-surface">
                    {new Date(cohort.startDate).toLocaleDateString()} to {new Date(cohort.endDate).toLocaleDateString()} ({cohort.durationWeeks} weeks)
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-on-surface-variant">Primary Faculty Trainer:</span>
                  <span className="font-semibold text-on-surface">{trainerName}</span>
                </div>
              </div>
            </div>

            {/* Standards & Certification Requirements */}
            <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-4">
              <h3 className="font-display text-base font-bold text-on-surface flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Certification & Eligibility Rules
              </h3>
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-on-surface">Minimum Attendance Threshold</p>
                    <p className="text-[11px] text-on-surface-variant">Must attend scheduled lectures & labs</p>
                  </div>
                  <span className="text-base font-bold font-mono text-primary">{cohort.attendanceThreshold}%</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-on-surface">Benchmark Examination Pass Score</p>
                    <p className="text-[11px] text-on-surface-variant">Enforced in Standard Secure Mode</p>
                  </div>
                  <span className="text-base font-bold font-mono text-emerald-400">{cohort.minPassScore}%</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-on-surface">Critical Gaps Identified</p>
                    <p className="text-[11px] text-on-surface-variant">Officers requiring remedial focus</p>
                  </div>
                  <span className="text-base font-bold font-mono text-rose-400">{kpis.criticalGapsCount}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions Strip */}
          <div className="p-6 rounded-3xl glass-panel border border-outline-variant/30 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="font-display text-sm font-bold text-on-surface">Quick Operational Actions</h4>
              <p className="text-xs text-on-surface-variant">Perform batch actions directly on this cohort.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEnrollModalOpen(true)}
                className="glow-button inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow"
              >
                <Plus className="w-3.5 h-3.5" />
                Enroll Learners
              </button>
              <button
                type="button"
                onClick={() => setAssignCourseModalOpen(true)}
                className="glow-button-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Assign Course
              </button>
              <button
                type="button"
                onClick={() => setAssignAssessmentModalOpen(true)}
                className="glow-button-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold"
              >
                <Award className="w-3.5 h-3.5" />
                Schedule Exam
              </button>
              <button
                type="button"
                onClick={handleOpenAttendanceModal}
                className="glow-button-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold"
              >
                <Calendar className="w-3.5 h-3.5" />
                Mark Attendance
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* TAB 2: LEARNERS                                                        */}
      {/* ====================================================================== */}
      {activeTab === "learners" && (
        <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface">
                Enrolled Statistical Cadre ({enrolledLearners.length})
              </h3>
              <p className="text-xs text-on-surface-variant">
                Live competency readiness, risk classifications, and training progress.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={learnerSearch}
                  onChange={(e) => setLearnerSearch(e.target.value)}
                  placeholder="Filter officer name..."
                  className="rounded-xl border border-outline-variant/40 bg-surface-container-high/60 pl-9 pr-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary w-48"
                />
              </div>

              <select
                value={learnerRiskFilter}
                onChange={(e) => setLearnerRiskFilter(e.target.value)}
                className="rounded-xl border border-outline-variant/40 bg-surface-container-high px-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="ALL">All Risk Levels</option>
                <option value="CRITICAL">Critical Risk</option>
                <option value="HIGH">High Risk</option>
                <option value="MEDIUM">Medium Risk</option>
                <option value="LOW">Low Risk</option>
              </select>

              <button
                type="button"
                onClick={() => setEnrollModalOpen(true)}
                className="glow-button inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow"
              >
                <Plus className="w-3.5 h-3.5" />
                Enroll Learners
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[750px]">
              <thead className="bg-surface-container-high/70 border-b border-outline-variant/30 text-on-surface font-label-caps uppercase">
                <tr>
                  <th className="py-3 px-4">Officer Name & Department</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Readiness</th>
                  <th className="py-3 px-4">Risk Tier</th>
                  <th className="py-3 px-4">Attendance</th>
                  <th className="py-3 px-4">Primary Gap</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 text-on-surface-variant">
                {filteredLearners.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-xs text-on-surface-variant">
                      No enrolled learners found matching current filter.
                    </td>
                  </tr>
                ) : (
                  filteredLearners.map((l: any) => (
                    <tr key={l.id} className="hover:bg-white/5 transition-colors align-middle">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-surface-container-high border border-outline-variant/30 flex items-center justify-center font-bold text-xs text-on-surface">
                            {l.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-on-surface text-sm">{l.name}</p>
                            <p className="text-[11px] text-on-surface-variant">{l.department}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-on-surface">
                        {l.designation}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-bold">
                        <span className={l.readiness >= 75 ? "text-emerald-400" : "text-amber-400"}>
                          {l.readiness}%
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-label-caps text-[10px] font-bold border ${
                            l.riskLevel === "CRITICAL"
                              ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                              : l.riskLevel === "HIGH"
                              ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                          }`}
                        >
                          {l.riskLevel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        {l.attendancePercent}%
                      </td>

                      <td className="py-3.5 px-4">
                        {l.primaryGap && l.primaryGap !== "None" ? (
                          <span className="text-[11px] text-rose-400 font-medium">
                            {l.primaryGap} (-{l.gapValue} pts)
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-400">✓ On Track</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveLearner(l.employeeId, l.name)}
                          className="text-on-surface-variant hover:text-rose-400 p-1.5 rounded-lg transition-colors"
                          title="Remove from cohort"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* TAB 3: COURSES                                                         */}
      {/* ====================================================================== */}
      {activeTab === "courses" && (
        <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface">
                Assigned Training Curricula ({assignedCourses.length})
              </h3>
              <p className="text-xs text-on-surface-variant">
                Mandatory & optional courses assigned to this cohort.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAssignCourseModalOpen(true)}
              className="glow-button inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              Assign New Course
            </button>
          </div>

          <div className="divide-y divide-outline-variant/15">
            {assignedCourses.length === 0 ? (
              <div className="text-center py-8 text-xs text-on-surface-variant">
                No courses assigned to this cohort yet. Click "Assign New Course" to begin.
              </div>
            ) : (
              assignedCourses.map((c: any) => (
                <div key={c.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/5 px-3 -mx-3 rounded-xl transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-on-surface">{c.title}</span>
                      <span
                        className={`text-[10px] font-label-caps uppercase font-bold px-2 py-0.5 rounded border ${
                          c.isMandatory
                            ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                            : "bg-surface-container-high border-outline-variant/30 text-on-surface-variant"
                        }`}
                      >
                        {c.isMandatory ? "Mandatory" : "Optional"}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Provider: {c.provider} · Duration: {c.durationHours} hours · Mode: {c.deliveryMode}
                    </p>
                    {c.deadline && (
                      <p className="text-[11px] font-mono text-primary">
                        Completion Deadline: {new Date(c.deadline).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs font-mono font-bold text-on-surface">
                        {c.completedCount} / {c.enrolledCount} Completed
                      </p>
                      <div className="w-28 h-1.5 rounded-full bg-surface-container-highest overflow-hidden mt-1">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${c.completionRate}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* TAB 4: ASSESSMENTS                                                     */}
      {/* ====================================================================== */}
      {activeTab === "assessments" && (
        <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface">
                Cohort Benchmark Assessments ({assignedAssessments.length})
              </h3>
              <p className="text-xs text-on-surface-variant">
                Scheduled evaluation windows enforced under Standard Secure Mode.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAssignAssessmentModalOpen(true)}
              className="glow-button inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              Schedule Assessment
            </button>
          </div>

          <div className="divide-y divide-outline-variant/15">
            {assignedAssessments.length === 0 ? (
              <div className="text-center py-8 text-xs text-on-surface-variant">
                No assessments scheduled for this cohort yet. Click "Schedule Assessment" to assign verification.
              </div>
            ) : (
              assignedAssessments.map((a: any) => (
                <div key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/5 px-3 -mx-3 rounded-xl transition-colors">
                  <div className="space-y-1">
                    <p className="font-bold text-sm text-on-surface">{a.title}</p>
                    <p className="text-xs text-on-surface-variant font-mono">
                      Window: {a.windowStart ? new Date(a.windowStart).toLocaleDateString() : "Open"} to{" "}
                      {a.windowEnd ? new Date(a.windowEnd).toLocaleDateString() : "Ongoing"} · Limit: {a.attemptLimit} attempts
                    </p>
                    <p className="text-[11px] text-emerald-400 font-mono">
                      Pass Threshold: {a.passScore}%
                    </p>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-xs font-mono font-bold text-emerald-400">Pass Rate: {a.passRate}%</p>
                      <p className="text-[11px] text-on-surface-variant font-mono">Average Score: {a.avgScore}%</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* TAB 5: ATTENDANCE                                                      */}
      {/* ====================================================================== */}
      {activeTab === "attendance" && (
        <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface">
                Session Attendance Records ({attendanceSessions.length} Sessions)
              </h3>
              <p className="text-xs text-on-surface-variant">
                Attendance rate requirement for graduation: {cohort.attendanceThreshold}%.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenAttendanceModal}
              className="glow-button inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow"
            >
              <Calendar className="w-3.5 h-3.5" />
              Mark Attendance for Session
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {attendanceSessions.length === 0 ? (
              <div className="col-span-full text-center py-8 text-xs text-on-surface-variant">
                No attendance sessions recorded yet. Click "Mark Attendance for Session" to record today's session.
              </div>
            ) : (
              attendanceSessions.map((sess: any, i: number) => (
                <div key={i} className="p-4 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-on-surface">{sess.sessionTitle}</span>
                    <span className="text-[10px] font-mono text-on-surface-variant">
                      {new Date(sess.date).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono pt-1 border-t border-outline-variant/10">
                    <span className="text-emerald-400">Present: {sess.present}</span>
                    <span className="text-amber-400">Late: {sess.late}</span>
                    <span className="text-rose-400">Absent: {sess.absent}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* TAB 6: PERFORMANCE ANALYTICS (Competency Gains)                       */}
      {/* ====================================================================== */}
      {activeTab === "analytics" && (
        <div className="space-y-6 animate-fade-in">
          {/* 4 Official Domains Health */}
          <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface">
                Batch-Wise Competency Analytics (4 Official Domains)
              </h3>
              <p className="text-xs text-on-surface-variant">
                Progression from baseline entry score to latest competency proficiency.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {domainBreakdown.map((dom: any) => (
                <div key={dom.key} className="p-4 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-on-surface">{dom.name}</span>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      +{dom.gain} pts gain
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-on-surface-variant font-mono">
                      Baseline: {dom.baselineProficiency}% → Current: <strong className="text-on-surface">{dom.currentProficiency}%</strong>
                    </span>
                    <span className="text-on-surface-variant font-mono">Target: {dom.benchmark}%</span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        dom.currentProficiency < dom.benchmark ? "bg-amber-400" : "bg-emerald-500"
                      }`}
                      style={{ width: `${dom.readinessPercent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-on-surface-variant pt-1 border-t border-outline-variant/10">
                    <span>{dom.meetingTargetCount} meeting target</span>
                    <span className={dom.belowTargetCount > 0 ? "text-rose-400 font-semibold" : ""}>
                      {dom.belowTargetCount} below target
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* TAB 7: ACTIVITY HISTORY                                                */}
      {/* ====================================================================== */}
      {activeTab === "activity" && (
        <div className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-5 animate-fade-in">
          <div>
            <h3 className="font-display text-lg font-bold text-on-surface">
              Cohort Audit Trail & Activity History
            </h3>
            <p className="text-xs text-on-surface-variant">
              Immutable operational log of cohort creation, enrollments, course assignments and status updates.
            </p>
          </div>

          <div className="divide-y divide-outline-variant/15">
            {activityLogs.length === 0 ? (
              <div className="text-center py-8 text-xs text-on-surface-variant">
                No activity logs recorded for this cohort.
              </div>
            ) : (
              activityLogs.map((log: any) => (
                <div key={log.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">{log.action}</span>
                      <span className="text-on-surface text-xs font-semibold">by {log.actorName}</span>
                    </div>
                    <p className="text-xs text-on-surface-variant">{log.details}</p>
                  </div>
                  <span className="text-[10px] font-mono text-on-surface-variant shrink-0">
                    {new Date(log.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL: ENROLL LEARNERS                                                 */}
      {/* ====================================================================== */}
      {enrollModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div>
                <h3 className="font-display text-lg font-bold text-on-surface">Enroll Learners</h3>
                <p className="text-xs text-on-surface-variant">
                  Select registered statistical officers from database (Available seats: {kpis.availableCapacity})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnrollModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEnrollLearners} className="space-y-4">
              <div className="max-h-60 overflow-y-auto rounded-xl border border-outline-variant/20 divide-y divide-outline-variant/10 text-xs">
                {availableEmployeesToEnroll.length === 0 ? (
                  <div className="p-4 text-center text-xs text-on-surface-variant">
                    All statistical officers are already enrolled in this cohort!
                  </div>
                ) : (
                  availableEmployeesToEnroll.map((emp) => {
                    const isSelected = selectedEmployeesToEnroll.includes(emp.id);
                    return (
                      <label
                        key={emp.id}
                        className="p-3 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedEmployeesToEnroll([...selectedEmployeesToEnroll, emp.id]);
                              } else {
                                setSelectedEmployeesToEnroll(selectedEmployeesToEnroll.filter((id) => id !== emp.id));
                              }
                            }}
                            className="rounded border-outline-variant text-primary focus:ring-primary"
                          />
                          <div>
                            <p className="font-semibold text-on-surface">{emp.name}</p>
                            <p className="text-[11px] text-on-surface-variant">{emp.designation}</p>
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-outline-variant/20">
                <span className="text-xs text-on-surface-variant font-mono">
                  {selectedEmployeesToEnroll.length} officers selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEnrollModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={enrolling || selectedEmployeesToEnroll.length === 0}
                    className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg disabled:opacity-50"
                  >
                    {enrolling ? "Enrolling..." : `Enroll ${selectedEmployeesToEnroll.length} Officers`}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL: ASSIGN COURSE TO COHORT                                         */}
      {/* ====================================================================== */}
      {assignCourseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-lg font-bold text-on-surface">Assign Course to Cohort</h3>
              <button
                type="button"
                onClick={() => setAssignCourseModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignCourse} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-label-caps text-on-surface-variant uppercase block">Select Course *</label>
                <select
                  value={courseForm.courseId}
                  onChange={(e) => setCourseForm({ ...courseForm, courseId: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                >
                  {allCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.provider.toUpperCase()}] {c.title} ({c.durationHours}h)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-label-caps text-on-surface-variant uppercase block">Completion Deadline *</label>
                <input
                  type="date"
                  required
                  value={courseForm.deadline}
                  onChange={(e) => setCourseForm({ ...courseForm, deadline: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="mandatory"
                  checked={courseForm.isMandatory}
                  onChange={(e) => setCourseForm({ ...courseForm, isMandatory: e.target.checked })}
                  className="rounded border-outline-variant text-primary focus:ring-primary"
                />
                <label htmlFor="mandatory" className="text-on-surface cursor-pointer font-medium">
                  Mandatory Curriculum (Required for Certification)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setAssignCourseModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningCourse}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {assigningCourse ? "Assigning..." : "Confirm & Assign Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL: ASSIGN ASSESSMENT TO COHORT                                     */}
      {/* ====================================================================== */}
      {assignAssessmentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-lg font-bold text-on-surface">Schedule Benchmark Assessment</h3>
              <button
                type="button"
                onClick={() => setAssignAssessmentModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignAssessment} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-label-caps text-on-surface-variant uppercase block">Select Assessment *</label>
                <select
                  value={assessmentForm.assessmentId}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, assessmentId: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                >
                  {allAssessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.questionCount} questions)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-on-surface-variant uppercase block">Window Start Date *</label>
                  <input
                    type="date"
                    required
                    value={assessmentForm.windowStart}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, windowStart: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-on-surface-variant uppercase block">Window End Date *</label>
                  <input
                    type="date"
                    required
                    value={assessmentForm.windowEnd}
                    onChange={(e) => setAssessmentForm({ ...assessmentForm, windowEnd: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-label-caps text-on-surface-variant uppercase block">Maximum Attempt Limit</label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={assessmentForm.attemptLimit}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, attemptLimit: Number(e.target.value) })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setAssignAssessmentModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningAssessment}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {assigningAssessment ? "Scheduling..." : "Schedule Assessment Window"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL: MARK ATTENDANCE                                                 */}
      {/* ====================================================================== */}
      {attendanceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-lg font-bold text-on-surface">Mark Session Attendance</h3>
              <button
                type="button"
                onClick={() => setAttendanceModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAttendance} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-label-caps text-on-surface-variant uppercase block">Session Title *</label>
                <input
                  required
                  value={attendanceForm.sessionTitle}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, sessionTitle: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-label-caps text-on-surface-variant uppercase block">Session Date *</label>
                <input
                  type="date"
                  required
                  value={attendanceForm.sessionDate}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, sessionDate: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-label-caps text-on-surface-variant uppercase block">
                  Enrolled Officers Attendance Status ({enrolledLearners.length})
                </label>
                <div className="max-h-52 overflow-y-auto rounded-xl border border-outline-variant/20 divide-y divide-outline-variant/10">
                  {enrolledLearners.map((l: any) => {
                    const currentStatus = attendanceForm.records[l.employeeId] || "PRESENT";
                    return (
                      <div key={l.id} className="p-2.5 flex items-center justify-between bg-surface-container-high/30">
                        <span className="font-semibold text-on-surface">{l.name}</span>
                        <div className="flex items-center gap-1.5">
                          {(["PRESENT", "LATE", "ABSENT"] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                setAttendanceForm({
                                  ...attendanceForm,
                                  records: { ...attendanceForm.records, [l.employeeId]: st },
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                                currentStatus === st
                                  ? st === "PRESENT"
                                    ? "bg-emerald-500 text-black"
                                    : st === "LATE"
                                    ? "bg-amber-400 text-black"
                                    : "bg-rose-500 text-white"
                                  : "bg-surface-container-highest text-on-surface-variant"
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setAttendanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAttendance}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {savingAttendance ? "Saving..." : "Save Attendance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
