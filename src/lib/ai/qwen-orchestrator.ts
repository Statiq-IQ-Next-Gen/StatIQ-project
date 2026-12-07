import type {
  AnalysisPlan,
  AnalysisResult,
  ExecutionTrace,
} from "./contracts";
import { resolveOfficialDataset, extractDatasetMetadata } from "./dataset-registry";
import { executePlanAnalysis } from "./statistical-engine";
import { officialRepo } from "@/db/official-store";
import { ensureOfficialData } from "@/lib/sync/ensure";
import { inspectStatIQQuestion, POLICY_RESPONSES } from "./domain-policy";

function unavailableResult(answer: string): AnalysisResult {
  return {
    success: false,
    answer,
    title: "Verified statistical data unavailable",
    dataset: { id: "unavailable", name: "No verified dataset", source: "StatIQ data policy" },
    keyFindings: [],
    methodology: { operation: "not_run", dataset: "unavailable", metric: "not_available", recordsUsed: 0 },
    evidence: { source: "StatIQ data policy", dataset: "unavailable", datasetId: "unavailable", retrievedAt: new Date().toISOString(), recordsUsed: 0, mode: "STORED" },
    limitations: ["No verified official observations were used."],
    executionTrace: [],
  };
}

/**
 * Deterministic planner used when local inference is unavailable.
 */
function createDeterministicPlan(question: string): AnalysisPlan {
  const q = question.toLowerCase();

  if (q.includes("rural") && q.includes("urban")) {
    return {
      dataset: "CPI",
      intent: "comparison",
      operation: "compare_rural_urban_cpi_inflation",
      filters: {},
      dimensions: ["sector"],
      metric: "inflation_rate",
      chartType: "bar",
      requiresOfficialData: true,
    };
  }

  if (q.includes("cpi") || q.includes("consumer price") || q.includes("retail inflation")) {
    return {
      dataset: "CPI",
      intent: q.includes("trend") || q.includes("month") || q.includes("time") ? "trend" : "comparison",
      operation: "cpi_general_analysis",
      filters: {},
      dimensions: ["sector"],
      metric: "inflation_rate",
      chartType: q.includes("trend") ? "line" : "bar",
      requiresOfficialData: true,
    };
  }

  if (q.includes("wpi") || q.includes("wholesale")) {
    return {
      dataset: "WPI",
      intent: q.includes("highest") || q.includes("ranking") ? "ranking" : "trend",
      operation: "wholesale_price_index_trend",
      filters: {},
      dimensions: ["majorgroup", "item"],
      metric: "index_value",
      chartType: q.includes("highest") ? "bar" : "line",
      requiresOfficialData: true,
    };
  }

  if (q.includes("plfs") || q.includes("unemployment") || q.includes("labour") || q.includes("employment")) {
    const isState = q.includes("state") || q.includes("punjab") || q.includes("kerala") || q.includes("maharashtra");
    return {
      dataset: "PLFS",
      intent: "comparison",
      operation: isState ? "compare_state_unemployment_rates" : "employment_indicators_summary",
      filters: {},
      dimensions: [isState ? "region" : "gender"],
      metric: "unemployment_rate",
      chartType: "bar",
      requiresOfficialData: true,
    };
  }

  if (q.includes("iip") || q.includes("industrial") || q.includes("manufacturing")) {
    return {
      dataset: "IIP",
      intent: "trend",
      operation: "industrial_production_sectoral_growth",
      filters: {},
      dimensions: ["sector"],
      metric: "index_value",
      chartType: "bar",
      requiresOfficialData: true,
    };
  }

  return {
    dataset: "WPI",
    intent: "trend",
    operation: "general_statistical_trend",
    filters: {},
    dimensions: ["majorgroup"],
    metric: "index_value",
    chartType: "line",
    requiresOfficialData: true,
  };
}

/**
 * Main Two-Pass Hybrid AI Analyst Pipeline
 */
