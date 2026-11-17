"use client";

import { useState } from "react";
import Link from "next/link";
import { Stat } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  FileCode,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Award,
  Users,
  BookOpen,
  ChevronRight,
  Download,
  Upload,
  X,
  FileText,
  TrendingUp,
  ShieldCheck,
  Calendar,
  Layers,
  Edit,
  Trash2,
  ExternalLink,
  Send,
  Sparkles,
} from "lucide-react";
import type {
  Assignment,
  AssignmentAllocation,
  AssignmentSubmission,
  AssignmentType,
  AssignmentStatus,
  Difficulty,
  Competency,
  Course,
  Cohort,
  Employee,
  RubricCriterion,
} from "@/types/domain";
import type {
  AssignmentDashboardSummary,
  EnrichedAssignmentListItem,
  AssignmentDetailAnalytics,
} from "@/lib/services/assignment-service";

interface TrainerAssignmentsViewProps {
  initialKpis: AssignmentDashboardSummary;
  initialAssignments: EnrichedAssignmentListItem[];
  competencies: Competency[];
  courses: Course[];
  cohorts: Cohort[];
  employees: Employee[];
  trainerName?: string;
}

export function TrainerAssignmentsView({
  initialKpis,
  initialAssignments,
  competencies,
  courses,
  cohorts,
  employees,
  trainerName,
}: TrainerAssignmentsViewProps) {
  const { t } = useTranslation();

  // State
  const [kpis, setKpis] = useState<AssignmentDashboardSummary>(initialKpis);
  const [assignments, setAssignments] = useState<EnrichedAssignmentListItem[]>(initialAssignments);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [notice, setNotice] = useState<string | null>(null);

  // Modals & Drawers
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [assignmentDetail, setAssignmentDetail] = useState<AssignmentDetailAnalytics | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<"submissions" | "roster" | "rubric">("submissions");

  // Evaluation Workspace State
  const [evaluatingSubmission, setEvaluatingSubmission] = useState<
    (AssignmentSubmission & { learnerName?: string; learnerDesignation?: string }) | null
  >(null);
  const [evalRubricScores, setEvalRubricScores] = useState<Record<string, number>>({});
  const [evalFeedback, setEvalFeedback] = useState("");
  const [evalStrengths, setEvalStrengths] = useState<string[]>([]);
  const [evalImprovements, setEvalImprovements] = useState<string[]>([]);
  const [newStrengthInput, setNewStrengthInput] = useState("");
  const [newImprovementInput, setNewImprovementInput] = useState("");
  const [evaluatingLoading, setEvaluatingLoading] = useState(false);

  // Create Assignment Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createCode, setCreateCode] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [createInstructions, setCreateInstructions] = useState("");
  const [createType, setCreateType] = useState<AssignmentType>("PRACTICAL_EXERCISE");
  const [createCompetencyId, setCreateCompetencyId] = useState(competencies[0]?.id || "c-sampling");
  const [createCourseId, setCreateCourseId] = useState<string>("");
  const [createCohortId, setCreateCohortId] = useState<string>("");
  const [createDifficulty, setCreateDifficulty] = useState<Difficulty>("medium");
  const [createEstimatedMins, setCreateEstimatedMins] = useState(90);
  const [createMaxMarks, setCreateMaxMarks] = useState(100);
  const [createPassingMarks, setCreatePassingMarks] = useState(60);
  const [createStartDate, setCreateStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [createDeadline, setCreateDeadline] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [createLateAllowed, setCreateLateAllowed] = useState(true);
  const [createLatePenalty, setCreateLatePenalty] = useState(5);
  const [createMaxAttempts, setCreateMaxAttempts] = useState(2);
  const [createResubmission, setCreateResubmission] = useState(true);
  const [createStatus, setCreateStatus] = useState<AssignmentStatus>("ACTIVE");
  const [createRubric, setCreateRubric] = useState<
    Array<{ name: string; description: string; maxMarks: number }>
  >([
    { name: "Technical Accuracy & Methodology", description: "Correct statistical formulas and formulation", maxMarks: 40 },
    { name: "Code Reproducibility & Logic", description: "Clean data pipeline, execution without errors", maxMarks: 30 },
    { name: "Data Interpretation & Insights", description: "Analytical depth and policy findings", maxMarks: 30 },
  ]);
  const [createTargetLearners, setCreateTargetLearners] = useState<string[]>([]);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  // Quick Allocate Modal
  const [allocatingAssignment, setAllocatingAssignment] = useState<Assignment | null>(null);
  const [allocCohortId, setAllocCohortId] = useState<string>("");
  const [allocLearnerIds, setAllocLearnerIds] = useState<string[]>([]);
  const [isAllocatingLoading, setIsAllocatingLoading] = useState(false);

  // Filtered Assignments
  const filteredAssignments = assignments.filter((a) => {
    if (selectedType !== "ALL" && a.type !== selectedType) return false;
    if (selectedStatus !== "ALL" && a.status !== selectedStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.competencyName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Fetch assignment details for drawer
  async function openAssignmentDetails(id: string) {
    setSelectedAssignmentId(id);
    setLoadingDetail(true);
    setDetailTab("submissions");
    try {
      const res = await fetch(`/api/trainer/assignments/${id}`);
      if (!res.ok) throw new Error("Failed to load assignment details");
      const data: AssignmentDetailAnalytics = await res.json();
      setAssignmentDetail(data);
    } catch (err: any) {
      setNotice(err.message || "Failed to load details");
    } finally {
      setLoadingDetail(false);
    }
  }

  // Open Evaluation Modal
  function startEvaluation(
    submission: AssignmentSubmission & { learnerName?: string; learnerDesignation?: string }
  ) {
    setEvaluatingSubmission(submission);
    // Initialize rubric scores from existing or zeros
    const initialScores: Record<string, number> = {};
    if (assignmentDetail) {
      for (const r of assignmentDetail.assignment.rubric) {
        initialScores[r.id] = submission.rubricScores?.[r.id] ?? Math.round(r.maxMarks * 0.8);
      }
    }
    setEvalRubricScores(initialScores);
    setEvalFeedback(submission.feedback || "");
    setEvalStrengths(submission.strengths || ["Methodological precision", "Accurate data transformations"]);
    setEvalImprovements(submission.improvements || ["Consider adding confidence intervals"]);
  }

  // Calculate live score
  const rubricMaxTotal = assignmentDetail
    ? assignmentDetail.assignment.rubric.reduce((sum, r) => sum + r.maxMarks, 0)
    : 100;
  const rawScore = Object.values(evalRubricScores).reduce((sum, s) => sum + (Number(s) || 0), 0);
  const daysLate = evaluatingSubmission?.daysLate || 0;
  const penaltyPercent = assignmentDetail?.assignment.latePenaltyPercent || 0;
  const penaltyPoints =
    evaluatingSubmission?.isLate && penaltyPercent > 0
      ? Math.round((rawScore * Math.min(100, penaltyPercent * daysLate)) / 100)
      : 0;
  const finalScore = Math.max(0, rawScore - penaltyPoints);
  const percentage = Math.round((finalScore / rubricMaxTotal) * 100);
  const isPassing = finalScore >= (assignmentDetail?.assignment.passingMarks || 50);

  // Submit Evaluation
  async function handleSaveEvaluation(isDraft: boolean, requestResubmission: boolean = false) {
    if (!evaluatingSubmission || !selectedAssignmentId) return;
    setEvaluatingLoading(true);

    try {
      const res = await fetch(`/api/trainer/assignments/${selectedAssignmentId}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: evaluatingSubmission.id,
          rubricScores: evalRubricScores,
          feedback: evalFeedback,
          strengths: evalStrengths,
          improvements: evalImprovements,
          isDraft,
          requestResubmission,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Evaluation failed");

      setNotice(data.message || "Evaluation updated successfully");
      setEvaluatingSubmission(null);

      // Refresh assignment detail
      await openAssignmentDetails(selectedAssignmentId);

      // Refresh summary KPIs and assignments list
      const listRes = await fetch("/api/trainer/assignments");
      if (listRes.ok) {
        const listData = await listRes.json();
        setKpis(listData.kpis);
        setAssignments(listData.assignments);
      }
    } catch (err: any) {
      setNotice(err.message || "Failed to submit evaluation");
    } finally {
      setEvaluatingLoading(false);
    }
  }

  // Handle Create Assignment Submit
  async function handleCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmittingCreate(true);

    try {
      const res = await fetch("/api/trainer/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: createTitle,
          code: createCode,
          description: createDescription,
          instructions: createInstructions,
          type: createType,
          competencyId: createCompetencyId,
          courseId: createCourseId || undefined,
          cohortId: createCohortId || undefined,
          difficulty: createDifficulty,
          estimatedMinutes: Number(createEstimatedMins),
          maxMarks: Number(createMaxMarks),
          passingMarks: Number(createPassingMarks),
          startDate: new Date(createStartDate).toISOString(),
          deadline: new Date(createDeadline).toISOString(),
          lateSubmissionAllowed: createLateAllowed,
          latePenaltyPercent: Number(createLatePenalty),
          maxAttempts: Number(createMaxAttempts),
          resubmissionAllowed: createResubmission,
          status: createStatus,
          rubric: createRubric,
          targetLearnerIds: createTargetLearners,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create assignment");

      setNotice(`Assignment "${data.assignment.title}" created successfully!`);
      setIsCreateOpen(false);

      // Refresh list
      const listRes = await fetch("/api/trainer/assignments");
      if (listRes.ok) {
        const listData = await listRes.json();
        setKpis(listData.kpis);
        setAssignments(listData.assignments);
      }
    } catch (err: any) {
      setNotice(err.message || "Failed to create assignment");
    } finally {
      setIsSubmittingCreate(false);
    }
  }

  // Handle Quick Allocate Submit
  async function handleAllocateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!allocatingAssignment) return;
    setIsAllocatingLoading(true);

    try {
      const res = await fetch(`/api/trainer/assignments/${allocatingAssignment.id}/allocate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cohortId: allocCohortId || undefined,
          employeeIds: allocLearnerIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to allocate assignment");

      setNotice(`Successfully allocated to ${data.allocatedCount} officer(s).`);
      setAllocatingAssignment(null);
      setAllocLearnerIds([]);
      setAllocCohortId("");

      // Refresh list
      const listRes = await fetch("/api/trainer/assignments");
      if (listRes.ok) {
        const listData = await listRes.json();
        setKpis(listData.kpis);
        setAssignments(listData.assignments);
      }
    } catch (err: any) {
      setNotice(err.message || "Failed to allocate assignment");
    } finally {
      setIsAllocatingLoading(false);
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
        return "SQL Pipeline Exercise";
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

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-container/20 border border-primary-container/30 flex items-center justify-center text-primary-container">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Assignments & Practical Evaluation Workspace
              </h1>
              <p className="text-sm text-on-surface-variant">
                Standardised workforce practical evaluations, rubric grading, and live competency integration.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-black font-semibold text-sm hover:opacity-90 transition-opacity shadow-lg shadow-primary-container/10"
          >
            <Plus className="w-4 h-4" />
            Create Assignment
          </button>
        </div>
      </div>

      {/* Executive KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <Stat
          label="Total Assignments"
          value={String(kpis.totalAssignments)}
          hint={`${kpis.publishedAssignments} active, ${kpis.draftAssignments} drafts`}
        />
        <Stat
          label="Total Submissions"
          value={String(kpis.totalSubmissions)}
          hint={`${kpis.totalAllocations} assigned officers`}
        />
        <div className="p-4 rounded-2xl bg-surface-container border border-amber-500/20 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-400">Needs Review</span>
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          </div>
          <div className="text-2xl font-bold text-amber-300 mt-2">
            {kpis.pendingEvaluations}
          </div>
          <div className="text-xs text-on-surface-variant mt-1">Pending evaluations</div>
        </div>
        <Stat
          label="Evaluated"
          value={String(kpis.completedEvaluations)}
          hint="Graded & synced"
        />
        <Stat
          label="Average Score"
          value={`${kpis.averageScore}%`}
          hint="Across practical tasks"
        />
        <Stat
          label="On-Time Rate"
          value={`${kpis.onTimeRate}%`}
          hint="Submitted on schedule"
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-surface-container border border-white/5">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search assignments by title or code..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary-container"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Type Filter */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="Filter assignments by type"
            className="px-3 py-2 text-xs rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface focus:outline-none"
          >
            <option value="ALL">All Types (10)</option>
            <option value="STATISTICAL_ANALYSIS">Statistical Analysis</option>
            <option value="SQL_EXERCISE">SQL Exercise</option>
            <option value="PYTHON_TASK">Python Task</option>
            <option value="R_TASK">R Task</option>
            <option value="DATA_VISUALIZATION">Data Visualization</option>
            <option value="FIELD_SURVEY">Field Survey</option>
            <option value="PRACTICAL_EXERCISE">Practical Exercise</option>
            <option value="CASE_STUDY">Case Study</option>
            <option value="RESEARCH_ASSIGNMENT">Research Assignment</option>
            <option value="DOCUMENT_BASED">Document-Based</option>
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter assignments by status"
            className="px-3 py-2 text-xs rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      {/* Assignments Table */}
      <div className="rounded-2xl border border-white/5 bg-surface-container overflow-hidden">
        <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
          <h2 className="text-base font-semibold">
            Assignment Catalogue ({filteredAssignments.length})
          </h2>
          <span className="text-xs text-on-surface-variant">
            Live evaluation queues and competency updates
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-container-lowest/50 text-xs text-on-surface-variant uppercase font-medium border-b border-white/5">
              <tr>
                <th className="px-6 py-3.5">Assignment & Code</th>
                <th className="px-6 py-3.5">Type & Competency</th>
                <th className="px-6 py-3.5">Target Cadre / Cohort</th>
                <th className="px-6 py-3.5">Allocated</th>
                <th className="px-6 py-3.5">Submissions</th>
                <th className="px-6 py-3.5">Pending Review</th>
                <th className="px-6 py-3.5">Avg Score</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredAssignments.map((a) => (
                <tr
                  key={a.id}
                  className="hover:bg-surface-container-highest/20 transition-colors cursor-pointer"
                  onClick={() => openAssignmentDetails(a.id)}
                >
                  <td className="px-6 py-4">
                    <div className="font-semibold text-on-surface">{a.title}</div>
                    <div className="text-xs text-on-surface-variant flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-primary-container">{a.code}</span>
                      <span>•</span>
                      <span>{a.maxMarks} Marks</span>
                      <span>•</span>
                      <span>Pass: {a.passingMarks}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {formatType(a.type)}
                    </span>
                    <div className="text-xs text-on-surface-variant mt-1">
                      {a.competencyName}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-xs text-on-surface">
                      {a.cohortName || "Individual Allocation"}
                    </div>
                    {a.courseTitle && (
                      <div className="text-[11px] text-on-surface-variant truncate max-w-xs">
                        {a.courseTitle}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-xs font-medium">
                    {a.allocatedCount} Officers
                  </td>
                  <td className="px-6 py-4 text-xs font-medium">
                    {a.submittedCount} Submitted
                  </td>
                  <td className="px-6 py-4">
                    {a.pendingCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        {a.pendingCount} Review{a.pendingCount > 1 ? "s" : ""}
                      </span>
                    ) : (
                      <span className="text-xs text-on-surface-variant">0 Pending</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {a.averageScore !== undefined ? (
                      <span className="text-xs font-semibold text-emerald-400">
                        {a.averageScore}%
                      </span>
                    ) : (
                      <span className="text-xs text-on-surface-variant">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => openAssignmentDetails(a.id)}
                        className="px-3 py-1.5 rounded-lg bg-surface-container-highest/60 hover:bg-surface-container-highest text-xs font-medium text-on-surface transition-colors"
                      >
                        Submissions & Evaluation
                      </button>
                      <button
                        onClick={() => {
                          setAllocatingAssignment(a);
                          setAllocLearnerIds([]);
                          setAllocCohortId(a.cohortId || "");
                        }}
                        className="p-1.5 rounded-lg hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface transition-colors"
                        title="Allocate Officers"
                      >
                        <Users className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredAssignments.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-on-surface-variant">
                    No assignments found matching the selected filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────
          Assignment Details & Submissions Drawer/Modal
      ───────────────────────────────────────────────────────────────────────── */}
      {selectedAssignmentId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-end animate-fadeIn">
          <div className="w-full max-w-4xl h-full bg-surface-container border-l border-white/10 flex flex-col shadow-2xl overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-surface-container-lowest/50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-primary-container/20 text-primary-container border border-primary-container/30">
                    {assignmentDetail?.assignment.code}
                  </span>
                  <span className="text-xs font-medium text-on-surface-variant">
                    {assignmentDetail?.assignment.type && formatType(assignmentDetail.assignment.type)}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-on-surface mt-1">
                  {assignmentDetail?.assignment.title || "Loading..."}
                </h3>
              </div>
              <button
                onClick={() => {
                  setSelectedAssignmentId(null);
                  setAssignmentDetail(null);
                }}
                className="p-2 rounded-xl hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-sm text-on-surface-variant animate-pulse">
                  Loading assignment analytics and submissions...
                </div>
              </div>
            ) : assignmentDetail ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Metrics bar */}
                <div className="grid grid-cols-4 gap-2 px-6 py-3 border-b border-white/5 bg-surface-container-lowest/30 text-xs">
                  <div>
                    <span className="text-on-surface-variant">Allocated:</span>{" "}
                    <span className="font-semibold text-on-surface">
                      {assignmentDetail.stats.allocatedCount} Officers
                    </span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant">Submissions:</span>{" "}
                    <span className="font-semibold text-on-surface">
                      {assignmentDetail.stats.submittedCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant">Pending Review:</span>{" "}
                    <span className="font-semibold text-amber-300">
                      {assignmentDetail.stats.pendingCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant">Average Score:</span>{" "}
                    <span className="font-semibold text-emerald-400">
                      {assignmentDetail.stats.averageScore}%
                    </span>
                  </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-white/5 px-6 bg-surface-container-lowest/20">
                  <button
                    onClick={() => setDetailTab("submissions")}
                    className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                      detailTab === "submissions"
                        ? "border-primary-container text-primary-container"
                        : "border-transparent text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Submissions Queue ({assignmentDetail.submissions.length})
                  </button>
                  <button
                    onClick={() => setDetailTab("roster")}
                    className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                      detailTab === "roster"
                        ? "border-primary-container text-primary-container"
                        : "border-transparent text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Allocated Officers ({assignmentDetail.allocatedLearners.length})
                  </button>
                  <button
                    onClick={() => setDetailTab("rubric")}
                    className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                      detailTab === "rubric"
                        ? "border-primary-container text-primary-container"
                        : "border-transparent text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    Evaluation Rubric & Instructions
                  </button>
                </div>

                {/* Tab Contents */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {detailTab === "submissions" && (
                    <div className="space-y-4">
                      {assignmentDetail.submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-4 rounded-xl border border-white/5 bg-surface-container-lowest/60 space-y-3"
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-on-surface">
                                  {sub.learnerName}
                                </span>
                                <span className="text-xs text-on-surface-variant">
                                  ({sub.learnerDesignation})
                                </span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 font-mono text-on-surface-variant">
                                  v{sub.version}
                                </span>
                                {sub.isLate && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-semibold">
                                    Late ({sub.daysLate}d)
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-on-surface-variant mt-0.5">
                                Submitted {new Date(sub.submittedAt).toLocaleString()}
                              </div>
                            </div>

                            <div>
                              {sub.status === "EVALUATED" ? (
                                <div className="text-right">
                                  <span
                                    className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                                      sub.passed
                                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                        : "bg-red-500/20 text-red-300 border border-red-500/30"
                                    }`}
                                  >
                                    Score: {sub.finalScore}/{assignmentDetail.assignment.maxMarks} (
                                    {sub.percentage}%) {sub.passed ? "PASSED" : "FAILED"}
                                  </span>
                                  <div className="text-[10px] text-on-surface-variant mt-1">
                                    Graded by {sub.evaluatorName || "Trainer"}
                                  </div>
                                </div>
                              ) : sub.status === "NEEDS_RESUBMISSION" ? (
                                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  Resubmission Requested
                                </span>
                              ) : (
                                <button
                                  onClick={() => startEvaluation(sub)}
                                  className="px-3.5 py-1.5 rounded-xl bg-primary-container text-black font-semibold text-xs hover:opacity-90 transition-opacity shadow-md"
                                >
                                  Evaluate Submission
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Learner comments */}
                          {sub.comments && (
                            <div className="p-3 rounded-lg bg-surface-container/50 border border-white/5 text-xs text-on-surface-variant">
                              <span className="font-semibold text-on-surface">Officer Notes: </span>
                              {sub.comments}
                            </div>
                          )}

                          {/* Attached files */}
                          {sub.files && sub.files.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
                                Attached Work Products:
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {sub.files.map((f) => (
                                  <div
                                    key={f.id}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-highest/40 border border-white/5 text-xs text-on-surface"
                                  >
                                    <FileCode className="w-3.5 h-3.5 text-primary-container" />
                                    <span>{f.fileName}</span>
                                    <span className="text-[10px] text-on-surface-variant">
                                      ({Math.round(f.fileSize / 1024)} KB)
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Existing feedback if graded */}
                          {sub.feedback && (
                            <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-xs text-on-surface space-y-1">
                              <div className="font-semibold text-emerald-400">Trainer Appraisal:</div>
                              <p className="text-on-surface-variant">{sub.feedback}</p>
                              {sub.strengths && sub.strengths.length > 0 && (
                                <div className="text-[11px] text-emerald-300 mt-1">
                                  ✓ Strengths: {sub.strengths.join(", ")}
                                </div>
                              )}
                              {sub.improvements && sub.improvements.length > 0 && (
                                <div className="text-[11px] text-amber-300 mt-0.5">
                                  ⚠ Areas for Improvement: {sub.improvements.join(", ")}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Re-evaluate button if already graded */}
                          {sub.status === "EVALUATED" && (
                            <div className="pt-1 flex justify-end">
                              <button
                                onClick={() => startEvaluation(sub)}
                                className="text-xs text-primary-container hover:underline"
                              >
                                Edit Rubric Scores / Re-evaluate
                              </button>
                            </div>
                          )}
                        </div>
                      ))}

                      {assignmentDetail.submissions.length === 0 && (
                        <div className="py-12 text-center text-on-surface-variant text-sm">
                          No submissions received for this assignment yet.
                        </div>
                      )}
                    </div>
                  )}

                  {detailTab === "roster" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between pb-2">
                        <span className="text-xs font-medium text-on-surface-variant">
                          Allocated Learners ({assignmentDetail.allocatedLearners.length})
                        </span>
                        <button
                          onClick={() => {
                            setAllocatingAssignment(assignmentDetail.assignment);
                            setAllocLearnerIds([]);
                            setAllocCohortId(assignmentDetail.assignment.cohortId || "");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container/20 text-primary-container text-xs font-semibold hover:bg-primary-container/30 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Allocate More Officers
                        </button>
                      </div>

                      <div className="divide-y divide-white/5 border border-white/5 rounded-xl overflow-hidden bg-surface-container-lowest/50">
                        {assignmentDetail.allocatedLearners.map((learner) => (
                          <div
                            key={learner.allocationId}
                            className="p-3.5 flex items-center justify-between hover:bg-surface-container-highest/20 transition-colors text-xs"
                          >
                            <div>
                              <div className="font-semibold text-on-surface">{learner.name}</div>
                              <div className="text-on-surface-variant text-[11px]">
                                {learner.designation} • {learner.department}
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                  learner.status === "EVALUATED"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : learner.status === "SUBMITTED"
                                    ? "bg-amber-500/20 text-amber-300"
                                    : "bg-white/5 text-on-surface-variant"
                                }`}
                              >
                                {learner.status}
                              </span>
                              <span className="text-on-surface-variant text-[11px]">
                                {learner.submissionCount} submission(s)
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {detailTab === "rubric" && (
                    <div className="space-y-6 text-xs">
                      <div>
                        <h4 className="font-semibold text-sm text-on-surface mb-2">Instructions</h4>
                        <div className="p-4 rounded-xl bg-surface-container-lowest border border-white/5 text-on-surface-variant whitespace-pre-line">
                          {assignmentDetail.assignment.instructions}
                        </div>
                      </div>

                      <div>
                        <h4 className="font-semibold text-sm text-on-surface mb-2">
                          Standard Rubric Criteria ({assignmentDetail.assignment.rubric.length})
                        </h4>
                        <div className="space-y-2">
                          {assignmentDetail.assignment.rubric.map((r, idx) => (
                            <div
                              key={r.id}
                              className="p-3.5 rounded-xl bg-surface-container-lowest border border-white/5 flex items-start justify-between"
                            >
                              <div>
                                <span className="font-semibold text-on-surface">
                                  {idx + 1}. {r.name}
                                </span>
                                <p className="text-on-surface-variant text-[11px] mt-0.5">
                                  {r.description}
                                </p>
                              </div>
                              <span className="font-mono font-semibold text-primary-container ml-4 whitespace-nowrap">
                                Max {r.maxMarks} pts
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {assignmentDetail.assignment.resources &&
                        assignmentDetail.assignment.resources.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-sm text-on-surface mb-2">
                              Starter Files & Resources
                            </h4>
                            <div className="flex flex-wrap gap-2">
                              {assignmentDetail.assignment.resources.map((res) => (
                                <div
                                  key={res.id}
                                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container-lowest border border-white/5 text-xs text-on-surface"
                                >
                                  <FileText className="w-4 h-4 text-primary-container" />
                                  <span>{res.title}</span>
                                  <span className="text-[10px] text-on-surface-variant font-mono">
                                    ({res.fileName})
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────
          Interactive Rubric Evaluation Workspace Modal
      ───────────────────────────────────────────────────────────────────────── */}
      {evaluatingSubmission && assignmentDetail && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-3xl max-h-[90vh] bg-surface-container border border-white/10 rounded-2xl flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-surface-container-lowest/70">
              <div>
                <span className="text-[11px] font-mono text-primary-container uppercase tracking-wider font-semibold">
                  Competency Evaluation Workspace
                </span>
                <h3 className="text-lg font-bold text-on-surface">
                  Grading {evaluatingSubmission.learnerName} (v{evaluatingSubmission.version})
                </h3>
              </div>
              <button
                onClick={() => setEvaluatingSubmission(null)}
                className="p-2 rounded-xl hover:bg-surface-container-highest text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
              {/* Submission details banner */}
              <div className="p-4 rounded-xl bg-surface-container-lowest border border-white/5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-on-surface">Submitted Notes & Summary:</span>
                  {evaluatingSubmission.isLate && (
                    <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 font-semibold">
                      Late submission: {evaluatingSubmission.daysLate} days
                    </span>
                  )}
                </div>
                <p className="text-on-surface-variant">
                  {evaluatingSubmission.comments || "No notes provided with submission."}
                </p>
                {evaluatingSubmission.files && evaluatingSubmission.files.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {evaluatingSubmission.files.map((f) => (
                      <div
                        key={f.id}
                        className="px-2.5 py-1 rounded-lg bg-surface-container-highest border border-white/5 flex items-center gap-1.5 text-[11px]"
                      >
                        <FileCode className="w-3.5 h-3.5 text-primary-container" />
                        <span>{f.fileName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Rubric Criteria Evaluation */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-on-surface text-sm">
                    Rubric Scoring Criteria
                  </h4>
                  <div className="text-xs font-mono font-semibold">
                    Raw Total: <span className="text-primary-container">{rawScore}</span> /{" "}
                    {rubricMaxTotal} pts
                  </div>
                </div>

                <div className="space-y-3">
                  {assignmentDetail.assignment.rubric.map((criterion) => {
                    const currentMarks = evalRubricScores[criterion.id] ?? 0;
                    return (
                      <div
                        key={criterion.id}
                        className="p-4 rounded-xl bg-surface-container-lowest border border-white/5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <span className="font-semibold text-xs text-on-surface">
                              {criterion.name}
                            </span>
                            <p className="text-[11px] text-on-surface-variant mt-0.5">
                              {criterion.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={criterion.maxMarks}
                              value={currentMarks}
                              onChange={(e) => {
                                const val = Math.min(
                                  criterion.maxMarks,
                                  Math.max(0, Number(e.target.value) || 0)
                                );
                                setEvalRubricScores({
                                  ...evalRubricScores,
                                  [criterion.id]: val,
                                });
                              }}
                              className="w-16 px-2.5 py-1 text-right text-xs font-mono font-semibold rounded-lg bg-surface-container border border-white/10 text-on-surface focus:outline-none focus:border-primary-container"
                            />
                            <span className="text-xs text-on-surface-variant font-mono">
                              / {criterion.maxMarks}
                            </span>
                          </div>
                        </div>

                        {/* Slider bar for smooth input */}
                        <input
                          type="range"
                          min={0}
                          max={criterion.maxMarks}
                          value={currentMarks}
                          onChange={(e) =>
                            setEvalRubricScores({
                              ...evalRubricScores,
                              [criterion.id]: Number(e.target.value),
                            })
                          }
                          className="w-full h-1 bg-surface-container rounded-lg appearance-none cursor-pointer accent-primary-container"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Real-time Score & Penalty Card */}
              <div className="p-4 rounded-xl bg-surface-container-lowest/80 border border-primary-container/20 flex items-center justify-between">
                <div>
                  <div className="text-xs text-on-surface-variant">Computed Final Grade</div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-bold font-mono text-on-surface">
                      {finalScore} / {rubricMaxTotal}
                    </span>
                    <span className="text-sm font-semibold text-primary-container">
                      ({percentage}%)
                    </span>
                    {penaltyPoints > 0 && (
                      <span className="text-xs text-red-400">
                        (-{penaltyPoints} pts late penalty)
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      isPassing
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-red-500/20 text-red-300 border border-red-500/30"
                    }`}
                  >
                    {isPassing ? "PASSED" : "NEEDS IMPROVEMENT"}
                  </span>
                </div>
              </div>

              {/* Qualitative Written Feedback */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-on-surface">
                  Qualitative Feedback & Methodological Review
                </label>
                <textarea
                  rows={3}
                  value={evalFeedback}
                  onChange={(e) => setEvalFeedback(e.target.value)}
                  placeholder="Provide detailed feedback on statistical accuracy, code clarity, and analytical takeaways..."
                  className="w-full p-3 text-xs rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface focus:outline-none focus:border-primary-container"
                />
              </div>

              {/* Key Strengths & Areas for Improvement */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Strengths */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-emerald-400">
                    Key Strengths Identified
                  </label>
                  <div className="flex flex-wrap gap-1.5 min-h-[36px]">
                    {evalStrengths.map((s, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[11px] flex items-center gap-1.5"
                      >
                        <span>✓ {s}</span>
                        <button
                          type="button"
                          onClick={() => setEvalStrengths(evalStrengths.filter((_, i) => i !== idx))}
                          className="hover:text-red-400"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newStrengthInput}
                      onChange={(e) => setNewStrengthInput(e.target.value)}
                      placeholder="Add strength..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-surface-container-lowest border border-white/10 text-on-surface"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newStrengthInput.trim()) {
                          e.preventDefault();
                          setEvalStrengths([...evalStrengths, newStrengthInput.trim()]);
                          setNewStrengthInput("");
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newStrengthInput.trim()) {
                          setEvalStrengths([...evalStrengths, newStrengthInput.trim()]);
                          setNewStrengthInput("");
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-container-highest text-xs font-medium"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Improvements */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-amber-400">
                    Areas for Improvement
                  </label>
                  <div className="flex flex-wrap gap-1.5 min-h-[36px]">
                    {evalImprovements.map((imp, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[11px] flex items-center gap-1.5"
                      >
                        <span>⚠ {imp}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEvalImprovements(evalImprovements.filter((_, i) => i !== idx))
                          }
                          className="hover:text-red-400"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newImprovementInput}
                      onChange={(e) => setNewImprovementInput(e.target.value)}
                      placeholder="Add improvement..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-surface-container-lowest border border-white/10 text-on-surface"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newImprovementInput.trim()) {
                          e.preventDefault();
                          setEvalImprovements([...evalImprovements, newImprovementInput.trim()]);
                          setNewImprovementInput("");
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newImprovementInput.trim()) {
                          setEvalImprovements([...evalImprovements, newImprovementInput.trim()]);
                          setNewImprovementInput("");
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-container-highest text-xs font-medium"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-white/5 bg-surface-container-lowest/50 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleSaveEvaluation(false, true)}
                disabled={evaluatingLoading}
                className="px-3.5 py-2 rounded-xl border border-amber-500/30 text-amber-300 hover:bg-amber-500/10 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Request Resubmission
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSaveEvaluation(true, false)}
                  disabled={evaluatingLoading}
                  className="px-4 py-2 rounded-xl bg-surface-container-highest hover:bg-surface-container-highest/80 text-xs font-semibold text-on-surface transition-colors disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveEvaluation(false, false)}
                  disabled={evaluatingLoading}
                  className="px-5 py-2 rounded-xl bg-primary-container text-black text-xs font-bold hover:opacity-90 transition-opacity shadow-lg shadow-primary-container/20 flex items-center gap-2 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {evaluatingLoading
                    ? "Updating Competency..."
                    : "Finalize & Update Competency Model"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────
          Create Assignment Wizard Modal
      ───────────────────────────────────────────────────────────────────────── */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-3xl max-h-[90vh] bg-surface-container border border-white/10 rounded-2xl flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-surface-container-lowest/70">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary-container/20 text-primary-container flex items-center justify-center">
                  <FileCode className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">Create New Practical Assignment</h3>
                  <p className="text-xs text-on-surface-variant">
                    Define assignment parameters, standard rubrics, and target allocations.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="p-2 rounded-xl hover:bg-surface-container-highest text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              {/* Basic Info */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-on-surface">1. Basic Assignment Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-on-surface font-medium">Assignment Title *</label>
                    <input
                      type="text"
                      required
                      value={createTitle}
                      onChange={(e) => setCreateTitle(e.target.value)}
                      placeholder="e.g. PLFS Urban Unemployment Rate & Sampling Variance Estimation"
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Assignment Code</label>
                    <input
                      type="text"
                      value={createCode}
                      onChange={(e) => setCreateCode(e.target.value)}
                      placeholder="Leave blank for auto-generation (ASG-2026-...)"
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Assignment Type *</label>
                    <select
                      value={createType}
                      onChange={(e) => setCreateType(e.target.value as AssignmentType)}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                    >
                      <option value="STATISTICAL_ANALYSIS">Statistical Analysis</option>
                      <option value="SQL_EXERCISE">SQL Exercise</option>
                      <option value="PYTHON_TASK">Python Task</option>
                      <option value="R_TASK">R Task</option>
                      <option value="DATA_VISUALIZATION">Data Visualization</option>
                      <option value="FIELD_SURVEY">Field Survey</option>
                      <option value="PRACTICAL_EXERCISE">Practical Exercise</option>
                      <option value="CASE_STUDY">Case Study</option>
                      <option value="RESEARCH_ASSIGNMENT">Research Assignment</option>
                      <option value="DOCUMENT_BASED">Document-Based</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Target Competency *</label>
                    <select
                      value={createCompetencyId}
                      onChange={(e) => setCreateCompetencyId(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                    >
                      {competencies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Linked Course (Optional)</label>
                    <select
                      value={createCourseId}
                      onChange={(e) => setCreateCourseId(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                    >
                      <option value="">None / Standalone Assignment</option>
                      {courses.map((crs) => (
                        <option key={crs.id} value={crs.id}>
                          {crs.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Instructions */}
              <div className="space-y-2">
                <label className="text-on-surface font-medium">Instructions & Detailed Problem Statement *</label>
                <textarea
                  rows={4}
                  required
                  value={createInstructions}
                  onChange={(e) => setCreateInstructions(e.target.value)}
                  placeholder="Provide step-by-step instructions, expected deliverables, formulas, and required file formats (.py, .R, .sql, .csv, .pdf)..."
                  className="w-full p-3 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface focus:outline-none"
                />
              </div>

              {/* Parameters & Grading Rules */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-on-surface">2. Grading Parameters & Deadlines</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Max Marks</label>
                    <input
                      type="number"
                      value={createMaxMarks}
                      onChange={(e) => setCreateMaxMarks(Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Passing Marks</label>
                    <input
                      type="number"
                      value={createPassingMarks}
                      onChange={(e) => setCreatePassingMarks(Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Start Date</label>
                    <input
                      type="date"
                      value={createStartDate}
                      onChange={(e) => setCreateStartDate(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Deadline</label>
                    <input
                      type="date"
                      value={createDeadline}
                      onChange={(e) => setCreateDeadline(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createLateAllowed}
                      onChange={(e) => setCreateLateAllowed(e.target.checked)}
                      className="rounded accent-primary-container"
                    />
                    <span className="text-on-surface">Allow Late Submissions</span>
                  </label>
                  {createLateAllowed && (
                    <div className="space-y-1">
                      <label className="text-on-surface font-medium">Late Penalty (% / day)</label>
                      <input
                        type="number"
                        value={createLatePenalty}
                        onChange={(e) => setCreateLatePenalty(Number(e.target.value))}
                        className="w-full p-2 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface font-mono text-xs"
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Max Attempts</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={createMaxAttempts}
                      onChange={(e) => setCreateMaxAttempts(Number(e.target.value))}
                      className="w-full p-2 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Initial Status</label>
                    <select
                      value={createStatus}
                      onChange={(e) => setCreateStatus(e.target.value as AssignmentStatus)}
                      className="w-full p-2 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface text-xs"
                    >
                      <option value="ACTIVE">Publish (Active)</option>
                      <option value="DRAFT">Save as Draft</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Rubric Builder */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-sm text-on-surface">3. Evaluation Rubric Criteria</h4>
                  <button
                    type="button"
                    onClick={() =>
                      setCreateRubric([
                        ...createRubric,
                        { name: "New Criterion", description: "Assessment criterion details", maxMarks: 20 },
                      ])
                    }
                    className="text-xs text-primary-container hover:underline"
                  >
                    + Add Criterion
                  </button>
                </div>

                <div className="space-y-2">
                  {createRubric.map((r, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-surface-container-lowest border border-white/5 flex items-center gap-3"
                    >
                      <div className="flex-1 space-y-1">
                        <input
                          type="text"
                          value={r.name}
                          onChange={(e) => {
                            const updated = [...createRubric];
                            updated[idx].name = e.target.value;
                            setCreateRubric(updated);
                          }}
                          placeholder="Criterion Name"
                          className="w-full p-1.5 rounded-lg bg-surface-container border border-white/10 text-on-surface font-semibold text-xs"
                        />
                        <input
                          type="text"
                          value={r.description}
                          onChange={(e) => {
                            const updated = [...createRubric];
                            updated[idx].description = e.target.value;
                            setCreateRubric(updated);
                          }}
                          placeholder="Description of expected performance"
                          className="w-full p-1.5 rounded-lg bg-surface-container border border-white/10 text-on-surface-variant text-[11px]"
                        />
                      </div>
                      <div className="w-20">
                        <input
                          type="number"
                          value={r.maxMarks}
                          onChange={(e) => {
                            const updated = [...createRubric];
                            updated[idx].maxMarks = Number(e.target.value) || 0;
                            setCreateRubric(updated);
                          }}
                          className="w-full p-2 text-right rounded-lg bg-surface-container border border-white/10 text-on-surface font-mono font-semibold text-xs"
                        />
                      </div>
                      {createRubric.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setCreateRubric(createRubric.filter((_, i) => i !== idx))}
                          className="p-1.5 text-on-surface-variant hover:text-red-400"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Target Allocation */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm text-on-surface">4. Allocation & Target Officers</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">Target Cohort (Optional)</label>
                    <select
                      value={createCohortId}
                      onChange={(e) => setCreateCohortId(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                    >
                      <option value="">No Batch / Select Individual Officers</option>
                      {cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-on-surface font-medium">
                      Select Individual Officers ({createTargetLearners.length} selected)
                    </label>
                    <div className="max-h-36 overflow-y-auto p-2 rounded-xl bg-surface-container-lowest border border-white/10 space-y-1">
                      {employees.map((emp) => {
                        const isChecked = createTargetLearners.includes(emp.id);
                        return (
                          <label
                            key={emp.id}
                            className="flex items-center gap-2 p-1.5 rounded hover:bg-surface-container-highest cursor-pointer text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setCreateTargetLearners([...createTargetLearners, emp.id]);
                                } else {
                                  setCreateTargetLearners(
                                    createTargetLearners.filter((id) => id !== emp.id)
                                  );
                                }
                              }}
                              className="rounded accent-primary-container"
                            />
                            <span>{emp.name}</span>
                            <span className="text-[10px] text-on-surface-variant">
                              ({emp.designation})
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-white/5 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container-highest text-on-surface text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCreate}
                  className="px-5 py-2 rounded-xl bg-primary-container text-black text-xs font-bold hover:opacity-90 transition-opacity shadow-lg shadow-primary-container/20 disabled:opacity-50"
                >
                  {isSubmittingCreate ? "Creating..." : "Save & Publish Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────
          Quick Allocate Modal
      ───────────────────────────────────────────────────────────────────────── */}
      {allocatingAssignment && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-md bg-surface-container border border-white/10 rounded-2xl flex flex-col shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface">Allocate Assignment</h3>
                <p className="text-xs text-on-surface-variant">{allocatingAssignment.title}</p>
              </div>
              <button
                onClick={() => setAllocatingAssignment(null)}
                className="p-1.5 rounded-lg hover:bg-surface-container-highest text-on-surface-variant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAllocateSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-on-surface font-medium">Allocate to Entire Cohort</label>
                <select
                  value={allocCohortId}
                  onChange={(e) => setAllocCohortId(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-white/10 text-on-surface"
                >
                  <option value="">None / Specific Officers only</option>
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-on-surface font-medium">
                  Or Select Individual Officers ({allocLearnerIds.length})
                </label>
                <div className="max-h-48 overflow-y-auto p-2 rounded-xl bg-surface-container-lowest border border-white/10 space-y-1">
                  {employees.map((emp) => {
                    const isChecked = allocLearnerIds.includes(emp.id);
                    return (
                      <label
                        key={emp.id}
                        className="flex items-center gap-2 p-1.5 rounded hover:bg-surface-container-highest cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAllocLearnerIds([...allocLearnerIds, emp.id]);
                            } else {
                              setAllocLearnerIds(allocLearnerIds.filter((id) => id !== emp.id));
                            }
                          }}
                          className="rounded accent-primary-container"
                        />
                        <span>{emp.name}</span>
                        <span className="text-[10px] text-on-surface-variant">
                          ({emp.designation})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAllocatingAssignment(null)}
                  className="px-3.5 py-2 rounded-xl bg-surface-container-highest text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAllocatingLoading || (!allocCohortId && allocLearnerIds.length === 0)}
                  className="px-4 py-2 rounded-xl bg-primary-container text-black text-xs font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {isAllocatingLoading ? "Allocating..." : "Confirm Allocation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
