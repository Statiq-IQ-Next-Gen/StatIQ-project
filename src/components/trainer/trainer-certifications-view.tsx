"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useTranslation } from "@/components/language/language-provider";
import {
  Award,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  Search,
  Filter,
  Plus,
  X,
  ChevronRight,
  TrendingUp,
  Download,
  CheckCircle,
  AlertCircle,
  Briefcase,
  RefreshCw,
  Sparkles,
  BarChart3,
  Layers,
  ArrowRight,
  UserCheck,
  UserX,
  FileCheck,
  Building,
  GraduationCap,
  Eye,
  ExternalLink,
  ShieldAlert,
  Send,
} from "lucide-react";
import type {
  Cohort,
  Course,
  Employee,
  Certificate,
  CertificateTemplate,
  CertificateEligibilityRule,
  CertificateApprovalLog,
  CertificateVerificationLog,
  ComplianceRecord,
  CertificateStatus,
  CertificateType,
  EligibilityVerificationResult,
} from "@/types/domain";

interface TrainerCertificationsViewProps {
  initialSummary: any;
  initialCertificates: Certificate[];
  initialCompliance: ComplianceRecord[];
  initialTemplates: CertificateTemplate[];
  initialRules: CertificateEligibilityRule[];
  initialApprovalHistory: CertificateApprovalLog[];
  initialVerificationLogs: CertificateVerificationLog[];
  cohorts: Cohort[];
  courses: Course[];
  employees: Employee[];
  trainerName: string;
  trainerId: string;
}

