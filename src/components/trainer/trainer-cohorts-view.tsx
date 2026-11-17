"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice, Stat } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Users,
  Layers,
  Plus,
  Search,
  BookOpen,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  ArrowRight,
  Upload,
  Download,
  Filter,
  X,
  Clock,
  MapPin,
  Award,
  ChevronRight,
  TrendingUp,
  FileText,
  ShieldCheck,
  BarChart2,
  GitCompare,
} from "lucide-react";
import type { Cohort, Department, Course, Assessment, Employee } from "@/types/domain";

interface TrainerCohortsViewProps {
  initialKpis: {
    totalCohorts: number;
    activeCohorts: number;
    totalEnrolledLearners: number;
    upcomingCohorts: number;
    completedCohorts: number;
    avgCohortReadiness: number;
  };
  initialCohorts: Cohort[];
  departments: Department[];
  courses: Course[];
  assessments: Assessment[];
  employees: Employee[];
  trainerName?: string;
}

export function TrainerCohortsView({
  initialKpis,
  initialCohorts,
  departments,
  courses,
  assessments,
  employees,
  trainerName = "Faculty Trainer",
}: TrainerCohortsViewProps) {
  const { t, tEntity } = useTranslation();

  // State
  const [cohorts, setCohorts] = useState<Cohort[]>(initialCohorts);
  const [kpis, setKpis] = useState(initialKpis);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedCohortForImport, setSelectedCohortForImport] = useState<Cohort | null>(null);

  // Create Cohort Form State
  const [createForm, setCreateForm] = useState({
    name: "",
    code: "",
    description: "",
    trainingProgramme: "NSS Cadre Induction & Up-skilling",
    category: "Statistical Methodology",
    departmentId: departments[0]?.id || "",
    targetRoleId: "role-so",
    level: "INTERMEDIATE" as const,
    mode: "HYBRID" as const,
    venue: "NSSTA Campus, Greater Noida / Online",
    capacity: 30,
    startDate: "",
    endDate: "",
    enrollmentDeadline: "",
    durationWeeks: 8,
    attendanceThreshold: 75,
    minPassScore: 70,
    status: "ENROLLMENT_OPEN" as const,
    mandatoryCourseIds: [] as string[],
  });
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Import State
  const [importFileText, setImportFileText] = useState("");
  const [importPreview, setImportPreview] = useState<any>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Refresh data
  async function refreshCohorts() {
    try {
      const res = await fetch(`/api/trainer/cohorts?status=${statusFilter}&departmentId=${departmentFilter}&search=${encodeURIComponent(searchTerm)}`);
      if (res.ok) {
        const data = await res.json();
        setCohorts(data.cohorts);
        setKpis(data.kpis);
      }
    } catch (err) {
      console.warn("Failed to refresh cohorts:", err);
    }
  }

  // Filter cohorts
  const filteredCohorts = cohorts.filter((c) => {
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && c.status === "ACTIVE") ||
      (statusFilter === "UPCOMING" && (c.status === "SCHEDULED" || c.status === "ENROLLMENT_OPEN")) ||
      (statusFilter === "COMPLETED" && c.status === "COMPLETED") ||
      (statusFilter === "ARCHIVED" && c.status === "ARCHIVED");

    const matchesDept = departmentFilter === "ALL" || c.departmentId === departmentFilter;

    const matchesSearch =
      !searchTerm ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchTerm.toLowerCase()));

    return matchesStatus && matchesDept && matchesSearch;
  });

  // Auto-generate unique code helper
  function generateSuggestedCode() {
    const year = new Date().getFullYear();
    const prefix = createForm.category === "Official Microdata" ? "ASI" : createForm.category === "Economic Accounts" ? "SNA" : "NSS";
    const rand = Math.floor(10 + Math.random() * 90);
    setCreateForm((prev) => ({ ...prev, code: `COHORT-${year}-${prefix}-${rand}` }));
  }

  // Submit Create Cohort
  async function handleCreateCohort(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreateSubmitting(true);

    try {
      const res = await fetch("/api/trainer/cohorts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create cohort");
      }

      setToastMessage(`Cohort "${createForm.name}" created successfully!`);
      setCreateModalOpen(false);
      setCreateForm({
        name: "",
        code: "",
        description: "",
        trainingProgramme: "NSS Cadre Induction & Up-skilling",
        category: "Statistical Methodology",
        departmentId: departments[0]?.id || "",
        targetRoleId: "role-so",
        level: "INTERMEDIATE",
        mode: "HYBRID",
        venue: "NSSTA Campus, Greater Noida / Online",
        capacity: 30,
        startDate: "",
        endDate: "",
        enrollmentDeadline: "",
        durationWeeks: 8,
        attendanceThreshold: 75,
        minPassScore: 70,
        status: "ENROLLMENT_OPEN",
        mandatoryCourseIds: [],
      });
      await refreshCohorts();
    } catch (err: any) {
      setCreateError(err.message || "An unexpected error occurred");
    } finally {
      setCreateSubmitting(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  // Download Sample CSV
  function handleDownloadSampleCsv() {
    const sampleContent =
      `Name,Identifier (Email or Employee ID),Department,Designation\n` +
      `Ananya Sharma,emp-ananya,Survey Design and Research Division (SDRD),Statistical Officer\n` +
      `Soham Patel,emp-soham,Field Operations Division (FOD),Statistical Officer\n` +
      `Meera Nair,emp-meera,National Accounts Division (NAD),Senior Statistical Officer\n`;

    const blob = new Blob([sampleContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "statiq_cohort_learners_sample.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Handle CSV File Upload
  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setImportFileText(text);
      handlePreviewCsv(text);
    };
    reader.readAsText(file);
  }

  // Preview CSV
  async function handlePreviewCsv(textToPreview: string) {
    if (!selectedCohortForImport) return;
    setImportError(null);
    try {
      const res = await fetch(`/api/trainer/cohorts/${selectedCohortForImport.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvData: textToPreview, action: "preview" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to preview file");
      setImportPreview(data);
    } catch (err: any) {
      setImportError(err.message || "Failed to parse CSV");
    }
  }

  // Commit Bulk Import
  async function handleCommitImport() {
    if (!selectedCohortForImport || !importFileText) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await fetch(`/api/trainer/cohorts/${selectedCohortForImport.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvData: importFileText, action: "commit" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");

      setToastMessage(`Successfully enrolled ${data.enrolledCount} officers into ${selectedCohortForImport.name}!`);
      setImportModalOpen(false);
      setImportPreview(null);
      setImportFileText("");
      await refreshCohorts();
    } catch (err: any) {
      setImportError(err.message || "Import execution failed");
    } finally {
      setImporting(false);
      setTimeout(() => setToastMessage(null), 5000);
    }
  }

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

      {/* ====================================================================== */}
      {/* SECTION 1: HEADER & OVERVIEW                                           */}
      {/* ====================================================================== */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-4 border-b border-outline-variant/20">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-xs text-primary-container">
              <Layers className="w-3.5 h-3.5" />
              <span>WORKFORCE COHORTS & BATCH MANAGEMENT</span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              MySQL Synced
            </span>
          </div>

          <div>
            <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
              Training Cohorts & Batch Management
            </h1>
            <p className="text-on-surface-variant text-base max-w-3xl leading-relaxed mt-1">
              Organize statistical workforce training into structured cohorts, manage learner enrollment, assign training programmes and monitor batch-wise performance.
            </p>
          </div>
        </div>

        {/* Quick Action Ribbon */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              generateSuggestedCode();
              setCreateModalOpen(true);
            }}
            className="glow-button inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow-lg"
          >
            <Plus className="w-4 h-4" />
            Create New Cohort
          </button>

          <Link
            href="/trainer/cohorts/compare"
            className="glow-button-secondary inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold"
            title="Compare two or more cohorts side-by-side"
          >
            <GitCompare className="w-3.5 h-3.5" />
            Compare Cohorts
          </Link>

          <Link
            href="/trainer/calendar"
            className="glow-button-secondary inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold"
          >
            <Calendar className="w-3.5 h-3.5" />
            Schedule
          </Link>

          <Link
            href="/trainer/reports"
            className="glow-button-secondary inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Reports
          </Link>
        </div>
      </header>

      {/* ====================================================================== */}
      {/* SECTION 2: 6 TOP KPI CARDS                                             */}
      {/* ====================================================================== */}
      <section className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 space-y-1">
          <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Total Cohorts</p>
          <p className="text-2xl font-bold font-mono text-on-surface">{kpis.totalCohorts}</p>
          <p className="text-[10px] text-on-surface-variant font-mono">Official Programs</p>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 space-y-1">
          <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Active Cohorts</p>
          <p className="text-2xl font-bold font-mono text-emerald-400">{kpis.activeCohorts}</p>
          <p className="text-[10px] text-emerald-500 font-mono">In-Training Now</p>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 space-y-1">
          <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Enrolled Learners</p>
          <p className="text-2xl font-bold font-mono text-primary">{kpis.totalEnrolledLearners}</p>
          <p className="text-[10px] text-on-surface-variant font-mono">Active Officers</p>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 space-y-1">
          <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Upcoming</p>
          <p className="text-2xl font-bold font-mono text-amber-400">{kpis.upcomingCohorts}</p>
          <p className="text-[10px] text-on-surface-variant font-mono">Scheduled Windows</p>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 space-y-1">
          <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Completed</p>
          <p className="text-2xl font-bold font-mono text-on-surface">{kpis.completedCohorts}</p>
          <p className="text-[10px] text-on-surface-variant font-mono">Graduated Batches</p>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 space-y-1">
          <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Avg Readiness</p>
          <p className="text-2xl font-bold font-mono text-emerald-400">{kpis.avgCohortReadiness}%</p>
          <p className="text-[10px] text-on-surface-variant font-mono">Benchmark: 80%</p>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* SECTION 3: FILTER CONTROLS & SEARCH                                    */}
      {/* ====================================================================== */}
      <section className="glass-panel rounded-3xl p-6 border border-outline-variant/30 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center rounded-xl bg-surface-container-high p-1 border border-outline-variant/30 text-xs">
            {(["ALL", "ACTIVE", "UPCOMING", "COMPLETED", "ARCHIVED"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-label-caps uppercase transition-colors ${
                  statusFilter === st
                    ? "bg-primary text-black font-bold shadow"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Department Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-xl border border-outline-variant/40 bg-surface-container-high px-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cohort by name or code..."
                className="rounded-xl border border-outline-variant/40 bg-surface-container-high/60 pl-9 pr-3 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary transition-colors w-64"
              />
            </div>
          </div>
        </div>

        {/* ==================================================================== */}
        {/* SECTION 4: COHORTS GRID / CARDS                                      */}
        {/* ==================================================================== */}
        <div className="grid gap-5 md:grid-cols-2">
          {filteredCohorts.length === 0 ? (
            <div className="col-span-full text-center py-12 space-y-2">
              <Layers className="w-10 h-10 text-on-surface-variant/40 mx-auto" />
              <p className="text-sm font-semibold text-on-surface">No training cohorts found</p>
              <p className="text-xs text-on-surface-variant">Try adjusting your filters or create a new cohort.</p>
            </div>
          ) : (
            filteredCohorts.map((cohort: any) => {
              const enrolled = cohort.enrolledCount ?? 0;
              const cap = cohort.capacity;
              const pct = Math.min(100, Math.round((enrolled / cap) * 100));

              return (
                <div
                  key={cohort.id}
                  className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-4 hover:border-primary/40 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-primary-container/20 text-primary-container border border-primary-container/30">
                        {cohort.code}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label-caps text-[10px] uppercase font-bold border ${
                          cohort.status === "ACTIVE"
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                            : cohort.status === "SCHEDULED" || cohort.status === "ENROLLMENT_OPEN"
                            ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                            : cohort.status === "COMPLETED"
                            ? "bg-secondary-container/10 border-secondary-container/30 text-secondary-fixed-dim"
                            : "bg-surface-container-highest border-outline-variant/30 text-on-surface-variant"
                        }`}
                      >
                        {cohort.status.replace("_", " ")}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-lg font-bold text-on-surface leading-snug">
                        {cohort.name}
                      </h3>
                      <p className="text-xs text-on-surface-variant mt-1 line-clamp-2">
                        {cohort.description || "Comprehensive workforce training and competency development cohort."}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-on-surface-variant pt-2 border-t border-outline-variant/15">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span className="truncate">{cohort.mode} · {cohort.venue}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span>{cohort.durationWeeks} weeks ({new Date(cohort.startDate).toLocaleDateString([], { month: "short", day: "numeric" })} - {new Date(cohort.endDate).toLocaleDateString([], { month: "short", day: "numeric" })})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span>Target: {cohort.targetRoleName || "Statistical Officer"}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Cohort Readiness: {cohort.avgReadiness || 75}%</span>
                      </div>
                    </div>

                    {/* Capacity Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-on-surface-variant text-[11px]">Enrollment Progress</span>
                        <span className="font-bold text-on-surface">
                          {enrolled} <span className="text-on-surface-variant font-normal">/ {cap} ({pct}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            pct >= 90 ? "bg-amber-400" : "bg-primary"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-outline-variant/15 mt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCohortForImport(cohort);
                          setImportModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-outline-variant/40 hover:bg-surface-container-high text-xs font-label-caps text-on-surface transition-colors inline-flex items-center gap-1.5"
                        title="Bulk import learners from CSV/Excel"
                      >
                        <Upload className="w-3 h-3" />
                        Import CSV
                      </button>
                    </div>

                    <Link
                      href={`/trainer/cohorts/${cohort.id}`}
                      className="glow-button inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow"
                    >
                      <span>Manage Cohort</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* MODAL 1: CREATE NEW COHORT                                             */}
      {/* ====================================================================== */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-2xl rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-6 animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-primary" />
                <h3 className="font-display text-xl font-bold text-on-surface">
                  Create Training Cohort
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateCohort} className="space-y-5">
              {/* Basic Information */}
              <div className="space-y-3">
                <h4 className="text-xs font-label-caps text-primary uppercase tracking-wider font-bold">
                  1. Basic Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5 col-span-full">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Cohort Name *
                    </label>
                    <input
                      required
                      value={createForm.name}
                      onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                      placeholder="e.g. NSS Survey Sampling Design & Weights Specialization Batch"
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                        Unique Cohort Code *
                      </label>
                      <button
                        type="button"
                        onClick={generateSuggestedCode}
                        className="text-[10px] text-primary hover:underline"
                      >
                        Auto-Generate
                      </button>
                    </div>
                    <input
                      required
                      value={createForm.code}
                      onChange={(e) => setCreateForm({ ...createForm, code: e.target.value.toUpperCase() })}
                      placeholder="e.g. COHORT-2026-NSS-01"
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs font-mono text-on-surface uppercase focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Training Category
                    </label>
                    <select
                      value={createForm.category}
                      onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    >
                      <option value="Statistical Methodology">Statistical Methodology</option>
                      <option value="Official Microdata">Official Microdata</option>
                      <option value="Economic Accounts">Economic Accounts</option>
                      <option value="Survey Design">Survey Design</option>
                      <option value="Digital Governance">Digital Governance</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Target Department
                    </label>
                    <select
                      value={createForm.departmentId}
                      onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Training Level
                    </label>
                    <select
                      value={createForm.level}
                      onChange={(e) => setCreateForm({ ...createForm, level: e.target.value as any })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    >
                      <option value="FOUNDATIONAL">Foundational</option>
                      <option value="INTERMEDIATE">Intermediate</option>
                      <option value="ADVANCED">Advanced</option>
                      <option value="EXECUTIVE">Executive</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 col-span-full">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Description & Learning Objectives
                    </label>
                    <textarea
                      rows={2}
                      value={createForm.description}
                      onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                      placeholder="Outline target outcomes, prerequisite knowledge, and curriculum scope..."
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>

              {/* Schedule & Capacity */}
              <div className="space-y-3 pt-2 border-t border-outline-variant/15">
                <h4 className="text-xs font-label-caps text-primary uppercase tracking-wider font-bold">
                  2. Schedule & Logistics
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={createForm.startDate}
                      onChange={(e) => setCreateForm({ ...createForm, startDate: e.target.value })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      End Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={createForm.endDate}
                      onChange={(e) => setCreateForm({ ...createForm, endDate: e.target.value })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Learner Capacity *
                    </label>
                    <input
                      type="number"
                      min="5"
                      max="200"
                      required
                      value={createForm.capacity}
                      onChange={(e) => setCreateForm({ ...createForm, capacity: Number(e.target.value) })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Training Mode
                    </label>
                    <select
                      value={createForm.mode}
                      onChange={(e) => setCreateForm({ ...createForm, mode: e.target.value as any })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    >
                      <option value="HYBRID">Hybrid</option>
                      <option value="OFFLINE">Offline (In-Person)</option>
                      <option value="ONLINE">Online (Virtual)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Venue / Virtual Lab
                    </label>
                    <input
                      value={createForm.venue}
                      onChange={(e) => setCreateForm({ ...createForm, venue: e.target.value })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>

              {/* Completion & Certification Rules */}
              <div className="space-y-3 pt-2 border-t border-outline-variant/15">
                <h4 className="text-xs font-label-caps text-primary uppercase tracking-wider font-bold">
                  3. Standards & Certification Rules
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Minimum Attendance Requirement (%)
                    </label>
                    <input
                      type="number"
                      min="50"
                      max="100"
                      value={createForm.attendanceThreshold}
                      onChange={(e) => setCreateForm({ ...createForm, attendanceThreshold: Number(e.target.value) })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-label-caps text-on-surface-variant uppercase block">
                      Minimum Assessment Benchmark Pass Score (%)
                    </label>
                    <input
                      type="number"
                      min="50"
                      max="100"
                      value={createForm.minPassScore}
                      onChange={(e) => setCreateForm({ ...createForm, minPassScore: Number(e.target.value) })}
                      className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {createSubmitting ? "Creating..." : "Confirm & Create Cohort"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MODAL 2: BULK LEARNER IMPORT FROM CSV / EXCEL                          */}
      {/* ====================================================================== */}
      {importModalOpen && selectedCohortForImport && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-2xl rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div className="flex items-center gap-2.5">
                <Upload className="w-5 h-5 text-primary" />
                <div>
                  <h3 className="font-display text-lg font-bold text-on-surface">
                    Bulk Import Learners via CSV
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    Cohort: {selectedCohortForImport.name} ({selectedCohortForImport.code})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {importError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-on-surface">Import Instructions & Safeguards:</span>
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="glow-button-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-label-caps uppercase font-bold"
                >
                  <Download className="w-3 h-3" />
                  Download Sample Template (.CSV)
                </button>
              </div>
              <ul className="list-disc list-inside space-y-1 text-on-surface-variant text-[11px]">
                <li>File must contain headers: <code>Name, Identifier (Email or Employee ID), Department, Designation</code>.</li>
                <li>Matches existing statistical officer profiles in MySQL. Prevents duplicate and ghost account creation.</li>
                <li>Respects cohort capacity ({selectedCohortForImport.capacity} seats).</li>
              </ul>
            </div>

            {/* File Upload Box */}
            <div className="space-y-2">
              <label className="text-xs font-label-caps text-on-surface-variant uppercase block font-bold">
                Upload CSV File
              </label>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-label-caps file:bg-primary file:text-black file:font-bold hover:file:brightness-110 cursor-pointer"
              />
            </div>

            {/* Validation & Preview Summary */}
            {importPreview && (
              <div className="space-y-4 pt-2 border-t border-outline-variant/15 animate-fade-in">
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-xl bg-surface-container-high/60 border border-outline-variant/20">
                    <p className="text-[10px] text-on-surface-variant font-mono">Total Rows</p>
                    <p className="text-lg font-bold text-on-surface">{importPreview.summary.totalRows}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <p className="text-[10px] text-emerald-500 font-mono">Valid & Matched</p>
                    <p className="text-lg font-bold text-emerald-400">{importPreview.summary.validRecords}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                    <p className="text-[10px] text-amber-500 font-mono">Duplicates</p>
                    <p className="text-lg font-bold text-amber-400">{importPreview.summary.duplicateRecords}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30">
                    <p className="text-[10px] text-rose-500 font-mono">Invalid Rows</p>
                    <p className="text-lg font-bold text-rose-400">{importPreview.summary.invalidRecords}</p>
                  </div>
                </div>

                {/* Valid Records Preview */}
                {importPreview.valid.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-label-caps text-on-surface uppercase font-bold">
                      Valid Learners Ready to Enroll ({importPreview.valid.length})
                    </p>
                    <div className="max-h-40 overflow-y-auto rounded-xl border border-outline-variant/20 divide-y divide-outline-variant/10 text-xs">
                      {importPreview.valid.map((v: any, i: number) => (
                        <div key={i} className="p-2.5 flex items-center justify-between bg-surface-container-high/30">
                          <div>
                            <span className="font-semibold text-on-surface">{v.name}</span>
                            <span className="text-on-surface-variant text-[11px] ml-2">({v.department})</span>
                          </div>
                          <span className="text-[10px] font-mono text-emerald-400">✓ Verified</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Errors Preview */}
                {importPreview.errors.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-label-caps text-rose-400 uppercase font-bold">
                      Validation Errors / Skipped Rows ({importPreview.errors.length})
                    </p>
                    <div className="max-h-32 overflow-y-auto rounded-xl border border-rose-500/20 bg-rose-500/5 divide-y divide-rose-500/10 text-[11px] p-2 space-y-1">
                      {importPreview.errors.map((err: any, i: number) => (
                        <div key={i} className="text-rose-400">
                          <span className="font-mono font-bold">Row {err.rowNumber}:</span> {err.reason}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCommitImport}
                disabled={importing || !importPreview || importPreview.valid.length === 0}
                className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg disabled:opacity-50"
              >
                {importing ? "Enrolling Officers..." : `Confirm & Enroll ${importPreview?.valid?.length || 0} Learners`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
