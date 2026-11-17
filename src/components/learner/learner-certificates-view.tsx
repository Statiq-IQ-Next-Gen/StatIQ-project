"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Download,
  ExternalLink,
  Eye,
  Calendar,
  Building,
  CheckCircle2,
  Clock,
  FileCheck,
  X,
  FileText,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";
import type { Certificate, EligibilityVerificationResult } from "@/types/domain";

interface EligibilityCheckItem {
  courseId: string;
  courseTitle: string;
  enrollmentStatus: string;
  progressPercent: number;
  eligibility: EligibilityVerificationResult;
}

interface LearnerCertificatesViewProps {
  employeeId: string;
  employeeName: string;
  employeeDesignation: string;
  departmentName?: string;
  certificates: Certificate[];
  eligibilityChecks: EligibilityCheckItem[];
}

export function LearnerCertificatesView({
  employeeId,
  employeeName,
  employeeDesignation,
  departmentName,
  certificates,
  eligibilityChecks,
}: LearnerCertificatesViewProps) {
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);

  const activeCertificates = certificates.filter(
    (c) => c.status === "ISSUED" || c.status === "APPROVED"
  );

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl mx-auto text-on-surface">
      {/* Header */}
      <div className="border-b border-white/5 pb-6">
        <div className="flex items-center gap-2 mb-2">
          <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-primary-container/20 text-primary-container border border-primary-container/30 uppercase tracking-wider">
            Official Cadre Accreditation
          </span>
          <span className="text-xs text-on-surface-variant font-mono">
            NSSTA Standards
          </span>
        </div>
        <h1 className="text-2xl md:text-3xl font-bold font-display tracking-tight text-white flex items-center gap-3">
          <Award className="w-8 h-8 text-primary-container" />
          My Official Credentials & Certifications
        </h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Government of India accredited training certifications, tamper-evident verification credentials, and ongoing curriculum qualification status.
        </p>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="surface rounded-2xl p-5 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Accredited Certificates</span>
            <Award className="w-5 h-5 text-primary-container" />
          </div>
          <p className="text-2xl font-bold font-display text-white">{certificates.length}</p>
          <span className="text-xs text-emerald-400 mt-1 inline-block">
            {activeCertificates.length} currently valid
          </span>
        </div>

        <div className="surface rounded-2xl p-5 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Verification Status</span>
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-display text-emerald-400">100% Cryptographic</p>
          <span className="text-xs text-on-surface-variant mt-1 inline-block">
            Tamper-evident public registry
          </span>
        </div>

        <div className="surface rounded-2xl p-5 border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl">
          <div className="flex items-center justify-between text-on-surface-variant text-xs mb-1">
            <span>Curricula in Progress</span>
            <GraduationCap className="w-5 h-5 text-sky-400" />
          </div>
          <p className="text-2xl font-bold font-display text-sky-400">{eligibilityChecks.length}</p>
          <span className="text-xs text-on-surface-variant mt-1 inline-block">
            Track criteria completion
          </span>
        </div>
      </div>

      {/* Section 1: Issued Certificates */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-primary-container" />
            Accredited Certificates
          </h2>
          <span className="text-xs text-on-surface-variant font-mono">
            {certificates.length} credentials
          </span>
        </div>

        {certificates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="surface rounded-2xl border border-white/10 bg-gradient-to-br from-surface-container-lowest to-surface-container p-6 relative overflow-hidden group hover:border-primary-container/40 transition-all shadow-xl"
              >
                {/* Decorative Accent Ribbon */}
                <div className="absolute top-0 right-0 w-32 h-32 overflow-hidden pointer-events-none">
                  <div className="absolute transform rotate-45 bg-[#006A4E] text-[#D4AF37] font-bold text-[9px] py-1 right-[-35px] top-[18px] w-[120px] text-center shadow-md uppercase tracking-wider font-mono">
                    MoSPI
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary-container/10 border border-primary-container/20 flex items-center justify-center shrink-0">
                    <Award className="w-6 h-6 text-primary-container" />
                  </div>
                  <div className="pr-12">
                    <span className="text-[10px] font-mono font-bold text-primary-container uppercase tracking-wider block">
                      {cert.certificateNumber}
                    </span>
                    <h3 className="text-base font-bold text-white mt-0.5 leading-snug">
                      {cert.courseTitle || cert.title}
                    </h3>
                    <p className="text-xs text-on-surface-variant mt-1">
                      {cert.cohortName || "Official Statistical Cadre"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-white/5 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-on-surface-variant text-[11px] block">Date of Completion:</span>
                    <span className="font-mono text-white font-medium">{cert.completionDate}</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant text-[11px] block">Accrediting Authority:</span>
                    <span className="text-stone-300 truncate block">MoSPI / NSSTA</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant text-[11px] block">Lead Faculty:</span>
                    <span className="text-white font-medium truncate block">{cert.trainerName}</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant text-[11px] block">Credential Status:</span>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-400 font-mono">
                      <CheckCircle className="w-3.5 h-3.5" />
                      {cert.status}
                    </span>
                  </div>
                </div>

                {/* Verification Box */}
                <div className="mt-4 p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-on-surface-variant uppercase font-mono block">
                      Public Verification Reference
                    </span>
                    <span className="text-xs font-mono font-bold text-sky-400">
                      {cert.verificationReference}
                    </span>
                  </div>
                  <Link
                    href={`/verify/${cert.verificationReference}`}
                    target="_blank"
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-sky-400 transition-all"
                    title="Open Verification Page"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                </div>

                {/* Actions */}
                <div className="mt-5 flex items-center gap-3">
                  <a
                    href={`/api/learner/certificates/${cert.id}/pdf`}
                    download
                    className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-primary-container text-black hover:bg-primary-container/90 transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(57,255,20,0.15)]"
                  >
                    <Download className="w-4 h-4" />
                    Download PDF Certificate
                  </a>
                  <button
                    onClick={() => setSelectedCert(cert)}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white transition-all border border-white/10 flex items-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" />
                    Preview
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="surface rounded-2xl p-12 border border-white/5 text-center text-on-surface-variant">
            <Award className="w-12 h-12 text-primary-container/40 mx-auto mb-3" />
            <h3 className="text-base font-bold text-white">No Certificates Issued Yet</h3>
            <p className="text-xs mt-1 max-w-md mx-auto">
              Complete your enrolled training modules, assessments, and practical assignments to qualify for MoSPI / NSSTA accredited certification.
            </p>
          </div>
        )}
      </div>

      {/* Section 2: Certification Eligibility Checklist */}
      <div className="space-y-4 pt-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-sky-400" />
            Certification Eligibility & Criteria Checklist
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Transparent breakdown of your progress toward receiving your next official credentials.
          </p>
        </div>

        <div className="space-y-4">
          {eligibilityChecks.map((item) => {
            const el = item.eligibility;
            return (
              <div
                key={item.courseId}
                className="surface rounded-2xl border border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl p-5 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-white/5 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.courseTitle}</h3>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Curriculum ID: <span className="font-mono">{item.courseId}</span> · Progress:{" "}
                      <span className="font-mono font-bold text-white">{item.progressPercent}%</span>
                    </p>
                  </div>
                  <div>
                    {el.status === "ELIGIBLE" ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Criteria Satisfied · Ready for Issuance
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        In Progress ({el.missingRequirements.length} actions remaining)
                      </span>
                    )}
                  </div>
                </div>

                {/* Checklist Badges */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div
                    className={`p-3 rounded-xl border flex items-center justify-between ${
                      el.courseCompleted
                        ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400"
                        : "bg-white/5 border-white/5 text-on-surface-variant"
                    }`}
                  >
                    <span>1. Course Syllabus</span>
                    {el.courseCompleted ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-400" />
                    )}
                  </div>

                  <div
                    className={`p-3 rounded-xl border flex items-center justify-between ${
                      el.assessmentPassed
                        ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400"
                        : "bg-white/5 border-white/5 text-on-surface-variant"
                    }`}
                  >
                    <span>2. Assessment (&ge;{el.requiredAssessmentScore}%)</span>
                    {el.assessmentPassed ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-400" />
                    )}
                  </div>

                  <div
                    className={`p-3 rounded-xl border flex items-center justify-between ${
                      el.assignmentsPassed
                        ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400"
                        : "bg-white/5 border-white/5 text-on-surface-variant"
                    }`}
                  >
                    <span>3. Practical Assignments</span>
                    {el.assignmentsPassed ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-400" />
                    )}
                  </div>

                  <div
                    className={`p-3 rounded-xl border flex items-center justify-between ${
                      el.attendancePassed
                        ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400"
                        : "bg-white/5 border-white/5 text-on-surface-variant"
                    }`}
                  >
                    <span>4. Attendance (&ge;{el.requiredAttendancePercent}%)</span>
                    {el.attendancePassed ? (
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-400" />
                    )}
                  </div>
                </div>

                {/* Missing Requirements List */}
                {el.missingRequirements.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
                    <span className="text-[11px] font-bold text-amber-300 block mb-1">
                      Action Items Needed for Accreditation:
                    </span>
                    <ul className="text-xs text-on-surface-variant space-y-1 list-disc pl-5">
                      {el.missingRequirements.map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* MODAL: PREVIEW CERTIFICATE */}
      {selectedCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="surface rounded-2xl max-w-4xl w-full p-6 border border-white/10 bg-surface-container-lowest shadow-2xl relative max-h-[95vh] overflow-y-auto">
            <button
              onClick={() => setSelectedCert(null)}
              className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-white/10 text-on-surface-variant hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-6">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-primary-container" />
                  Certificate Preview · {selectedCert.certificateNumber}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Verification Ref: {selectedCert.verificationReference}
                </p>
              </div>

              <a
                href={`/api/learner/certificates/${selectedCert.id}/pdf`}
                download
                className="px-4 py-2 rounded-xl text-xs font-bold bg-primary-container text-black hover:bg-primary-container/90 transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(57,255,20,0.2)]"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </a>
            </div>

            {/* Certificate Canvas */}
            <div className="p-8 md:p-12 rounded-xl bg-stone-900 border-4 border-[#006A4E] text-center relative overflow-hidden shadow-2xl">
              <div className="absolute inset-2 border-2 border-[#D4AF37] pointer-events-none" />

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

              <div className="my-6 relative z-10">
                <span className="text-xs uppercase tracking-widest text-stone-400 font-mono">
                  This certifies that
                </span>
                <h1 className="text-2xl md:text-3xl font-bold font-serif text-[#D4AF37] mt-2 mb-1">
                  {selectedCert.learnerName}
                </h1>
                <p className="text-xs text-stone-300 font-medium">
                  {selectedCert.learnerDesignation || employeeDesignation} ·{" "}
                  {selectedCert.departmentName || departmentName || "Official Statistics Cadre"}
                </p>
              </div>

              <div className="max-w-xl mx-auto my-6 text-xs text-stone-300 leading-relaxed font-serif relative z-10">
                has completed the prescribed curriculum, assessments, and practical evaluations with distinction for:
                <h3 className="text-base md:text-lg font-bold text-white font-sans mt-2">
                  {selectedCert.courseTitle || selectedCert.title}
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Cohort: {selectedCert.cohortName || "National Statistical Cadre"} · Duration:{" "}
                  {selectedCert.trainingDuration || "30 Hours"}
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-8 border-t border-stone-800 text-left text-xs font-mono relative z-10">
                <div>
                  <span className="text-[10px] text-stone-400 block">Certificate No:</span>
                  <span className="font-bold text-white">{selectedCert.certificateNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Date of Completion:</span>
                  <span className="font-bold text-stone-300">{selectedCert.completionDate}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Lead Trainer:</span>
                  <span className="font-bold text-stone-300">{selectedCert.trainerName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Verification Ref:</span>
                  <span className="font-bold text-emerald-400 truncate block">
                    {selectedCert.verificationReference}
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
