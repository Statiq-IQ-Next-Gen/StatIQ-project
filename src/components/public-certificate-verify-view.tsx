"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Award,
  Search,
  CheckCircle,
  Building,
  Calendar,
  User,
  ExternalLink,
  Lock,
  ArrowRight,
} from "lucide-react";
import type { CertificateVerificationResult } from "@/types/domain";

interface PublicCertificateVerifyViewProps {
  reference: string;
  result: CertificateVerificationResult;
}

export function PublicCertificateVerifyView({
  reference,
  result,
}: PublicCertificateVerifyViewProps) {
  const router = useRouter();
  const [searchRef, setSearchRef] = useState<string>("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRef = searchRef.trim();
    if (cleanRef) {
      router.push(`/verify/${encodeURIComponent(cleanRef)}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-black">
      {/* Top Government Navigation Header */}
      <header className="border-b border-white/10 bg-slate-900/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center font-bold text-black text-lg shadow-[0_0_15px_rgba(16,185,129,0.3)]">
              Σ
            </div>
            <div>
              <p className="font-display font-bold text-white leading-tight">StatIQ AI</p>
              <p className="text-[10px] text-emerald-400 font-mono tracking-widest uppercase">
                Official Credential Registry
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs font-semibold text-slate-400 hover:text-white transition-colors"
            >
              Platform Home
            </Link>
            <Link
              href="/login"
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/15 text-white transition-all border border-white/10"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12 space-y-8">
        {/* Verification Status Banner */}
        <div className="surface rounded-2xl border border-white/10 bg-slate-900/90 shadow-2xl overflow-hidden p-6 md:p-8">
          {/* VALID STATE */}
          {result.status === "VALID" && (
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-2xl bg-emerald-500/20 border-2 border-emerald-500/40 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(16,185,129,0.25)]">
                <ShieldCheck className="w-10 h-10 text-emerald-400" />
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase tracking-widest font-mono inline-block mb-2">
                  OFFICIAL GOVERNMENT CREDENTIAL VERIFIED
                </span>
                <h1 className="text-2xl md:text-3xl font-bold font-serif text-white">
                  Certificate Authenticity Confirmed
                </h1>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  This record is cryptographically registered with the Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA training database.
                </p>
              </div>

              {/* Verified Details Box */}
              {result.certificate && (
                <div className="mt-8 pt-6 border-t border-white/10 text-left space-y-5">
                  <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 uppercase font-mono">
                        Accredited Curriculum
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400 font-bold">
                        {result.certificate.certificateNumber}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">
                      {result.certificate.courseTitle || result.certificate.title}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                    <div className="p-3.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-[10px] text-slate-400 block uppercase">
                        Certified Officer
                      </span>
                      <span className="font-bold text-white text-sm mt-0.5 block">
                        {result.certificate.learnerName}
                      </span>
                      <span className="text-[11px] text-slate-400 font-sans mt-0.5 block">
                        {result.certificate.learnerDesignation || "Statistical Officer"}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-[10px] text-slate-400 block uppercase">
                        Accrediting Body
                      </span>
                      <span className="font-bold text-white text-sm mt-0.5 block">
                        MoSPI / NSSTA
                      </span>
                      <span className="text-[11px] text-slate-400 font-sans mt-0.5 block">
                        Govt of India
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-[10px] text-slate-400 block uppercase">
                        Date of Completion
                      </span>
                      <span className="font-bold text-white text-sm mt-0.5 block">
                        {result.certificate.completionDate}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-[10px] text-slate-400 block uppercase">
                        Lead Faculty Signatory
                      </span>
                      <span className="font-bold text-white text-sm mt-0.5 block">
                        {result.certificate.trainerName}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-emerald-400" />
                      <span className="text-slate-300">Verification Reference Code:</span>
                    </div>
                    <span className="font-mono font-bold text-emerald-400">
                      {reference}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* EXPIRED STATE */}
          {result.status === "EXPIRED" && (
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-2xl bg-orange-500/20 border-2 border-orange-500/40 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(249,115,22,0.25)]">
                <AlertTriangle className="w-10 h-10 text-orange-400" />
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-orange-500/20 text-orange-400 border border-orange-500/30 uppercase tracking-widest font-mono inline-block mb-2">
                  CREDENTIAL EXPIRED
                </span>
                <h1 className="text-2xl md:text-3xl font-bold font-serif text-white">
                  Certificate Has Expired
                </h1>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  {result.message}
                </p>
              </div>

              {result.certificate && (
                <div className="mt-6 p-4 rounded-xl bg-white/5 border border-white/5 text-left text-xs font-mono space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Officer:</span>
                    <span className="text-white font-bold">{result.certificate.learnerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Course:</span>
                    <span className="text-white">{result.certificate.courseTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Certificate Number:</span>
                    <span className="text-white">{result.certificate.certificateNumber}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* REVOKED STATE */}
          {result.status === "REVOKED" && (
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-2xl bg-rose-500/20 border-2 border-rose-500/40 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(244,63,94,0.25)]">
                <ShieldAlert className="w-10 h-10 text-rose-400" />
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 uppercase tracking-widest font-mono inline-block mb-2">
                  CREDENTIAL REVOKED
                </span>
                <h1 className="text-2xl md:text-3xl font-bold font-serif text-white">
                  Official Credential Revoked
                </h1>
                <p className="text-xs text-rose-300 mt-1 max-w-md mx-auto">
                  {result.message}
                </p>
              </div>
            </div>
          )}

          {/* NOT FOUND STATE */}
          {result.status === "NOT_FOUND" && (
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-2xl bg-rose-500/20 border-2 border-rose-500/40 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(244,63,94,0.25)]">
                <ShieldAlert className="w-10 h-10 text-rose-400" />
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 uppercase tracking-widest font-mono inline-block mb-2">
                  UNVERIFIED / INVALID REFERENCE
                </span>
                <h1 className="text-2xl md:text-3xl font-bold font-serif text-white">
                  No Matching Certificate Found
                </h1>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  No registered accreditation record exists with reference code{" "}
                  <code className="text-rose-400 font-mono font-bold">{reference}</code>. Please double-check the code printed on the official certificate document.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Search Another Code */}
        <div className="surface rounded-2xl border border-white/10 bg-slate-900/60 p-6 space-y-4 text-center">
          <h3 className="text-sm font-bold text-white flex items-center justify-center gap-2">
            <Search className="w-4 h-4 text-emerald-400" />
            Verify Another Certificate Reference
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Enter the 16-character alphanumeric reference code found on the official MoSPI certificate document.
          </p>

          <form onSubmit={handleSearch} className="max-w-md mx-auto flex gap-2">
            <input
              type="text"
              placeholder="e.g. STIQ-VER-7D9A-B23C-4F1E"
              value={searchRef}
              onChange={(e) => setSearchRef(e.target.value)}
              className="flex-1 px-4 py-2 text-xs rounded-xl bg-black/40 border border-white/10 text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-black hover:bg-emerald-400 transition-all flex items-center gap-1.5"
            >
              Verify
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-slate-950 py-6 text-center text-xs text-slate-500 font-mono">
        <p>National Statistical Systems Training Academy (NSSTA) · Ministry of Statistics and Programme Implementation</p>
        <p className="mt-1 text-[11px] text-slate-600">StatIQ AI Official Credential Verification Service · PS 26101</p>
      </footer>
    </div>
  );
}
