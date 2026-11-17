"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  GitCompare,
  ArrowLeft,
  Layers,
  Users,
  Award,
  BookOpen,
  Calendar,
  AlertTriangle,
  TrendingUp,
  BarChart2,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

interface CohortComparisonItem {
  id: string;
  name: string;
  code: string;
  status: string;
  level: string;
  mode: string;
  department: string;
  startDate: string;
  endDate: string;
  totalLearners: number;
  capacity: number;
  capacityUtilization: number;
  avgReadiness: number;
  avgCompletion: number;
  avgAttendance: number;
  passRate: number;
  criticalGapsCount: number;
  domainPerformance: Array<{
    domain: string;
    score: number;
    gain: number;
  }>;
}

interface TrainerCohortCompareViewProps {
  initialCohorts: CohortComparisonItem[];
  allAvailableCohorts: Array<{ id: string; name: string; code: string }>;
}

export function TrainerCohortCompareView({
  initialCohorts,
  allAvailableCohorts,
}: TrainerCohortCompareViewProps) {
  const { t } = useTranslation();
  const [cohorts, setCohorts] = useState<CohortComparisonItem[]>(initialCohorts);
  const [selectedIds, setSelectedIds] = useState<string[]>(initialCohorts.map((c) => c.id));
  const [loading, setLoading] = useState(false);

  async function handleToggleCohort(id: string) {
    let nextIds: string[];
    if (selectedIds.includes(id)) {
      if (selectedIds.length <= 1) return; // Keep at least one
      nextIds = selectedIds.filter((cid) => cid !== id);
    } else {
      nextIds = [...selectedIds, id];
    }
    setSelectedIds(nextIds);

    setLoading(true);
    try {
      const res = await fetch(`/api/trainer/cohorts/compare?ids=${nextIds.join(",")}`);
      if (res.ok) {
        const json = await res.json();
        setCohorts(json.cohorts);
      }
    } catch (err) {
      console.warn("Failed to update comparison:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8 animate-fade-up max-w-6xl mx-auto pb-16 relative">
      <Notice />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-4 border-b border-outline-variant/20">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-on-surface-variant">
            <Link href="/trainer/cohorts" className="hover:text-primary transition-colors flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              Cohorts & Batches
            </Link>
            <span>/</span>
            <span className="text-on-surface font-semibold">Comparative Analysis</span>
          </div>

          <h1 className="font-display text-3xl md:text-4xl font-bold text-on-surface tracking-tight">
            Multi-Cohort Comparative Analysis
          </h1>
          <p className="text-on-surface-variant text-sm max-w-2xl">
            Side-by-side performance benchmarking across statistical training batches, comparing readiness, curriculum completion, and competency gains.
          </p>
        </div>

        {/* Cohort Selector Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {allAvailableCohorts.map((c) => {
            const isSelected = selectedIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleToggleCohort(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-label-caps transition-all ${
                  isSelected
                    ? "bg-primary text-black font-bold shadow-md"
                    : "bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant/30"
                }`}
              >
                {c.code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Comparison Grid */}
      <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {cohorts.map((cohort) => (
          <div
            key={cohort.id}
            className="glass-panel p-6 rounded-3xl border border-outline-variant/30 space-y-5 flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-primary-container/20 text-primary-container border border-primary-container/30">
                  {cohort.code}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-label-caps uppercase font-bold bg-surface-container-high text-on-surface-variant border border-outline-variant/20">
                  {cohort.status}
                </span>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-on-surface">{cohort.name}</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">{cohort.department}</p>
              </div>

              {/* Core Metrics */}
              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-outline-variant/15">
                <div className="p-3 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 space-y-1">
                  <p className="text-[10px] font-label-caps text-on-surface-variant uppercase">Learners Enrolled</p>
                  <p className="text-lg font-bold font-mono text-on-surface">
                    {cohort.totalLearners} <span className="text-[10px] text-on-surface-variant font-normal">/ {cohort.capacity}</span>
                  </p>
                  <p className="text-[10px] text-primary font-mono">{cohort.capacityUtilization}% capacity</p>
                </div>

                <div className="p-3 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 space-y-1">
                  <p className="text-[10px] font-label-caps text-on-surface-variant uppercase">Avg Readiness</p>
                  <p className="text-lg font-bold font-mono text-emerald-400">{cohort.avgReadiness}%</p>
                  <p className="text-[10px] text-on-surface-variant font-mono">Benchmark: 80%</p>
                </div>

                <div className="p-3 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 space-y-1">
                  <p className="text-[10px] font-label-caps text-on-surface-variant uppercase">Course Completion</p>
                  <p className="text-lg font-bold font-mono text-on-surface">{cohort.avgCompletion}%</p>
                  <p className="text-[10px] text-on-surface-variant font-mono">Curriculum</p>
                </div>

                <div className="p-3 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 space-y-1">
                  <p className="text-[10px] font-label-caps text-on-surface-variant uppercase">Assessment Pass Rate</p>
                  <p className="text-lg font-bold font-mono text-emerald-400">{cohort.passRate}%</p>
                  <p className="text-[10px] text-on-surface-variant font-mono">Standard Mode</p>
                </div>
              </div>

              {/* Domain Performance */}
              <div className="space-y-2 pt-2 border-t border-outline-variant/15">
                <p className="text-xs font-label-caps text-on-surface-variant uppercase font-bold">
                  Competency Domain Performance
                </p>
                <div className="space-y-2 text-xs">
                  {cohort.domainPerformance.map((d, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-on-surface truncate max-w-[170px]">{d.domain}</span>
                        <span className="font-mono text-on-surface font-semibold">
                          {d.score}% <span className="text-emerald-400 text-[10px]">(+{d.gain} pts)</span>
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${d.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <Link
              href={`/trainer/cohorts/${cohort.id}`}
              className="glow-button inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow mt-4"
            >
              <span>Inspect Cohort Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