export function TrainerCertificationsView({
  initialSummary,
  initialCertificates,
  initialCompliance,
  initialTemplates,
  initialRules,
  initialApprovalHistory,
  initialVerificationLogs,
  cohorts,
  courses,
  employees,
  trainerName,
  trainerId,
}: TrainerCertificationsViewProps) {
  const { t } = useTranslation();

  // State
  const [activeTab, setActiveTab] = useState<
    "overview" | "certificates" | "eligibility" | "compliance" | "expiring" | "audit"
  >("overview");
  const [certificates, setCertificates] = useState<Certificate[]>(initialCertificates);
  const [complianceList, setComplianceList] = useState<ComplianceRecord[]>(initialCompliance);
  const [approvalHistory, setApprovalHistory] = useState<CertificateApprovalLog[]>(initialApprovalHistory);
  const [summary, setSummary] = useState(initialSummary);

  // Filters
  const [selectedCohort, setSelectedCohort] = useState<string>("ALL");
  const [selectedCourse, setSelectedCourse] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modals
  const [showGenerateModal, setShowGenerateModal] = useState<boolean>(false);
  const [bulkMode, setBulkMode] = useState<boolean>(false);
  const [selectedCertForPreview, setSelectedCertForPreview] = useState<Certificate | null>(null);
  const [selectedCertForAction, setSelectedCertForAction] = useState<Certificate | null>(null);
  const [actionDecision, setActionDecision] = useState<CertificateStatus>("APPROVED");
  const [actionReason, setActionReason] = useState<string>("");

  // Eligibility Checker State
  const [checkEmployeeId, setCheckEmployeeId] = useState<string>(employees[0]?.id || "");
  const [checkCourseId, setCheckCourseId] = useState<string>(courses[0]?.id || "");
  const [checkCohortId, setCheckCohortId] = useState<string>(cohorts[0]?.id || "");
  const [eligibilityResult, setEligibilityResult] = useState<EligibilityVerificationResult | null>(null);
  const [checkingEligibility, setCheckingEligibility] = useState<boolean>(false);

  // Form State for Single Generation
  const [formEmployeeId, setFormEmployeeId] = useState<string>(employees[0]?.id || "");
  const [formCourseId, setFormCourseId] = useState<string>(courses[0]?.id || "");
  const [formCohortId, setFormCohortId] = useState<string>(cohorts[0]?.id || "");
  const [formTemplateId, setFormTemplateId] = useState<string>("tmpl-mospi-standard");
  const [formAllowOverride, setFormAllowOverride] = useState<boolean>(false);
  const [formOverrideReason, setFormOverrideReason] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filtered Certificates
  const filteredCertificates = useMemo(() => {
    return certificates.filter((c) => {
      if (selectedCohort !== "ALL" && c.cohortId !== selectedCohort) return false;
      if (selectedCourse !== "ALL" && c.courseId !== selectedCourse) return false;
      if (selectedStatus !== "ALL" && c.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const match =
          c.certificateNumber.toLowerCase().includes(query) ||
          c.learnerName.toLowerCase().includes(query) ||
          c.title.toLowerCase().includes(query) ||
          c.verificationReference.toLowerCase().includes(query) ||
          (c.courseTitle && c.courseTitle.toLowerCase().includes(query));
        if (!match) return false;
      }
      return true;
    });
  }, [certificates, selectedCohort, selectedCourse, selectedStatus, searchQuery]);

  // Expiring Certificates Filter (next 60 days or already expired)
  const expiringCertificates = useMemo(() => {
    const now = Date.now();
    const threshold = now + 60 * 86400000;
    return certificates.filter((c) => {
      if (c.status === "EXPIRED") return true;
      if (c.expiryDate) {
        const exp = new Date(c.expiryDate).getTime();
        return exp <= threshold && c.status === "ISSUED";
      }
      return false;
    });
  }, [certificates]);

  // Run live eligibility check
  const handleRunEligibilityCheck = async (empId = checkEmployeeId, crsId = checkCourseId, cohId = checkCohortId) => {
    if (!empId) return;
    setCheckingEligibility(true);
    setEligibilityResult(null);
    try {
      const res = await fetch(
        `/api/trainer/certifications/eligibility?employeeId=${encodeURIComponent(empId)}&courseId=${encodeURIComponent(
          crsId
        )}&cohortId=${encodeURIComponent(cohId)}`
      );
      if (res.ok) {
        const data = await res.json();
        setEligibilityResult(data);
      } else {
        const err = await res.json();
        setFeedbackMessage({ type: "error", text: err.error || "Eligibility check failed" });
      }
    } catch {
      setFeedbackMessage({ type: "error", text: "Network error checking eligibility" });
    } finally {
      setCheckingEligibility(false);
    }
  };

  // Generate certificate
  const handleGenerateCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedbackMessage(null);

    try {
      if (bulkMode) {
        const res = await fetch("/api/trainer/certifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bulk: true,
            cohortId: formCohortId,
            courseId: formCourseId,
            templateId: formTemplateId,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setFeedbackMessage({
            type: "success",
            text: `Bulk generation finished: ${data.generated.length} certificates issued. ${data.skipped.length} ineligible candidates skipped.`,
          });
          // Refresh certificates list
          const refRes = await fetch("/api/trainer/certifications");
          if (refRes.ok) {
            const refData = await refRes.json();
            setCertificates(refData.certificates || []);
          }
          setShowGenerateModal(false);
        } else {
          setFeedbackMessage({ type: "error", text: data.error || "Bulk generation failed" });
        }
      } else {
        const res = await fetch("/api/trainer/certifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: formEmployeeId,
            courseId: formCourseId,
            cohortId: formCohortId,
            templateId: formTemplateId,
            allowOverride: formAllowOverride,
            overrideReason: formOverrideReason,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setFeedbackMessage({
            type: "success",
            text: `Certificate ${data.certificateNumber} successfully generated for ${data.learnerName}!`,
          });
          setCertificates((prev) => [data, ...prev]);
          setShowGenerateModal(false);
        } else {
          setFeedbackMessage({ type: "error", text: data.error || "Failed to generate certificate" });
        }
      }
    } catch {
      setFeedbackMessage({ type: "error", text: "Error during certificate generation" });
    } finally {
      setSubmitting(false);
    }
  };

  // Action review (Approve / Reject / Revoke)
  const handleReviewAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCertForAction) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/trainer/certifications/${selectedCertForAction.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision: actionDecision,
          reason: actionReason,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCertificates((prev) => prev.map((c) => (c.id === data.id ? data : c)));
        setFeedbackMessage({
          type: "success",
          text: `Certificate ${data.certificateNumber} status updated to ${data.status}.`,
        });
        setSelectedCertForAction(null);
        setActionReason("");
      } else {
        setFeedbackMessage({ type: "error", text: data.error || "Action failed" });
      }
    } catch {
      setFeedbackMessage({ type: "error", text: "Network error updating certificate" });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: CertificateStatus) => {
    switch (status) {
      case "ISSUED":
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle className="w-3.5 h-3.5" />
            {status}
          </span>
        );
      case "PENDING_APPROVAL":
      case "ELIGIBILITY_VERIFIED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock className="w-3.5 h-3.5" />
            {status.replace("_", " ")}
          </span>
        );
      case "EXPIRED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-500/15 text-orange-400 border border-orange-500/30">
            <AlertTriangle className="w-3.5 h-3.5" />
            EXPIRED
          </span>
        );
      case "REVOKED":
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <ShieldAlert className="w-3.5 h-3.5" />
            {status}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/30">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-[1600px] mx-auto text-on-surface">
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-primary-container/20 text-primary-container border border-primary-container/30 uppercase tracking-wider">
              Phase 6 · MoSPI & NSSTA Standards
            </span>
            <span className="text-xs text-on-surface-variant font-mono">
              National Accreditation Hub
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold font-display tracking-tight text-white flex items-center gap-3">
            <Award className="w-8 h-8 text-primary-container" />
            Certification & Compliance Management
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Authoritative credential issuance, tamper-evident verification, centralized eligibility audits, and regulatory compliance tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => {
              setBulkMode(false);
              setShowGenerateModal(true);
            }}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary-container text-black hover:bg-primary-container/90 transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(57,255,20,0.2)]"
          >
            <Plus className="w-4 h-4" />
            Generate Certificate
          </button>
          <button
            onClick={() => {
              setBulkMode(true);
              setShowGenerateModal(true);
            }}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15 text-white transition-all flex items-center gap-2 border border-white/10"
          >
            <Sparkles className="w-4 h-4 text-primary-container" />
            Bulk Cohort Issue
          </button>
          <a
            href="/api/trainer/certifications/export"
            download
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/5 hover:bg-white/10 text-on-surface-variant hover:text-white transition-all flex items-center gap-2 border border-white/5"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Notifications / Feedback Toast */}
      {feedbackMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between transition-all ${
            feedbackMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          <div className="flex items-center gap-3">
            {feedbackMessage.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            )}
            <p className="text-sm font-medium">{feedbackMessage.text}</p>
          </div>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="p-1 hover:bg-white/10 rounded-lg text-on-surface-variant hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="surface rounded-xl p-4 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Total Issued</span>
            <Award className="w-4 h-4 text-primary-container" />
          </div>
          <p className="text-2xl font-bold font-display text-white">
            {summary.totalCertificatesIssued || 0}
          </p>
          <span className="text-[11px] text-emerald-400 mt-1 inline-block">
            Accredited credentials
          </span>
        </div>

        <div className="surface rounded-xl p-4 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Active & Valid</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-display text-emerald-400">
            {summary.activeCertificates || 0}
          </p>
          <span className="text-[11px] text-on-surface-variant mt-1 inline-block">
            Currently valid
          </span>
        </div>

        <div className="surface rounded-xl p-4 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Pending Review</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold font-display text-amber-400">
            {summary.pendingApprovalCertificates || 0}
          </p>
          <span className="text-[11px] text-amber-400/80 mt-1 inline-block">
            Awaiting trainer sign-off
          </span>
        </div>

        <div className="surface rounded-xl p-4 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Expiring (30d)</span>
            <AlertTriangle className="w-4 h-4 text-orange-400" />
          </div>
          <p className="text-2xl font-bold font-display text-orange-400">
            {summary.expiringIn30Days || 0}
          </p>
          <span className="text-[11px] text-orange-400/80 mt-1 inline-block">
            Renewal required
          </span>
        </div>

        <div className="surface rounded-xl p-4 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Eligible Officers</span>
            <UserCheck className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold font-display text-sky-400">
            {summary.eligibleLearnersCount || 0}
          </p>
          <span className="text-[11px] text-sky-400/80 mt-1 inline-block">
            Passed all benchmarks
          </span>
        </div>

        <div className="surface rounded-xl p-4 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Compliance Rate</span>
            <BarChart3 className="w-4 h-4 text-primary-container" />
          </div>
          <p className="text-2xl font-bold font-display text-primary-container">
            {Math.round(
              ((summary.complianceDistribution?.compliant || 1) /
                Math.max(1, (summary.complianceDistribution?.compliant || 1) + (summary.complianceDistribution?.nonCompliant || 0))) *
                100
            )}
            %
          </p>
          <span className="text-[11px] text-on-surface-variant mt-1 inline-block">
            Cadre readiness
          </span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-white/10 overflow-x-auto pb-px">
        {[
          { id: "overview", label: "Dashboard & Insights", icon: BarChart3 },
          { id: "certificates", label: "Certificate Directory", icon: Award },
          { id: "eligibility", label: "Eligibility & Audit Engine", icon: FileCheck },
          { id: "compliance", label: "Compliance Tracking Matrix", icon: ShieldCheck },
          { id: "expiring", label: "Expiring & Renewals", icon: Clock },
          { id: "audit", label: "Audit & Verification Logs", icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition-all border-b-2 ${
                isActive
                  ? "border-primary-container text-primary-container bg-primary-container/5"
                  : "border-transparent text-on-surface-variant hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              {tab.id === "expiring" && expiringCertificates.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/20 text-orange-400">
                  {expiringCertificates.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & DASHBOARD INSIGHTS */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Monthly Issuance Trend */}
            <div className="lg:col-span-2 surface rounded-2xl p-6 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-primary-container" />
                    MoSPI Accreditation & Issuance Trend
                  </h3>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Official credentials issued across preceding 6 calendar months
                  </p>
                </div>
                <span className="text-xs font-mono text-emerald-400 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                  +24% vs baseline
                </span>
              </div>

              <div className="h-48 flex items-end justify-between gap-4 pt-4 px-2">
                {summary.issuanceTrend?.map((item: any, idx: number) => {
                  const maxCount = Math.max(
                    ...summary.issuanceTrend.map((i: any) => i.count || 1),
                    5
                  );
                  const heightPercent = Math.max(15, Math.round((item.count / maxCount) * 100));
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                      <div className="text-xs font-mono font-bold text-primary-container opacity-0 group-hover:opacity-100 transition-opacity">
                        {item.count}
                      </div>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full max-w-[48px] rounded-t-lg bg-gradient-to-t from-primary-container/40 to-primary-container border-t border-x border-primary-container transition-all group-hover:brightness-125"
                      />
                      <span className="text-[11px] text-on-surface-variant font-medium text-center">
                        {item.month}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compliance Health Matrix Breakdown */}
            <div className="surface rounded-2xl p-6 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2 mb-1">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Cadre Compliance Breakdown
                </h3>
                <p className="text-xs text-on-surface-variant mb-4">
                  Multi-factor compliance state of tracked statistical officers
                </p>

                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                      <span className="text-sm font-medium text-white">Fully Compliant</span>
                    </div>
                    <span className="text-sm font-bold text-emerald-400 font-mono">
                      {summary.complianceDistribution?.compliant || 0}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                      <span className="text-sm font-medium text-white">In Progress</span>
                    </div>
                    <span className="text-sm font-bold text-sky-400 font-mono">
                      {summary.complianceDistribution?.inProgress || 0}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      <span className="text-sm font-medium text-white">At Risk / Missing Criteria</span>
                    </div>
                    <span className="text-sm font-bold text-amber-400 font-mono">
                      {summary.complianceDistribution?.atRisk || 0}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                      <span className="text-sm font-medium text-white">Non-Compliant / Remediation</span>
                    </div>
                    <span className="text-sm font-bold text-rose-400 font-mono">
                      {summary.complianceDistribution?.nonCompliant || 0}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setActiveTab("compliance")}
                className="mt-4 w-full py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white transition-all flex items-center justify-center gap-2 border border-white/10"
              >
                Inspect Compliance Matrix
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Cohorts & Courses Certification Progress */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Cohorts */}
            <div className="surface rounded-2xl p-6 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
              <h3 className="text-base font-bold text-white flex items-center gap-2 mb-1">
                <GraduationCap className="w-5 h-5 text-primary-container" />
                Active Cohort Certification Rates
              </h3>
              <p className="text-xs text-on-surface-variant mb-5">
                Proportion of active officers who have achieved certification
              </p>

              <div className="space-y-4">
                {summary.cohortCompletion?.map((coh: any) => (
                  <div key={coh.cohortId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{coh.cohortName}</span>
                      <span className="text-on-surface-variant font-mono">
                        {coh.certifiedCount} / {coh.totalMembers} officers ({coh.completionRate}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                      <div
                        style={{ width: `${coh.completionRate}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-primary-container transition-all"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Issuance & Audit Feed */}
            <div className="surface rounded-2xl p-6 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
              <h3 className="text-base font-bold text-white flex items-center gap-2 mb-1">
                <FileCheck className="w-5 h-5 text-sky-400" />
                Recent Accreditation Activity
              </h3>
              <p className="text-xs text-on-surface-variant mb-4">
                Latest credential issuances, status updates, and faculty sign-offs
              </p>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {summary.recentActivities?.map((act: any) => (
                  <div
                    key={act.id}
                    className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary-container/10 border border-primary-container/20 flex items-center justify-center shrink-0 mt-0.5">
                        <Award className="w-4 h-4 text-primary-container" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white">{act.learnerName}</p>
                        <p className="text-[11px] text-on-surface-variant">{act.title}</p>
                        <span className="text-[10px] font-mono text-on-surface-variant/70 mt-1 inline-block">
                          Ref: {act.certificateNumber}
                        </span>
                      </div>
                    </div>
                    {getStatusBadge(act.status)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CERTIFICATE DIRECTORY */}
      {activeTab === "certificates" && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="surface rounded-2xl p-4 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                <input
                  type="text"
                  placeholder="Search by learner name, cert #, ref code, course..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-black/20 border border-white/10 text-white placeholder:text-on-surface-variant focus:outline-none focus:border-primary-container/50"
                />
              </div>

              <select
                value={selectedCohort}
                onChange={(e) => setSelectedCohort(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-black/20 border border-white/10 text-white focus:outline-none focus:border-primary-container/50"
              >
                <option value="ALL">All Cohorts</option>
                {cohorts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-black/20 border border-white/10 text-white focus:outline-none focus:border-primary-container/50"
              >
                <option value="ALL">All Courses</option>
                {courses.map((crs) => (
                  <option key={crs.id} value={crs.id}>
                    {crs.title}
                  </option>
                ))}
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-black/20 border border-white/10 text-white focus:outline-none focus:border-primary-container/50"
              >
                <option value="ALL">All Statuses</option>
                <option value="ISSUED">ISSUED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="REVOKED">REVOKED</option>
              </select>
            </div>

            <div className="text-xs text-on-surface-variant font-mono">
              Showing {filteredCertificates.length} of {certificates.length} certificates
            </div>
          </div>

          {/* Certificates Table */}
          <div className="surface rounded-2xl border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 border-b border-white/10 font-semibold text-on-surface-variant uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Certificate ID & Ref</th>
                    <th className="py-3 px-4">Learner & Designation</th>
                    <th className="py-3 px-4">Course & Cohort</th>
                    <th className="py-3 px-4">Completion Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredCertificates.map((cert) => (
                    <tr key={cert.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-white">{cert.certificateNumber}</div>
                        <div className="font-mono text-[10px] text-primary-container mt-0.5">
                          {cert.verificationReference}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{cert.learnerName}</div>
                        <div className="text-[11px] text-on-surface-variant">
                          {cert.learnerDesignation || "Statistical Officer"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px]">
                        <div className="text-white truncate font-medium">{cert.courseTitle || cert.title}</div>
                        <div className="text-[11px] text-on-surface-variant truncate">
                          {cert.cohortName || "General Statistical Cadre"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-on-surface-variant font-mono">
                        {cert.completionDate}
                      </td>
                      <td className="py-3.5 px-4">{getStatusBadge(cert.status)}</td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setSelectedCertForPreview(cert)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-on-surface-variant hover:text-white transition-all"
                            title="Preview Certificate"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <a
                            href={`/api/trainer/certifications/${cert.id}/pdf`}
                            download
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-primary-container transition-all"
                            title="Download Signed PDF"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                          <Link
                            href={`/verify/${cert.verificationReference}`}
                            target="_blank"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-sky-400 transition-all"
                            title="Open Public Verification Link"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          {cert.status === "PENDING_APPROVAL" && (
                            <button
                              onClick={() => {
                                setSelectedCertForAction(cert);
                                setActionDecision("APPROVED");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-[11px] font-semibold transition-all ml-1"
                            >
                              Review
                            </button>
                          )}
                          {cert.status === "ISSUED" && (
                            <button
                              onClick={() => {
                                setSelectedCertForAction(cert);
                                setActionDecision("REVOKED");
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-[10px] font-semibold transition-all ml-1"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCertificates.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-on-surface-variant">
                        <Award className="w-8 h-8 mx-auto mb-2 opacity-40 text-primary-container" />
                        <p className="text-sm font-semibold text-white">No certificates match this filter</p>
                        <p className="text-xs mt-1">Adjust filters or generate a new certificate.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ELIGIBILITY & AUDIT ENGINE */}
      {activeTab === "eligibility" && (
        <div className="space-y-6">
          <div className="surface rounded-2xl p-6 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
            <h3 className="text-base font-bold text-white flex items-center gap-2 mb-1">
              <FileCheck className="w-5 h-5 text-primary-container" />
              Centralized Certification Eligibility Engine
            </h3>
            <p className="text-xs text-on-surface-variant mb-6">
              Audit a statistical officer against the 6 rigorous MoSPI / NSSTA accreditation criteria prior to certificate issuance.
            </p>

            {/* Selection Controls */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                  Select Statistical Officer
                </label>
                <select
                  value={checkEmployeeId}
                  onChange={(e) => setCheckEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-black/20 border border-white/10 text-white focus:outline-none focus:border-primary-container/50"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                  Course Curriculum
                </label>
                <select
                  value={checkCourseId}
                  onChange={(e) => setCheckCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-black/20 border border-white/10 text-white focus:outline-none focus:border-primary-container/50"
                >
                  {courses.map((crs) => (
                    <option key={crs.id} value={crs.id}>
                      {crs.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                  Cadre Cohort (Optional)
                </label>
                <select
                  value={checkCohortId}
                  onChange={(e) => setCheckCohortId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-black/20 border border-white/10 text-white focus:outline-none focus:border-primary-container/50"
                >
                  <option value="">None / Standalone</option>
                  {cohorts.map((coh) => (
                    <option key={coh.id} value={coh.id}>
                      {coh.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => handleRunEligibilityCheck()}
                  disabled={checkingEligibility}
                  className="w-full py-2 rounded-xl text-xs font-semibold bg-primary-container text-black hover:bg-primary-container/90 transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(57,255,20,0.15)] disabled:opacity-50"
                >
                  {checkingEligibility ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileCheck className="w-4 h-4" />
                  )}
                  Evaluate Criteria
                </button>
              </div>
            </div>

            {/* Results Display */}
            {eligibilityResult && (
              <div className="space-y-6 pt-4 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      Eligibility Evaluation for {eligibilityResult.learnerName}
                    </h4>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Target Course: {eligibilityResult.courseTitle}
                    </p>
                  </div>
                  <div>
                    {eligibilityResult.status === "ELIGIBLE" ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        ELIGIBLE FOR CERTIFICATION
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" />
                        INELIGIBLE ({eligibilityResult.missingRequirements.length} DEFICIENCIES)
                      </span>
                    )}
                  </div>
                </div>

                {/* 6 Benchmark Criteria Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* 1. Course Enrollment */}
                  <div
                    className={`p-4 rounded-xl border ${
                      eligibilityResult.courseCompleted
                        ? "bg-emerald-500/5 border-emerald-500/20"
                        : "bg-rose-500/5 border-rose-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-white">Course Completion</span>
                      {eligibilityResult.courseCompleted ? (
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400" />
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Requires 100% completed modules and syllabus coverage.
                    </p>
                    <p
                      className={`text-xs font-mono font-bold mt-2 ${
                        eligibilityResult.courseCompleted ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {eligibilityResult.courseCompleted ? "Completed" : "Incomplete / Not Enrolled"}
                    </p>
                  </div>

                  {/* 2. Assessment Score */}
                  <div
                    className={`p-4 rounded-xl border ${
                      eligibilityResult.assessmentPassed
                        ? "bg-emerald-500/5 border-emerald-500/20"
                        : "bg-rose-500/5 border-rose-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-white">Assessment Mastery</span>
                      {eligibilityResult.assessmentPassed ? (
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400" />
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Minimum threshold: {eligibilityResult.requiredAssessmentScore}%
                    </p>
                    <p
                      className={`text-xs font-mono font-bold mt-2 ${
                        eligibilityResult.assessmentPassed ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      Achieved: {eligibilityResult.highestAssessmentScore}%
                    </p>
                  </div>

                  {/* 3. Practical Assignments */}
                  <div
                    className={`p-4 rounded-xl border ${
                      eligibilityResult.assignmentsPassed
                        ? "bg-emerald-500/5 border-emerald-500/20"
                        : "bg-rose-500/5 border-rose-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-white">Practical Assignments</span>
                      {eligibilityResult.assignmentsPassed ? (
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400" />
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Mandatory rubric evaluation of statistical assignments.
                    </p>
                    <p
                      className={`text-xs font-mono font-bold mt-2 ${
                        eligibilityResult.assignmentsPassed ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      Completed: {eligibilityResult.assignmentsCompleted} / {eligibilityResult.assignmentsTotal}
                    </p>
                  </div>

                  {/* 4. Attendance Rate */}
                  <div
                    className={`p-4 rounded-xl border ${
                      eligibilityResult.attendancePassed
                        ? "bg-emerald-500/5 border-emerald-500/20"
                        : "bg-rose-500/5 border-rose-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-white">Attendance Threshold</span>
                      {eligibilityResult.attendancePassed ? (
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400" />
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Minimum attendance: {eligibilityResult.requiredAttendancePercent}%
                    </p>
                    <p
                      className={`text-xs font-mono font-bold mt-2 ${
                        eligibilityResult.attendancePassed ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      Recorded: {eligibilityResult.attendancePercent}%
                    </p>
                  </div>

                  {/* 5. Competencies & Interventions */}
                  <div
                    className={`p-4 rounded-xl border ${
                      eligibilityResult.interventionsResolved
                        ? "bg-emerald-500/5 border-emerald-500/20"
                        : "bg-amber-500/5 border-amber-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-white">Remediation Status</span>
                      {eligibilityResult.interventionsResolved ? (
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-400" />
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      No unresolved high-priority remediation plans.
                    </p>
                    <p
                      className={`text-xs font-mono font-bold mt-2 ${
                        eligibilityResult.interventionsResolved ? "text-emerald-400" : "text-amber-400"
                      }`}
                    >
                      {eligibilityResult.interventionsResolved ? "Clear" : "Active Remediation Pending"}
                    </p>
                  </div>

                  {/* 6. Trainer Approval */}
                  <div className="p-4 rounded-xl border bg-primary-container/5 border-primary-container/20">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-white">Faculty Approval Gate</span>
                      <ShieldCheck className="w-4 h-4 text-primary-container" />
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Requires authorized trainer validation before issuance.
                    </p>
                    <p className="text-xs font-mono font-bold mt-2 text-primary-container">
                      Ready for Verification
                    </p>
                  </div>
                </div>

                {/* Missing criteria box or Quick Issue Button */}
                {eligibilityResult.status !== "ELIGIBLE" ? (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                    <h5 className="text-xs font-bold text-amber-300 flex items-center gap-2 mb-2">
                      <AlertTriangle className="w-4 h-4" />
                      Required Action Items Before Certificate Issuance:
                    </h5>
                    <ul className="space-y-1 text-xs text-on-surface-variant list-disc pl-5">
                      {eligibilityResult.missingRequirements.map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                    <div className="mt-4 pt-3 border-t border-amber-500/20 flex items-center justify-between">
                      <span className="text-xs text-amber-200">
                        Faculty Override permitted for documented fieldwork mastery.
                      </span>
                      <button
                        onClick={() => {
                          setFormEmployeeId(checkEmployeeId);
                          setFormCourseId(checkCourseId);
                          setFormCohortId(checkCohortId);
                          setFormAllowOverride(true);
                          setBulkMode(false);
                          setShowGenerateModal(true);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 transition-all border border-amber-500/30"
                      >
                        Proceed with Authorized Override
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-emerald-300">
                        Candidate meets 100% of National Accreditation Standards.
                      </p>
                      <p className="text-[11px] text-on-surface-variant mt-0.5">
                        Click below to generate official certificate with unique tamper-evident reference.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setFormEmployeeId(checkEmployeeId);
                        setFormCourseId(checkCourseId);
                        setFormCohortId(checkCohortId);
                        setFormAllowOverride(false);
                        setBulkMode(false);
                        setShowGenerateModal(true);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-primary-container text-black hover:bg-primary-container/90 transition-all shadow-[0_0_15px_rgba(57,255,20,0.2)]"
                    >
                      Issue Certificate Now
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: COMPLIANCE TRACKING MATRIX */}
      {activeTab === "compliance" && (
        <div className="space-y-6">
          <div className="surface rounded-2xl border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl overflow-hidden">
            <div className="p-5 border-b border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Cadre Compliance Tracking Matrix
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Real-time compliance monitoring across course completions, assessments, attendance, and active credentials.
                </p>
              </div>
              <a
                href="/api/trainer/certifications/export"
                download
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white transition-all flex items-center gap-2 border border-white/10"
              >
                <Download className="w-3.5 h-3.5" />
                Export Compliance Matrix
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 border-b border-white/10 font-semibold text-on-surface-variant uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Officer & Cadre</th>
                    <th className="py-3 px-4">Department / Cohort</th>
                    <th className="py-3 px-4">Curriculum Progress</th>
                    <th className="py-3 px-4">Attendance</th>
                    <th className="py-3 px-4">Assessment Avg</th>
                    <th className="py-3 px-4">Active Credentials</th>
                    <th className="py-3 px-4">Compliance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {complianceList.map((rec) => (
                    <tr key={rec.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{rec.learnerName}</div>
                        <div className="text-[11px] text-on-surface-variant">
                          {rec.learnerDesignation || "Statistical Officer"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-white font-medium">{rec.departmentName}</div>
                        <div className="text-[11px] text-on-surface-variant">{rec.cohortName}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-white/5 overflow-hidden">
                            <div
                              style={{ width: `${rec.courseCompletionRate}%` }}
                              className="h-full rounded-full bg-primary-container"
                            />
                          </div>
                          <span>{rec.courseCompletionRate}%</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-medium">
                        <span className={rec.attendanceRate >= 75 ? "text-emerald-400" : "text-rose-400"}>
                          {rec.attendanceRate}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-medium">
                        <span className={rec.assessmentAverage >= 70 ? "text-emerald-400" : "text-amber-400"}>
                          {rec.assessmentAverage}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-white">
                        {rec.activeCertificatesCount} active
                      </td>
                      <td className="py-3.5 px-4">
                        {(rec.complianceStatus === "COMPLIANT" || rec.status === "COMPLIANT") && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            COMPLIANT
                          </span>
                        )}
                        {(rec.complianceStatus === "NEEDS_ATTENTION" || rec.status === "NEEDS_ATTENTION") && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            NEEDS ATTENTION
                          </span>
                        )}
                        {(rec.complianceStatus === "CRITICAL_NON_COMPLIANCE" || rec.status === "CRITICAL_NON_COMPLIANCE") && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                            CRITICAL NON-COMPLIANCE
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: EXPIRING & RENEWALS */}
      {activeTab === "expiring" && (
        <div className="space-y-6">
          <div className="surface rounded-2xl border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl overflow-hidden">
            <div className="p-5 border-b border-white/10">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-orange-400" />
                Expiring Credentials & Re-certification Pipeline
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Certificates requiring periodic validity renewal to maintain MoSPI cadre compliance.
              </p>
            </div>

            <div className="divide-y divide-white/5">
              {expiringCertificates.map((cert) => (
                <div key={cert.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5 text-orange-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white">{cert.learnerName}</h4>
                        <span className="font-mono text-xs text-on-surface-variant">
                          ({cert.certificateNumber})
                        </span>
                        {getStatusBadge(cert.status)}
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        {cert.courseTitle || cert.title} · {cert.cohortName}
                      </p>
                      <div className="flex items-center gap-4 text-[11px] text-on-surface-variant mt-2 font-mono">
                        <span>Issued: {cert.issueDate ? new Date(cert.issueDate).toLocaleDateString() : "N/A"}</span>
                        <span>
                          Expiry Date:{" "}
                          <strong className="text-orange-400">
                            {cert.expiryDate ? new Date(cert.expiryDate).toLocaleDateString() : "Immediate"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setFormEmployeeId(cert.employeeId);
                        setFormCourseId(cert.courseId || courses[0]?.id || "");
                        setFormCohortId(cert.cohortId || "");
                        setBulkMode(false);
                        setShowGenerateModal(true);
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-primary-container text-black hover:bg-primary-container/90 transition-all flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Issue Renewal
                    </button>
                    <a
                      href={`/api/trainer/certifications/${cert.id}/pdf`}
                      download
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-on-surface-variant hover:text-white transition-all border border-white/5"
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))}
              {expiringCertificates.length === 0 && (
                <div className="p-12 text-center text-on-surface-variant">
                  <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-semibold text-white">All Active Credentials Up to Date</p>
                  <p className="text-xs mt-1">No credentials expiring within the next 60 calendar days.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT & VERIFICATION LOGS */}
      {activeTab === "audit" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Approval History */}
          <div className="surface rounded-2xl border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl p-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-1">
              <ShieldCheck className="w-4 h-4 text-primary-container" />
              Administrative Decision History
            </h3>
            <p className="text-xs text-on-surface-variant mb-4">
              Cryptographically timestamped sign-offs, rejections, and revocations.
            </p>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {approvalHistory.map((log) => (
                <div key={log.id} className="p-3.5 rounded-xl bg-white/5 border border-white/5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{log.actorName}</span>
                    <span className="font-mono text-[10px] text-on-surface-variant">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-on-surface-variant uppercase">{log.actorRole}</span>
                    <span className="text-[10px] text-on-surface-variant">transitioned:</span>
                    <span className="font-mono text-[10px] text-amber-400">{log.previousStatus}</span>
                    <ArrowRight className="w-3 h-3 text-on-surface-variant" />
                    <span className="font-mono text-[10px] text-emerald-400">{log.newStatus}</span>
                  </div>
                  {log.reason && (
                    <p className="text-[11px] text-on-surface-variant/90 italic pt-1 border-t border-white/5">
                      &quot;{log.reason}&quot;
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Public Verification Logs */}
          <div className="surface rounded-2xl border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl p-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-1">
              <ExternalLink className="w-4 h-4 text-sky-400" />
              Public Verification Inquiries
            </h3>
            <p className="text-xs text-on-surface-variant mb-4">
              Public requests made via `/verify/[reference]` for credential validation.
            </p>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {initialVerificationLogs.map((vLog) => (
                <div key={vLog.id} className="p-3.5 rounded-xl bg-white/5 border border-white/5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sky-400">{vLog.verificationReference}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        vLog.result === "VALID"
                          ? "bg-emerald-500/20 text-emerald-400"
                          : vLog.result === "EXPIRED"
                          ? "bg-orange-500/20 text-orange-400"
                          : "bg-rose-500/20 text-rose-400"
                      }`}
                    >
                      {vLog.result}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-on-surface-variant font-mono pt-1">
                    <span>IP: {vLog.ipAddress || "127.0.0.1"}</span>
                    <span>{new Date(vLog.verifiedAt).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: GENERATE / BULK ISSUE CERTIFICATES */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="surface rounded-2xl max-w-lg w-full p-6 border border-white/10 bg-surface-container-lowest shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowGenerateModal(false)}
              className="absolute right-4 top-4 p-1 rounded-lg hover:bg-white/10 text-on-surface-variant hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-primary-container/10 border border-primary-container/20 flex items-center justify-center">
                <Award className="w-5 h-5 text-primary-container" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  {bulkMode ? "Bulk Cohort Certificate Issuance" : "Generate Accredited Certificate"}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {bulkMode
                    ? "Batch issue credentials for eligible cohort candidates"
                    : "Issue signed certificate with tamper-evident reference"}
                </p>
              </div>
            </div>

            <form onSubmit={handleGenerateCertificate} className="space-y-4 text-xs">
              {bulkMode ? (
                <div>
                  <label className="block font-semibold text-white mb-1">Select Cohort</label>
                  <select
                    value={formCohortId}
                    onChange={(e) => setFormCohortId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-white focus:outline-none focus:border-primary-container"
                  >
                    {cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    System will evaluate every learner in this cohort and issue certificates only to those who meet all 6 criteria.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-white mb-1">Select Learner</label>
                  <select
                    value={formEmployeeId}
                    onChange={(e) => setFormEmployeeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-white focus:outline-none focus:border-primary-container"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.designation})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-white mb-1">Curriculum / Course</label>
                <select
                  value={formCourseId}
                  onChange={(e) => setFormCourseId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-white focus:outline-none focus:border-primary-container"
                >
                  {courses.map((crs) => (
                    <option key={crs.id} value={crs.id}>
                      {crs.title}
                    </option>
                  ))}
                </select>
              </div>

              {!bulkMode && (
                <div>
                  <label className="block font-semibold text-white mb-1">Cohort (Optional)</label>
                  <select
                    value={formCohortId}
                    onChange={(e) => setFormCohortId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-white focus:outline-none focus:border-primary-container"
                  >
                    <option value="">None / Standalone Curriculum</option>
                    {cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-white mb-1">Certificate Template</label>
                <select
                  value={formTemplateId}
                  onChange={(e) => setFormTemplateId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-white focus:outline-none focus:border-primary-container"
                >
                  {initialTemplates.map((tmpl) => (
                    <option key={tmpl.id} value={tmpl.id}>
                      {tmpl.name} ({tmpl.type})
                    </option>
                  ))}
                </select>
              </div>

              {!bulkMode && (
                <div className="pt-2 border-t border-white/10">
                  <label className="flex items-center gap-2 cursor-pointer mb-2">
                    <input
                      type="checkbox"
                      checked={formAllowOverride}
                      onChange={(e) => setFormAllowOverride(e.target.checked)}
                      className="rounded border-white/20 text-primary-container focus:ring-0"
                    />
                    <span className="font-semibold text-white">
                      Faculty Authorization Override
                    </span>
                  </label>

                  {formAllowOverride && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                      <label className="block text-amber-300 font-semibold text-[11px]">
                        Mandatory Audit Justification:
                      </label>
                      <textarea
                        rows={2}
                        required
                        placeholder="Detail the practical field demonstration or equivalent justification..."
                        value={formOverrideReason}
                        onChange={(e) => setFormOverrideReason(e.target.value)}
                        className="w-full p-2 text-xs rounded-lg bg-black/40 border border-amber-500/30 text-white focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-primary-container text-black font-bold hover:bg-primary-container/90 shadow-[0_0_20px_rgba(57,255,20,0.2)] disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Award className="w-4 h-4" />
                  )}
                  {bulkMode ? "Run Bulk Issuance" : "Issue Certificate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ACTION REVIEW / APPROVAL / REVOCATION */}
      {selectedCertForAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="surface rounded-2xl max-w-md w-full p-6 border border-white/10 bg-surface-container-lowest shadow-2xl relative">
            <button
              onClick={() => setSelectedCertForAction(null)}
              className="absolute right-4 top-4 p-1 rounded-lg hover:bg-white/10 text-on-surface-variant hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-bold text-white mb-1">
              Review Certificate #{selectedCertForAction.certificateNumber}
            </h3>
            <p className="text-xs text-on-surface-variant mb-4">
              Officer: {selectedCertForAction.learnerName} · Course: {selectedCertForAction.courseTitle}
            </p>

            <form onSubmit={handleReviewAction} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-white mb-1">Select Action</label>
                <select
                  value={actionDecision}
                  onChange={(e) => setActionDecision(e.target.value as CertificateStatus)}
                  className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-white focus:outline-none"
                >
                  <option value="APPROVED">APPROVE & ISSUE</option>
                  <option value="REJECTED">REJECT</option>
                  <option value="REQUIRES_CORRECTION">REQUEST CORRECTION</option>
                  <option value="REVOKED">REVOKE CREDENTIAL</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-white mb-1">
                  Faculty Comments / Justification
                </label>
                <textarea
                  rows={3}
                  required={actionDecision === "REVOKED" || actionDecision === "REJECTED"}
                  placeholder="State clear reasons for audit history..."
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-black/30 border border-white/10 text-white focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCertForAction(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2 rounded-xl font-bold transition-all ${
                    actionDecision === "REVOKED" || actionDecision === "REJECTED"
                      ? "bg-rose-500 text-white hover:bg-rose-600"
                      : "bg-emerald-500 text-white hover:bg-emerald-600"
                  }`}
                >
                  Confirm Status Change
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CERTIFICATE VISUAL PREVIEW */}
      {selectedCertForPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="surface rounded-2xl max-w-4xl w-full p-6 border border-white/10 bg-surface-container-lowest shadow-2xl relative max-h-[95vh] overflow-y-auto">
            <button
              onClick={() => setSelectedCertForPreview(null)}
              className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-white/10 text-on-surface-variant hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-6">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-primary-container" />
                  Certificate Preview · {selectedCertForPreview.certificateNumber}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Tamper-evident Reference: {selectedCertForPreview.verificationReference}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <a
                  href={`/api/trainer/certifications/${selectedCertForPreview.id}/pdf`}
                  download
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-primary-container text-black hover:bg-primary-container/90 transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(57,255,20,0.2)]"
                >
                  <Download className="w-4 h-4" />
                  Download Official PDF
                </a>
              </div>
            </div>

            {/* Visual Certificate Representation */}
            <div className="p-8 md:p-12 rounded-xl bg-stone-900 border-4 border-[#006A4E] text-center relative overflow-hidden shadow-2xl">
              {/* Inner Decorative Border */}
              <div className="absolute inset-2 border-2 border-[#D4AF37] pointer-events-none" />

              {/* Header */}
              <div className="mb-6 relative z-10">
                <p className="text-[11px] font-bold tracking-widest text-[#D4AF37] uppercase font-mono">
                  GOVERNMENT OF INDIA
                </p>
                <h2 className="text-xl md:text-2xl font-bold font-serif text-white tracking-wide mt-1">
                  MINISTRY OF STATISTICS AND PROGRAMME IMPLEMENTATION
                </h2>
                <p className="text-xs text-stone-300 font-serif italic mt-0.5">
                  National Statistical Systems Training Academy (NSSTA)
                </p>
              </div>

              {/* Subtitle */}
              <div className="my-6 relative z-10">
                <span className="text-xs uppercase tracking-widest text-stone-400 font-mono">
                  This is to certify that
                </span>
                <h1 className="text-2xl md:text-3xl font-bold font-serif text-[#D4AF37] mt-2 mb-1">
                  {selectedCertForPreview.learnerName}
                </h1>
                <p className="text-xs text-stone-300 font-medium">
                  {selectedCertForPreview.learnerDesignation || "Statistical Officer"} ·{" "}
                  {selectedCertForPreview.departmentName || "Official Statistics Cadre"}
                </p>
              </div>

              {/* Fulfillment */}
              <div className="max-w-xl mx-auto my-6 text-xs text-stone-300 leading-relaxed font-serif relative z-10">
                has successfully fulfilled all prescribed accreditation requirements, assessments, and practical
                evaluations for the curriculum:
                <h3 className="text-base md:text-lg font-bold text-white font-sans mt-2">
                  {selectedCertForPreview.courseTitle || selectedCertForPreview.title}
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Cohort: {selectedCertForPreview.cohortName || "National Statistical Cadre"} · Duration:{" "}
                  {selectedCertForPreview.trainingDuration || "30 Hours"}
                </p>
              </div>

              {/* Footer Details */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-8 border-t border-stone-800 text-left text-xs font-mono relative z-10">
                <div>
                  <span className="text-[10px] text-stone-400 block">Certificate No:</span>
                  <span className="font-bold text-white">{selectedCertForPreview.certificateNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Date of Completion:</span>
                  <span className="font-bold text-stone-300">{selectedCertForPreview.completionDate}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Lead Trainer:</span>
                  <span className="font-bold text-stone-300">{selectedCertForPreview.trainerName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Verification Ref:</span>
                  <span className="font-bold text-emerald-400 truncate block">
                    {selectedCertForPreview.verificationReference}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
