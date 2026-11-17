"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  BookOpen,
  Plus,
  Search,
  FileText,
  Layers,
  Award,
  ExternalLink,
  CheckCircle2,
  SlidersHorizontal,
  ArrowRight,
  X,
  Users,
  Eye,
  Archive,
  Upload,
  Check,
} from "lucide-react";

interface CourseItem {
  id: string;
  title: string;
  description: string;
  provider: string;
  difficulty: string;
  durationHours: number;
  sourceUrl?: string;
  status?: string;
  enrolledCount?: number;
  completedCount?: number;
}

interface MapItem {
  courseId: string;
  competencyId: string;
  competencyName: string;
}

interface DocItem {
  id: string;
  title: string;
  mimeType?: string;
  status?: string;
}

interface TrainerCoursesViewProps {
  courses: CourseItem[];
  maps: MapItem[];
  documents: DocItem[];
  query: string;
}

export function TrainerCoursesView({
  courses: initialCourses,
  maps,
  documents: initialDocs,
  query: initialQuery,
}: TrainerCoursesViewProps) {
  const { t, tEntity } = useTranslation();

  const [courses, setCourses] = useState<CourseItem[]>(initialCourses);
  const [documents, setDocuments] = useState<DocItem[]>(initialDocs);
  const [searchTerm, setSearchTerm] = useState(initialQuery || "");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED">("ALL");
  const [providerFilter, setProviderFilter] = useState<string>("ALL");

  // Modal states
  const [createCourseOpen, setCreateCourseOpen] = useState(false);
  const [uploadDocOpen, setUploadDocOpen] = useState(false);
  const [enrolledLearnersModal, setEnrolledLearnersModal] = useState<{ course: CourseItem; learners: any[] } | null>(null);
  const [loadingLearners, setLoadingLearners] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form states
  const [newCourse, setNewCourse] = useState({
    title: "",
    description: "",
    provider: "nssta",
    difficulty: "intermediate",
    durationHours: 8,
    deliveryMode: "blended",
    learningBucket: "DIGITAL_70",
    sourceUrl: "",
  });
  const [creating, setCreating] = useState(false);

  const [newDoc, setNewDoc] = useState({
    title: "",
    mimeType: "application/pdf",
  });

  // Filtered courses
  const filteredCourses = courses.filter((c) => {
    const matchesSearch =
      !searchTerm ||
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "PUBLISHED" && (!c.status || c.status === "published" || c.status === "open")) ||
      (statusFilter === "DRAFT" && c.status === "draft") ||
      (statusFilter === "ARCHIVED" && (c.status === "archived" || c.status === "closed"));

    const matchesProvider = providerFilter === "ALL" || c.provider.toLowerCase() === providerFilter.toLowerCase();

    return matchesSearch && matchesStatus && matchesProvider;
  });

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/trainer/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCourse),
      });

      if (res.ok) {
        const data = await res.json();
        setCourses((prev) => [data.course, ...prev]);
        setCreateCourseOpen(false);
        setToastMessage(`Course "${newCourse.title}" created successfully!`);
        setNewCourse({
          title: "",
          description: "",
          provider: "nssta",
          difficulty: "intermediate",
          durationHours: 8,
          deliveryMode: "blended",
          learningBucket: "DIGITAL_70",
          sourceUrl: "",
        });
      }
    } catch {
      setToastMessage("Failed to create course.");
    } finally {
      setCreating(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  async function handleToggleCourseStatus(courseId: string, newStatus: string) {
    try {
      const res = await fetch(`/api/trainer/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, availability: newStatus === "archived" ? "closed" : "open" }),
      });
      if (res.ok) {
        setCourses((prev) =>
          prev.map((c) => (c.id === courseId ? { ...c, status: newStatus } : c))
        );
        setToastMessage(`Course status updated to ${newStatus}.`);
      }
    } catch {
      setToastMessage("Failed to update course status.");
    } finally {
      setTimeout(() => setToastMessage(null), 3000);
    }
  }

  async function handleViewLearners(course: CourseItem) {
    setLoadingLearners(true);
    try {
      const res = await fetch(`/api/trainer/courses/${course.id}/learners`);
      if (res.ok) {
        const data = await res.json();
        setEnrolledLearnersModal({ course, learners: data.learners || [] });
      }
    } catch {
      setEnrolledLearnersModal({ course, learners: [] });
    } finally {
      setLoadingLearners(false);
    }
  }

  function handleUploadDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!newDoc.title) return;

    const docItem: DocItem = {
      id: `doc-${Date.now().toString(36)}`,
      title: newDoc.title,
      mimeType: newDoc.mimeType,
      status: "indexed",
    };
    setDocuments((prev) => [docItem, ...prev]);
    setUploadDocOpen(false);
    setToastMessage(`Document "${newDoc.title}" indexed into MoSPI RAG repository.`);
    setNewDoc({ title: "", mimeType: "application/pdf" });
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-xs text-primary-container">
            <BookOpen className="w-3.5 h-3.5" />
            {t("trainer.curriculumBadge", "CURRICULUM MANAGEMENT & RAG REPOSITORY")}
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
            {t("trainer.coursesTitle", "Course Catalog & Management")}
          </h1>
          <p className="text-on-surface-variant text-base max-w-2xl leading-relaxed">
            {t(
              "trainer.coursesSubtitle",
              "Curate statistical training modules, map competencies to official DoPT standards, track cohort enrollment, and index official manuals for AI RAG retrieval."
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/courses"
            className="glow-button-secondary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold"
          >
            <Layers className="w-4 h-4" />
            {t("trainer.publicView", "Public View")}
          </Link>
          <button
            type="button"
            onClick={() => setCreateCourseOpen(true)}
            className="glow-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow-lg"
          >
            <Plus className="w-4 h-4" />
            {t("trainer.addNewCourse", "Add New Course")}
          </button>
        </div>
      </header>

      {/* Filter and Search Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search courses, IDs, keywords..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-container-high/60 border border-outline-variant/40 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
          {/* Status Tabs */}
          <div className="flex items-center rounded-xl bg-surface-container-high p-1 border border-outline-variant/30 text-xs">
            {(["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-label-caps uppercase transition-colors ${
                  statusFilter === st ? "bg-primary text-black font-bold shadow" : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Provider Filter */}
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="rounded-xl bg-surface-container-high border border-outline-variant/30 px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="ALL">All Providers</option>
            <option value="nssta">NSSTA</option>
            <option value="igot">iGOT Karmayogi</option>
            <option value="internal">Internal Ministry</option>
          </select>
        </div>
      </div>

      {/* Course Grid Section */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-on-surface">
              {t("trainer.mappedCourses", "Curated Courses")} ({filteredCourses.length})
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Modules actively mapped to official DoPT statistical competencies
            </p>
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="glass-panel p-12 rounded-3xl border border-outline-variant/30 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-on-surface-variant/60 mx-auto" />
            <h4 className="font-display text-base font-bold text-on-surface">No courses match the active filters</h4>
            <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
              Try adjusting your search criteria or clear the filters.
            </p>
            <button
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("ALL");
                setProviderFilter("ALL");
              }}
              className="glow-button inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black mt-2"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {filteredCourses.map((course) => {
              const mappedCompetencies = maps
                .filter((m) => m.courseId === course.id)
                .map((m) => m.competencyName)
                .filter(Boolean);

              const isIgot = course.provider.toLowerCase() === "igot";
              const isArchived = course.status === "archived" || course.status === "closed";

              return (
                <div
                  key={course.id}
                  className={`glass-panel glass-panel-interactive p-6 rounded-3xl border flex flex-col justify-between space-y-4 transition-all ${
                    isArchived
                      ? "border-outline-variant/20 opacity-70"
                      : "border-outline-variant/30 hover:border-primary-container/40"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[10px] font-label-caps uppercase font-bold tracking-wider ${
                            isIgot
                              ? "bg-secondary-container/10 text-secondary-fixed-dim border border-secondary-container/30"
                              : "bg-tertiary-container/10 text-tertiary-fixed-dim border border-tertiary-container/30"
                          }`}
                        >
                          {course.provider.toUpperCase()}
                        </span>
                        {course.status && (
                          <span className="text-[10px] font-label-caps uppercase px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant">
                            {course.status}
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-label-caps text-on-surface-variant px-2.5 py-0.5 rounded-md bg-surface-container-high">
                        {tEntity(course.difficulty)} · {course.durationHours}h
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-lg font-bold text-on-surface leading-snug">
                        {tEntity(course.title)}
                      </h3>
                      <p className="mt-2 text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
                        {course.description}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-outline-variant/20">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-label-caps text-on-surface-variant uppercase tracking-wider block">
                        {t("trainer.mappedCompetencies", "Mapped Competencies")}:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {mappedCompetencies.length === 0 ? (
                          <span className="text-xs text-on-surface-variant/60">—</span>
                        ) : (
                          mappedCompetencies.map((name) => (
                            <span
                              key={name}
                              className="px-2 py-0.5 rounded-md bg-primary-container/10 text-primary-fixed-dim text-[10px] font-label-caps"
                            >
                              {tEntity(name)}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 text-xs border-t border-outline-variant/10">
                      <button
                        onClick={() => handleViewLearners(course)}
                        className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant hover:text-primary transition-colors font-medium"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Enrolled Officers</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {isArchived ? (
                          <button
                            onClick={() => handleToggleCourseStatus(course.id, "published")}
                            className="px-2.5 py-1 rounded-lg text-xs font-label-caps text-emerald-400 hover:bg-emerald-500/10 border border-emerald-500/20"
                          >
                            Publish
                          </button>
                        ) : (
                          <button
                            onClick={() => handleToggleCourseStatus(course.id, "archived")}
                            className="px-2.5 py-1 rounded-lg text-xs font-label-caps text-on-surface-variant hover:bg-rose-500/10 hover:text-rose-400"
                            title="Archive course"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <Link
                          href={`/learner/courses/${course.id}`}
                          className="glow-button-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold"
                        >
                          Curriculum
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Indexed RAG Documents Section (Enhanced) */}
      <section className="glass-panel p-6 md:p-8 rounded-3xl border border-outline-variant/30 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-outline-variant/20">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              <h2 className="font-display text-xl font-bold text-on-surface">
                {t("trainer.ragTitle", "Indexed Training Materials (MoSPI RAG Knowledge Base)")}
              </h2>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Official PDF guidelines, NSSTA manuals, and MoSPI statistical standards indexed for AI Tutor and Quiz generation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUploadDocOpen(true)}
            className="glow-button inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow"
          >
            <Upload className="w-3.5 h-3.5" />
            {t("trainer.uploadDocument", "Index Document")}
          </button>
        </div>

        <div className="divide-y divide-outline-variant/15">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/5 px-4 -mx-4 rounded-xl transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-on-surface">{tEntity(doc.title)}</p>
                  <p className="text-xs text-on-surface-variant font-mono mt-0.5">
                    {doc.mimeType || "application/pdf"} · ID: {doc.id}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-auto">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-label-caps uppercase font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  {t("trainer.indexed", doc.status || "Indexed")}
                </span>
                <span className="px-3 py-1 rounded-lg border border-outline-variant/40 text-xs font-label-caps text-on-surface-variant">
                  ChromaDB Collection: mospi-kb
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* ADD COURSE MODAL (Phase 6) */}
      {/* ====================================================================== */}
      {createCourseOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div className="flex items-center gap-2.5">
                <Plus className="w-5 h-5 text-primary" />
                <h3 className="font-display text-lg font-bold text-on-surface">Add New Statistical Course</h3>
              </div>
              <button
                onClick={() => setCreateCourseOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Course Title
                </label>
                <input
                  required
                  value={newCourse.title}
                  onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                  placeholder="e.g. Advanced Multi-Stage Sampling in NSS 80th Round"
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={newCourse.description}
                  onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                  placeholder="Course objectives, curriculum summary, target officer cadre..."
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Provider
                  </label>
                  <select
                    value={newCourse.provider}
                    onChange={(e) => setNewCourse({ ...newCourse, provider: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="nssta">NSSTA</option>
                    <option value="igot">iGOT</option>
                    <option value="internal">Internal</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Difficulty
                  </label>
                  <select
                    value={newCourse.difficulty}
                    onChange={(e) => setNewCourse({ ...newCourse, difficulty: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Duration (Hours)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={newCourse.durationHours}
                    onChange={(e) => setNewCourse({ ...newCourse, durationHours: Number(e.target.value) })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Reference Source / Portal URL
                </label>
                <input
                  type="url"
                  value={newCourse.sourceUrl}
                  onChange={(e) => setNewCourse({ ...newCourse, sourceUrl: e.target.value })}
                  placeholder="https://nssta.gov.in/courses/sample-design"
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setCreateCourseOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {creating ? "Publishing..." : "Publish Course to Catalog"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* ENROLLED LEARNERS MODAL (Phase 6) */}
      {/* ====================================================================== */}
      {enrolledLearnersModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-2xl rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div>
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Enrolled Officers & Progression
                </h3>
                <p className="text-xs text-on-surface-variant truncate max-w-md">
                  {enrolledLearnersModal.course.title}
                </p>
              </div>
              <button
                onClick={() => setEnrolledLearnersModal(null)}
                className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingLearners ? (
              <div className="py-12 text-center text-xs text-on-surface-variant">Loading enrolled officers...</div>
            ) : enrolledLearnersModal.learners.length === 0 ? (
              <div className="py-8 text-center text-xs text-on-surface-variant">
                No officers currently enrolled in this module.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-80 custom-scrollbar">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-outline-variant/20 text-on-surface-variant font-label-caps uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Officer Name</th>
                      <th className="py-2.5 px-3">Department</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Learning Hours</th>
                      <th className="py-2.5 px-3">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/15">
                    {enrolledLearnersModal.learners.map((lrn) => (
                      <tr key={lrn.enrollmentId} className="hover:bg-white/5">
                        <td className="py-3 px-3 font-semibold text-on-surface">{lrn.name}</td>
                        <td className="py-3 px-3 text-on-surface-variant">{lrn.department}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-label-caps uppercase font-bold border ${
                              lrn.status === "completed"
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                : "bg-primary-container/10 text-primary-container border-primary-container/30"
                            }`}
                          >
                            {lrn.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-on-surface">{lrn.learningHours}h</td>
                        <td className="py-3 px-3 font-mono text-primary font-bold">{lrn.completionPercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* INDEX DOCUMENT MODAL */}
      {/* ====================================================================== */}
      {uploadDocOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6 border border-outline-variant/40 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-base font-bold text-on-surface">Index Material for MoSPI RAG</h3>
              <button onClick={() => setUploadDocOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadDoc} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Document / Guideline Title
                </label>
                <input
                  required
                  value={newDoc.title}
                  onChange={(e) => setNewDoc({ ...newDoc, title: e.target.value })}
                  placeholder="e.g. MoSPI National Accounts SNA-2008 Handbook"
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Format Type
                </label>
                <select
                  value={newDoc.mimeType}
                  onChange={(e) => setNewDoc({ ...newDoc, mimeType: e.target.value })}
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="application/pdf">Official PDF Guideline / Standard</option>
                  <option value="text/markdown">Markdown Training Notes</option>
                  <option value="application/json">Dataset Dictionary Spec</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setUploadDocOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  Index in ChromaDB
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