export async function runCompleteAnalysis(
  question: string,
  sessionId?: string
): Promise<AnalysisResult> {
  const reqId = Math.random().toString(36).substring(2, 8);
  const trace: ExecutionTrace[] = [];

  console.log(`[AI][${reqId}] start question_chars=${question.length} session=${sessionId ? "authenticated" : "unknown"}`);

  const scope = inspectStatIQQuestion(question);
  if (scope.decision !== "allowed") {
    const responseKey = scope.decision === "prompt_injection" ? "prompt_injection" : scope.decision === "unauthorized_data" ? "unauthorized_data" : scope.decision;
    return unavailableResult(POLICY_RESPONSES[responseKey]);
  }
  if (!scope.requiresOfficialData) {
    return unavailableResult("The Analyst answers questions only when they can be grounded in verified official statistical observations. Use the Tutor for approved learning-material questions.");
  }

  // Ensure a real authenticated sync completed before examining the in-memory
  // repository; its defaults include synthetic research samples.
  await ensureOfficialData().catch(() => undefined);
  if (officialRepo.health.get("mospi-api")?.status !== "LIVE & AUTHENTICATED") {
    return unavailableResult(POLICY_RESPONSES.source_unavailable);
  }

  // Dataset routing is deterministic so unsupported requests never wake Qwen.
  let plan: AnalysisPlan;
  const t0 = Date.now();
  plan = createDeterministicPlan(question);
  if (plan.dataset !== "WPI") {
    return unavailableResult("Verified live retrieval is currently available only for WPI. No answer was generated from sample records.");
  }
  trace.push({
    stage: "1. Deterministic Statistical Planning",
    details: `Intent: ${plan.intent} | Target: ${plan.dataset} | Metric: ${plan.metric}`,
    durationMs: Date.now() - t0,
  });

  // -------------------------------------------------------------------------
  // STATIQ OFFICIAL DATA RETRIEVAL & METADATA EXPLORATION
  // -------------------------------------------------------------------------
  const t1 = Date.now();
  const resolution = resolveOfficialDataset(plan.dataset);

  if (!resolution || resolution.records.length === 0) {
    console.log(`[AI][${reqId}] data records=0 (EMPTY)`);
    return {
      success: false,
      answer: "No official observations were found matching the requested query filters in the MoSPI database.",
      title: "No Official Records Found",
      dataset: {
        id: plan.dataset,
        name: plan.dataset,
        source: "MoSPI / NSO Official Platform",
      },
      keyFindings: [],
      methodology: {
        operation: plan.operation,
        dataset: plan.dataset,
        metric: plan.metric || "N/A",
        recordsUsed: 0,
      },
      evidence: {
        source: "MoSPI",
        dataset: plan.dataset,
        datasetId: plan.dataset,
        retrievedAt: new Date().toISOString(),
        recordsUsed: 0,
        mode: "STORED",
      },
      limitations: ["No matching official records found."],
      executionTrace: trace,
    };
  }

  const { dataset, records } = resolution;
  const metadata = extractDatasetMetadata(dataset, records);
  console.log(`[AI][${reqId}] data records=${records.length} dataset=${dataset.id}`);

  trace.push({
    stage: "2. Official Data Retrieval",
    details: `Fetched ${records.length} verified records from '${dataset.source}' (${dataset.name})`,
    durationMs: Date.now() - t1,
  });

  // -------------------------------------------------------------------------
  // STATIQ DETERMINISTIC STATISTICAL COMPUTATION ENGINE
  // -------------------------------------------------------------------------
  const t2 = Date.now();
  const mode = dataset.accessType.includes("live") ? "LIVE" : "STORED";
  const analysisOutput = executePlanAnalysis(plan, dataset, records, mode);
  trace.push({
    stage: "3. Deterministic Statistical Calculation",
    details: `Computed ${analysisOutput.keyFindings.length} key findings, summary metrics, and visualization spec`,
    durationMs: Date.now() - t2,
  });
  console.log(`[AI][${reqId}] calculation findings=${analysisOutput.keyFindings.length}`);

  // Results are already deterministically computed. Avoid asking a language
  // model to restate values from a store that may contain demo fixtures.
  const finalAnswer = buildDeterministicExplanation(question, dataset, analysisOutput);
  trace.push({
    stage: "4. Deterministic Statistical Summary",
    details: "Summary uses the calculated result fields without additional inference.",
    durationMs: 0,
  });

  console.log(`[AI][${reqId}] success`);

  return {
    success: true,
    answer: finalAnswer,
    title: analysisOutput.title,
    dataset: {
      id: dataset.id,
      name: dataset.name,
      source: dataset.source,
    },
    period: {
      label: dataset.referencePeriod || "Latest available",
    },
    filters: plan.filters,
    keyFindings: analysisOutput.keyFindings,
    table: analysisOutput.table,
    chart: analysisOutput.chart,
    methodology: analysisOutput.methodology,
    evidence: analysisOutput.evidence,
    limitations: analysisOutput.limitations,
    executionTrace: trace,
  };
}

/**
 * Builds a deterministic natural-language explanation when local inference is unavailable.
 */
function buildDeterministicExplanation(
  question: string,
  dataset: { name: string; source: string; referencePeriod: string },
  analysisOutput: ReturnType<typeof executePlanAnalysis>
): string {
  const findings = analysisOutput.keyFindings;
  if (findings.length === 0) {
    return `Official records from ${dataset.source} (${dataset.name}) were inspected, but no valid numeric observations matched the query.`;
  }

  if (findings.length >= 2 && (question.toLowerCase().includes("rural") || question.toLowerCase().includes("compare"))) {
    const f1 = findings[0];
    const f2 = findings[1];
    const diff = findings.find((f) => f.label.includes("Gap") || f.label.includes("Premium"));
    const diffText = diff ? ` This represents a disparity of ${diff.value} ${diff.unit || "points"}.` : "";

    return `According to official ${dataset.name} observations published by ${dataset.source} (${dataset.referencePeriod}), the ${f1.label} stands at ${f1.value}${f1.unit || ""}, while the ${f2.label} is recorded at ${f2.value}${f2.unit || ""}.${diffText} All values are grounded in verified government records without estimation.`;
  }

  const latest = findings.find((f) => f.label.includes("Latest") || f.label.includes("Mean"));
  const peak = findings.find((f) => f.label.includes("High") || f.label.includes("Max"));
  const trough = findings.find((f) => f.label.includes("Low") || f.label.includes("Min"));

  let summary = `Based on official ${dataset.name} records from ${dataset.source} for ${dataset.referencePeriod}`;
  if (latest) summary += `, the ${latest.label.toLowerCase()} is ${latest.value}${latest.unit || ""}${latest.change ? ` (${latest.change})` : ""}`;
  if (peak) summary += `, with a historical peak of ${peak.value}${peak.unit || ""}`;
  if (trough) summary += ` and a minimum of ${trough.value}${trough.unit || ""}`;
  summary += ". All calculations are executed deterministically via the StatIQ statistical engine.";

  return summary;
}
