"use client";

import { useState, useEffect } from "react";
import { Notice } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  FileSpreadsheet,
  Download,
  Printer,
  Search,
  Filter,
  CheckCircle2,
  Calendar,
  Layers,
  Users,
  ShieldCheck,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

const REPORT_TYPES = [
  { id: "learner-progress", label: "Learner Progress & Readiness" },
  { id: "course-completion", label: "Course Completion & Hours" },
  { id: "assessment-performance", label: "Assessment & Exam Performance" },
  { id: "competency-gap", label: "Competency Gap Diagnostic" },
  { id: "training-effectiveness", label: "Training Effectiveness (Pre vs Post)" },
  { id: "department-readiness", label: "Departmental Readiness Index" },
  { id: "microdata-assignments", label: "Microdata Practical Exercises" },
  { id: "certification-compliance", label: "Official Certification Compliance" },
];

export function TrainerReportsView() {
  const { t } = useTranslation();

  const [activeReport, setActiveReport] = useState("learner-progress");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function fetchReport() {
      setLoading(true);
      try {
        const res = await fetch(`/api/trainer/reports?type=${activeReport}&department=${departmentFilter}`);
        if (res.ok) {
          const data = await res.json();
          setReportData(data);
        }
      } catch (err) {
        console.warn("Failed to load report data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchReport();
  }, [activeReport, departmentFilter]);

  function handleExportCsv() {
    window.open(`/api/trainer/reports?type=${activeReport}&department=${departmentFilter}&export=csv`, "_blank");
  }

  function handlePrintPdf() {
    window.print();
  }

  // Filtered rows
  const filteredRows = (reportData?.rows || []).filter((row: any) => {
    if (!searchTerm) return true;
    return Object.values(row).some((val) =>
      String(val).toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="space-y-8 animate-fade-up max-w-6xl mx-auto pb-12 print:p-0 print:max-w-none">
      <Notice />

      {/* Header (hidden in print) */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-outline-variant/20 print:hidden">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-xs text-primary-container">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            OFFICIAL WORKFORCE INTELLIGENCE & AUDIT EXPORTS
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
            Workforce Training Reports
          </h1>
          <p className="text-on-surface-variant text-base max-w-2xl leading-relaxed">
            Generate and export verified audit reports on officer competency progression, curriculum completion, and statistical examination results.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleExportCsv}
            className="glow-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow-lg"
          >
            <Download className="w-4 h-4" />
            Export CSV / Excel
          </button>
          <button
            onClick={handlePrintPdf}
            className="glow-button-secondary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold"
          >
            <Printer className="w-4 h-4" />
            Print / PDF
          </button>
        </div>
      </header>

      {/* Report Selection Tabs (hidden in print) */}
      <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 space-y-4 print:hidden">
        <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
          <span className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider">
            Select Training Report Domain
          </span>
          <span className="text-[11px] font-mono text-emerald-400">8 Official Formats Available</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((rep) => {
            const isActive = activeReport === rep.id;
            return (
              <button
                key={rep.id}
                onClick={() => setActiveReport(rep.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-label-caps transition-all ${
                  isActive
                    ? "bg-primary text-black font-bold shadow-md"
                    : "bg-surface-container-high/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
                }`}
              >
                {rep.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters & Search Row (hidden in print) */}
      <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search report records..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-container-high/60 border border-outline-variant/40 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-xl bg-surface-container-high border border-outline-variant/30 px-3 py-2 text-xs text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="all">All Statistical Divisions</option>
            <option value="d-sdrd">Survey Design and Research Division (SDRD)</option>
            <option value="d-fod">Field Operations Division (FOD)</option>
            <option value="d-dpd">Data Processing Division (DPD)</option>
            <option value="d-nad">National Accounts Division (NAD)</option>
            <option value="d-esd">Economic Statistics Division (ESD)</option>
          </select>
        </div>
      </div>

      {/* Official Printable Report Document Card */}
      <article className="glass-panel rounded-3xl p-6 md:p-8 border border-outline-variant/30 space-y-6 print:border-none print:shadow-none print:bg-white print:text-black">
        {/* Printable Official Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant/30 print:border-black">
          <div>
            <div className="inline-flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 print:bg-black" />
              <span className="text-[10px] font-label-caps uppercase tracking-wider text-primary print:text-black font-bold">
                NATIONAL STATISTICAL SYSTEMS TRAINING ACADEMY (NSSTA) · MOSPI
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-on-surface print:text-black">
              {reportData?.title || "Workforce Intelligence Report"}
            </h2>
            <p className="text-xs text-on-surface-variant print:text-gray-600 mt-1 max-w-2xl">
              {reportData?.description}
            </p>
          </div>

          <div className="text-right text-xs font-mono text-on-surface-variant print:text-gray-600">
            <p>Generated: {new Date().toLocaleDateString()}</p>
            <p>Records: {filteredRows.length}</p>
            <span className="text-[10px] font-label-caps text-emerald-400 print:text-black font-bold uppercase">
              CONFIDENTIAL & OFFICIAL
            </span>
          </div>
        </div>

        {/* Data Table */}
        {loading ? (
          <div className="py-16 text-center text-xs text-on-surface-variant font-mono">
            Generating report dataset...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-12 text-center text-xs text-on-surface-variant">
            No records found for active filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-outline-variant/20 print:border-black text-on-surface-variant print:text-black font-label-caps uppercase tracking-wider">
                <tr>
                  {(reportData?.headers || []).map((h: string, i: number) => (
                    <th key={i} className="py-3 px-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 print:divide-gray-300 font-sans">
                {filteredRows.map((row: any, rIdx: number) => (
                  <tr key={rIdx} className="hover:bg-white/5 print:hover:bg-transparent transition-colors">
                    {Object.values(row).map((val: any, cIdx: number) => (
                      <td key={cIdx} className="py-3 px-3 text-on-surface print:text-black">
                        {String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Official Footer */}
        <div className="pt-4 border-t border-outline-variant/20 print:border-black flex flex-col sm:flex-row items-center justify-between text-[11px] text-on-surface-variant print:text-gray-600">
          <span>StatIQ AI Workforce Analytics Engine · MySQL Record ID: REP-{activeReport.toUpperCase()}</span>
          <span>Approved for Faculty Distribution under DoPT / MoSPI Guidelines</span>
        </div>
      </article>
    </div>
  );
}

