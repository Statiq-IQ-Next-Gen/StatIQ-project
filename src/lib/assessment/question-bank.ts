import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { competencies, courseCompetencies, courses, questions } from "@/db/schema";
import { stableReferenceId } from "@/lib/recommendations/stable-id";

type Database = ReturnType<typeof getDb>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export interface ValidatedQuestion {
  id: string;
  competencyId: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
  maxMarks: number;
  secondaryCompetencies: Array<{ competencyId: string; weight: number }>;
}

/** Validates that a persisted question has review approval, clear options, valid answer key, and positive marks. */
export function validateProductionQuestion(row: {
  id: string;
  competencyId: string;
  prompt: string;
  options: unknown;
  correctOptionId: string;
  explanation: string;
  difficulty: string;
  reviewStatus: string;
  maxMarks?: number | null;
  secondaryCompetencies?: unknown;
}): ValidatedQuestion | null {
  if (row.reviewStatus !== "APPROVED") return null;
  if (!row.prompt || !row.prompt.trim() || row.prompt.includes("Which statement best supports understanding of")) {
    return null;
  }
  let parsedOptions: unknown = row.options;
  if (typeof parsedOptions === "string") {
    try {
      parsedOptions = JSON.parse(parsedOptions);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsedOptions) || parsedOptions.length < 2) return null;
  const cleanOptions = parsedOptions.map((item) => (typeof item === "string" ? item.trim() : ""));
  if (cleanOptions.some((item) => !item) || new Set(cleanOptions).size !== cleanOptions.length) {
    return null;
  }
  const correctIndex = /^\d+$/.test(row.correctOptionId) ? Number(row.correctOptionId) : -1;
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= cleanOptions.length) {
    return null;
  }
  const maxMarks = typeof row.maxMarks === "number" && Number.isFinite(row.maxMarks) && row.maxMarks >= 1
    ? Math.round(row.maxMarks)
    : 1;

  let secondaryCompetencies: Array<{ competencyId: string; weight: number }> = [];
  if (Array.isArray(row.secondaryCompetencies)) {
    secondaryCompetencies = row.secondaryCompetencies.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const item = entry as { competencyId?: unknown; weight?: unknown };
      const weight = Number(item.weight);
      if (typeof item.competencyId === "string" && item.competencyId && Number.isFinite(weight) && weight > 0 && weight <= 1) {
        return [{ competencyId: item.competencyId, weight }];
      }
      return [];
    });
  }

  return {
    id: row.id,
    competencyId: row.competencyId,
    prompt: row.prompt.trim(),
    options: cleanOptions,
    correctIndex,
    explanation: (row.explanation || "").trim() || "Official statistical methodology check.",
    difficulty: (row.difficulty || "INTERMEDIATE").toUpperCase(),
    maxMarks,
    secondaryCompetencies,
  };
}

type CuratedQuestionSeed = {
  key: string;
  competencyName: string;
  difficulty: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  maxMarks?: number;
};

export const CURATED_APPROVED_QUESTIONS: CuratedQuestionSeed[] = [
  // SQL
  {
    key: "sql-1", competencyName: "SQL", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "In a household survey microdata table, which SQL clause filters rows before aggregation?",
    options: ["GROUP BY", "WHERE", "HAVING", "ORDER BY"], correctIndex: 1,
    explanation: "WHERE filters row-level records before grouping and aggregation.",
  },
  {
    key: "sql-2", competencyName: "SQL", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "A weighted employment rate should typically be computed in SQL using which approach?",
    options: [
      "Unweighted COUNT of employed / COUNT of persons",
      "SUM(employed_flag * weight) / SUM(weight) for persons in scope",
      "AVG(weight)",
      "MAX(employed_flag)",
    ],
    correctIndex: 1,
    explanation: "Official labour force estimates weight each sampled person using survey design weights.",
  },
  {
    key: "sql-3", competencyName: "SQL", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Why is a LEFT JOIN preferred when attaching a reference codebook table to survey microdata records?",
    options: [
      "It drops unmatched survey records",
      "It preserves all survey records even if a lookup code is missing",
      "It always skips index scans",
      "It eliminates duplicate foreign keys automatically",
    ],
    correctIndex: 1,
    explanation: "LEFT JOIN preserves the complete survey universe so unmapped codes remain visible for QA.",
  },
  {
    key: "sql-4", competencyName: "SQL", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "Which practice reduces disclosure risk when publishing SQL aggregates from unit-level microdata?",
    options: [
      "Returning SELECT * from unit records",
      "Publishing household identifiers at block level",
      "Releasing aggregated tables with minimum cell-count suppression",
      "Sharing unmasked keys in downloadable views",
    ],
    correctIndex: 2,
    explanation: "Aggregation combined with small-cell suppression protects respondent confidentiality.",
  },

  // Python
  {
    key: "py-1", competencyName: "Python", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Which pandas function is standard for reading delimited CSV microdata extracts?",
    options: ["pd.read_csv()", "pd.parse_table()", "pd.open_data()", "pd.fetch_stream()"],
    correctIndex: 0,
    explanation: "pd.read_csv() parses delimited tabular datasets into DataFrames.",
  },
  {
    key: "py-2", competencyName: "Python", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "When validating incoming statistical survey columns in Python, which libraries provide declarative schema checks?",
    options: ["Pydantic or Pandera", "Matplotlib or Seaborn", "SQLite3", "Pickle"],
    correctIndex: 0,
    explanation: "Pydantic and Pandera validate column types, ranges, and null constraints declaratively.",
  },
  {
    key: "py-3", competencyName: "Python", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "How should a Python ETL pipeline process a 10 GB census microdata file without exhausting memory?",
    options: [
      "Load everything at once with default pd.read_csv()",
      "Use chunked iteration (chunksize) or lazy streaming queries",
      "Convert all numbers to Python object lists first",
      "Disable garbage collection during ingestion",
    ],
    correctIndex: 1,
    explanation: "Chunked iteration or streaming execution bounds peak RAM usage on large datasets.",
  },

  // Data Visualization
  {
    key: "viz-1", competencyName: "Data Visualization", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Which chart type is most appropriate for showing monthly Consumer Price Index (CPI) trends over 5 years?",
    options: ["Pie chart", "Line chart", "3D Donut chart", "Radar chart"],
    correctIndex: 1,
    explanation: "Line charts encode continuous chronological progression cleanly without angular distortion.",
  },
  {
    key: "viz-2", competencyName: "Data Visualization", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Why should the value axis on comparative official bar charts start at zero?",
    options: [
      "To increase file size",
      "To prevent visual exaggeration of small magnitude differences",
      "Because SVG rejects non-zero baselines",
      "To hide confidence intervals",
    ],
    correctIndex: 1,
    explanation: "Bar length represents magnitude directly; truncated baselines distort visual ratios.",
  },
  {
    key: "viz-3", competencyName: "Data Visualization", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "When publishing state-level survey estimates with sampling variability, what should accompany point estimates?",
    options: [
      "3D drop shadows",
      "Error bars or confidence interval annotations plus relative standard error notes",
      "Unlabeled colour gradients",
      "Truncated axes",
    ],
    correctIndex: 1,
    explanation: "Statistical visual communication surfaces sampling uncertainty alongside point estimates.",
  },

  // Machine Learning
  {
    key: "ml-1", competencyName: "Machine Learning", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Before evaluating a supervised classifier on survey non-response prediction, why must training and test splits be kept disjoint?",
    options: [
      "To measure generalization on unseen records without data leakage",
      "To guarantee 100% accuracy on training rows",
      "To avoid normalizing numerical predictors",
      "To double the dataset size",
    ],
    correctIndex: 0,
    explanation: "Disjoint evaluation prevents optimism bias and data leakage.",
  },
  {
    key: "ml-2", competencyName: "Machine Learning", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "In official statistical production, what is mandatory before adopting an ML model for data imputation?",
    options: [
      "Reproducible audit trail, methodological review, and validation against holdout benchmarks",
      "Removing human domain oversight completely",
      "Training on test labels",
      "Skipping missingness diagnostics",
    ],
    correctIndex: 0,
    explanation: "Official statistics governance requires transparent, audited, validated imputation models.",
  },
  {
    key: "ml-3", competencyName: "Machine Learning", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "Why is macro-F1 or class-weighted recall preferable to raw accuracy on imbalanced fraud/anomaly datasets?",
    options: [
      "Raw accuracy can stay high simply by predicting the majority class",
      "Macro-F1 ignores false positives",
      "Accuracy requires unsupervised clustering",
      "Macro-F1 removes the need for a threshold",
    ],
    correctIndex: 0,
    explanation: "Class imbalance masks minority-class failure under raw accuracy.",
  },

  // Data Quality
  {
    key: "dq-1", competencyName: "Data Quality", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "What does NQAF stand for in UN and national statistical office quality governance?",
    options: [
      "National Quality Assurance Framework",
      "National Quick Accounting Format",
      "Normalized Query Audit File",
      "Numerical Quality Aggregation Function",
    ],
    correctIndex: 0,
    explanation: "UN NQAF guides institutional, process, and output quality in official statistics.",
  },
  {
    key: "dq-2", competencyName: "Data Quality", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Which core dimension of official statistical quality measures whether outputs are released according to a pre-announced schedule?",
    options: ["Punctuality and Timeliness", "Multicollinearity", "Normalization", "Encryption"],
    correctIndex: 0,
    explanation: "Timeliness and punctuality compare actual dissemination dates against reference periods and schedules.",
  },
  {
    key: "dq-3", competencyName: "Data Quality", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "During survey microdata validation, what is an edit check between age and employment status verifying?",
    options: [
      "Logical cross-field consistency (consistency / plausibility edit)",
      "Cryptographic hash length",
      "Screen resolution",
      "Server latency",
    ],
    correctIndex: 0,
    explanation: "Cross-field consistency rules detect impossible combinations prior to tabulation.",
  },

  // Survey Design
  {
    key: "sd-1", competencyName: "Survey Design", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Which document defines the target population, observation units, reference period, and data collection mode of a survey?",
    options: ["Survey Methodology & Design Specification", "Payroll Register", "Firewall Policy", "DNS Zone File"],
    correctIndex: 0,
    explanation: "Survey design specifies target population, statistical units, frames, and measurement instruments.",
  },
  {
    key: "sd-2", competencyName: "Survey Design", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Why should survey questions avoid double-barreled phrasing (asking two distinct topics in one item)?",
    options: [
      "Respondents cannot express separate answers, causing measurement error",
      "It shortens questionnaire printing time",
      "It automatically increases sample size",
      "It replaces the sampling frame",
    ],
    correctIndex: 0,
    explanation: "Double-barreled items introduce ambiguity and systematic measurement bias.",
  },
  {
    key: "sd-3", competencyName: "Survey Design", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "When a sampling frame systematically omits informal household enterprises, which survey error increases?",
    options: ["Undercoverage (coverage error)", "Overfitting variance", "Rounding overflow", "CORS error"],
    correctIndex: 0,
    explanation: "Frame omissions create undercoverage bias that weighting alone may not remove without external benchmarks.",
  },

  // Sampling
  {
    key: "sam-1", competencyName: "Sampling", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "In stratified random sampling, what is the primary statistical purpose of stratification?",
    options: [
      "Increase interviewer travel distances",
      "Improve precision of estimators across homogeneous subgroups",
      "Eliminate all sampling weights",
      "Guarantee 100% census enumeration",
    ],
    correctIndex: 1,
    explanation: "Stratification reduces within-stratum variance and guarantees domain representation.",
  },
  {
    key: "sam-2", competencyName: "Sampling", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "How are base design weights derived in a probability sample?",
    options: [
      "Uniform value of 1 for every unit",
      "Inverse of the unit's probability of selection (1 / π_i)",
      "State population divided by GDP",
      "Arbitrary interviewer assignment",
    ],
    correctIndex: 1,
    explanation: "Horvitz-Thompson design weights equal the reciprocal of inclusion probabilities.",
  },
  {
    key: "sam-3", competencyName: "Sampling", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "In a clustered sample with average cluster size m and intra-cluster correlation ρ, what is the design effect (Deff)?",
    options: [
      "1 + (m − 1) × ρ",
      "m / ρ",
      "1 / √N",
      "Variance(SRS) / Variance(Cluster)",
    ],
    correctIndex: 0,
    explanation: "Positive intra-cluster correlation inflates variance by approximately 1 + (m - 1) * rho.",
  },

  // National Accounts
  {
    key: "na-1", competencyName: "National Accounts", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "In the System of National Accounts (SNA 2008), how is Gross Value Added (GVA) computed via the production approach?",
    options: [
      "Gross Output minus Intermediate Consumption",
      "Total Exports minus Imports only",
      "Tax Revenue plus Remittances",
      "Gross Fixed Capital Formation only",
    ],
    correctIndex: 0,
    explanation: "Production-approach GVA equals total output valued appropriately minus intermediate inputs consumed.",
  },
  {
    key: "na-2", competencyName: "National Accounts", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "How is GDP at market prices derived from GVA at basic prices?",
    options: [
      "GVA at basic prices + Product Taxes − Product Subsidies",
      "GVA at basic prices − Production Taxes",
      "GVA at basic prices × Consumer Price Index",
      "Gross National Income − Depreciation only",
    ],
    correctIndex: 0,
    explanation: "Adding net taxes on products (taxes less subsidies) converts GVA basic prices to GDP market prices.",
  },
  {
    key: "na-3", competencyName: "National Accounts", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "Why do national accountants construct constant-price (real) GDP estimates in addition to nominal GDP?",
    options: [
      "To remove general price-level inflation effects and isolate real volume growth",
      "To exclude agricultural production",
      "To double-count intermediate goods",
      "To avoid balancing Supply and Use Tables",
    ],
    correctIndex: 0,
    explanation: "Deflating current-price aggregates removes inflation distortion across periods.",
  },

  // Price Statistics
  {
    key: "ps-1", competencyName: "Price Statistics", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "What distinguishes the Wholesale Price Index (WPI) from the Consumer Price Index (CPI)?",
    options: [
      "WPI tracks bulk/first-transaction producer prices whereas CPI tracks retail prices paid by households (including services)",
      "WPI only includes imports whereas CPI excludes food",
      "Both track only stock market valuations",
      "CPI excludes urban retail outlets",
    ],
    correctIndex: 0,
    explanation: "CPI measures household retail consumption inflation; WPI tracks bulk goods prices prior to retail.",
  },
  {
    key: "ps-2", competencyName: "Price Statistics", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Which index formula uses base-period quantities (q₀) as fixed expenditure weights across periods?",
    options: ["Laspeyres price index", "Paasche quantity index", "Herfindahl concentration index", "Gini coefficient"],
    correctIndex: 0,
    explanation: "The Laspeyres index weights current-to-base price relatives by base-period quantities or shares.",
  },
  {
    key: "ps-3", competencyName: "Price Statistics", difficulty: "ADVANCED", maxMarks: 2,
    prompt: "When a sampled product variety disappears permanently in retail price collection, why is quality adjustment needed before substitution?",
    options: [
      "To separate pure price change from value differences caused by changed specifications",
      "To reset the base year automatically",
      "To omit the item permanently from CPI",
      "To double the item's weight",
    ],
    correctIndex: 0,
    explanation: "Quality adjustment prevents product specification changes from biasing measured inflation.",
  },

  // Labour Statistics
  {
    key: "lab-1", competencyName: "Labour Statistics", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "In PLFS, which measure captures economic activity over a 365-day reference period combining principal and subsidiary work?",
    options: [
      "Current Daily Status (CDS)",
      "Usual Principal and Subsidiary Status (UPSS)",
      "Current Weekly Status (CWS)",
      "Monthly Earnings Ratio",
    ],
    correctIndex: 1,
    explanation: "UPSS captures both usual principal activity and subsidiary work over 365 days.",
  },
  {
    key: "lab-2", competencyName: "Labour Statistics", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "How is the Unemployment Rate (UR) defined in official labour force surveys?",
    options: [
      "(Unemployed Persons / Total Population) × 100",
      "(Unemployed Persons / Labour Force) × 100",
      "(Employed Persons / Total Population) × 100",
      "(Not in Labour Force / Labour Force) × 100",
    ],
    correctIndex: 1,
    explanation: "The unemployment rate measures the unemployed share within the economically active labour force.",
  },

  // R
  {
    key: "r-1", competencyName: "R", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Which CRAN package in R is specifically designed for complex survey variance estimation and weighted estimates?",
    options: ["survey", "ggplot2", "shiny", "knitr"],
    correctIndex: 0,
    explanation: "Lumley's survey package handles stratified, clustered, and replicate-weighted complex survey designs.",
  },
  {
    key: "r-2", competencyName: "R", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "In R dplyr pipelines, which verb summarizes grouped microdata into stratum-level indicators?",
    options: ["summarise() / summarize()", "pivot_longer()", "readLines()", "install.packages()"],
    correctIndex: 0,
    explanation: "group_by() paired with summarise() computes group-level statistical aggregates cleanly.",
  },

  // APIs
  {
    key: "api-1", competencyName: "APIs", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Which HTTP status code indicates that a statistical API request lacks valid authentication credentials?",
    options: ["200 OK", "401 Unauthorized", "404 Not Found", "304 Not Modified"],
    correctIndex: 1,
    explanation: "HTTP 401 indicates missing or invalid authentication credentials.",
  },
  {
    key: "api-2", competencyName: "APIs", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Why do public statistical dissemination APIs enforce pagination and bounded query limits?",
    options: [
      "To prevent memory exhaustion, protect backend stability, and ensure predictable response sizes",
      "To randomize statistical indicators",
      "To disable HTTPS encryption",
      "To avoid returning JSON schemas",
    ],
    correctIndex: 0,
    explanation: "Bounded pagination protects API availability against oversized table scans.",
  },

  // Cybersecurity
  {
    key: "cyb-1", competencyName: "Cybersecurity", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "What is the primary objective of Statistical Disclosure Control (SDC) before microdata dissemination?",
    options: [
      "Prevent re-identification of respondents while preserving analytical utility",
      "Increase compressed ZIP size",
      "Disable database TLS",
      "Publish primary keys verbatim",
    ],
    correctIndex: 0,
    explanation: "SDC protects household and enterprise privacy in published outputs.",
  },
  {
    key: "cyb-2", competencyName: "Cybersecurity", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Under k-anonymity (k >= 3), what guarantee holds for any combination of released quasi-identifiers?",
    options: [
      "Each equivalence class matches at least k distinct records in the microdata",
      "Datasets expire after 3 hours",
      "Every attribute is replaced with random noise without limits",
      "Only 3 columns can be exported",
    ],
    correctIndex: 0,
    explanation: "k-anonymity ensures no individual record is uniquely singled out among fewer than k peers.",
  },

  // Communication
  {
    key: "comm-1", competencyName: "Communication", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "When writing a statistical release note for policymakers, what belongs in the headline summary?",
    options: [
      "The key finding, reference period, unit/scope, and direction of change clearly stated",
      "Raw SQL server stack traces",
      "Unformatted CSV rows",
      "Technical acronyms with no definitions",
    ],
    correctIndex: 0,
    explanation: "Clear policy briefs foreground indicator movement, reference period, and scope accurately.",
  },
  {
    key: "comm-2", competencyName: "Communication", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Why should official statistical releases explicitly document methodology revisions?",
    options: [
      "Transparency enables users to interpret series breaks and maintain institutional trust",
      "To prevent external replication",
      "To omit historical comparisons",
      "To compress metadata files",
    ],
    correctIndex: 0,
    explanation: "Clear revision notices preserve comparability and public trust.",
  },

  // Decision Making
  {
    key: "dec-1", competencyName: "Decision Making", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Before basing a policy intervention on an apparent regional spike in a survey indicator, what should an analyst check first?",
    options: [
      "Sample size, confidence intervals, and any survey-instrument changes in that region",
      "Browser font settings",
      "Whether the chart uses pastel colours",
      "Unverified social media rumours",
    ],
    correctIndex: 0,
    explanation: "Sub-domain spikes may reflect small-sample variance or collection changes rather than true shifts.",
  },
  {
    key: "dec-2", competencyName: "Decision Making", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "When two training or remediation investments compete for budget, how does gap priority guide sequencing?",
    options: [
      "Prioritize competencies with both large skill deficits and high role weight/importance",
      "Select the shortest title alphabetically",
      "Always ignore high-weight role requirements",
      "Randomize allocation regardless of evidence",
    ],
    correctIndex: 0,
    explanation: "Priority weighting targets deficits that carry the greatest role-readiness impact.",
  },

  // Data Privacy
  {
    key: "priv-1", competencyName: "Data Privacy", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "Which principle requires collecting only the personal microdata attributes strictly necessary for a declared statistical purpose?",
    options: ["Data minimization", "Unbounded archiving", "Public password sharing", "Schema duplication"],
    correctIndex: 0,
    explanation: "Data minimization limits collection and exposure of personally identifiable attributes.",
  },
  {
    key: "priv-2", competencyName: "Data Privacy", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Why are direct identifiers removed before analysts query household survey tables?",
    options: [
      "To enforce respondent confidentiality and separate linkage keys from statistical analysis",
      "To erase survey stratum weights",
      "To prevent SQL aggregations",
      "To increase CSV row counts",
    ],
    correctIndex: 0,
    explanation: "De-identification protects survey respondents against accidental or unauthorized disclosure.",
  },

  // Digital Public Infrastructure
  {
    key: "dpi-1", competencyName: "Digital Public Infrastructure", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "What role do open standardized metadata protocols play in national Digital Public Infrastructure (DPI)?",
    options: [
      "They allow registries and statistical agencies to exchange verified data interoperably",
      "They lock datasets into proprietary binary formats",
      "They disable API authentication",
      "They replace sampling frames with random guesses",
    ],
    correctIndex: 0,
    explanation: "Open standards and APIs allow modular public systems to interoperate reliably.",
  },
  {
    key: "dpi-2", competencyName: "Digital Public Infrastructure", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "When connecting administrative registries to statistical pipelines, which safeguard preserves public trust?",
    options: [
      "Audited purpose limitation, encryption in transit, and role-based access control",
      "Allowing anonymous unlogged bulk dumps",
      "Storing database credentials in frontend bundles",
      "Skipping schema validation",
    ],
    correctIndex: 0,
    explanation: "Clear access controls, TLS, and purpose auditing protect registry-based statistics.",
  },

  // Leadership
  {
    key: "lead-1", competencyName: "Leadership", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "When leading a multi-state field survey rollout, what establishes uniform data quality across regional teams?",
    options: [
      "Standardized enumerator training, documented protocols, and routine supervisor back-checks",
      "Allowing each district to redefine questionnaire skips informally",
      "Skipping pilot tests",
      "Reporting only positive states",
    ],
    correctIndex: 0,
    explanation: "Consistent operational standards and field verification prevent interviewer variance.",
  },
  {
    key: "lead-2", competencyName: "Leadership", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "How should a statistical team lead handle a discovered calculation defect prior to scheduled public release?",
    options: [
      "Halt dissemination immediately, document the root cause, fix and re-verify before release",
      "Publish knowingly flawed indicators silently",
      "Delete audit logs",
      "Disable automated tests",
    ],
    correctIndex: 0,
    explanation: "Institutional statistical integrity puts correctness and transparent correction first.",
  },

  // Project Management
  {
    key: "pm-1", competencyName: "Project Management", difficulty: "BEGINNER", maxMarks: 1,
    prompt: "In a statistical survey lifecycle, which milestone validates questionnaire flow, timing, and CAPI validation rules before full launch?",
    options: ["Pre-test / Pilot survey", "Post-release archive", "Final press briefing", "Annual budget closeout"],
    correctIndex: 0,
    explanation: "A pilot test identifies instrument and operational flaws prior to full field deployment.",
  },
  {
    key: "pm-2", competencyName: "Project Management", difficulty: "INTERMEDIATE", maxMarks: 1,
    prompt: "Why do data engineering leads break dissemination schedules into dependency-ordered milestones (ingestion, validation, tabulation, QA)?",
    options: [
      "To surface bottlenecks early and avoid skipping verification under release deadlines",
      "To double manual spreadsheets",
      "To omit schema reviews",
      "To bypass peer sign-off",
    ],
    correctIndex: 0,
    explanation: "Structured dependency tracking keeps verification gates intact across release deadlines.",
  },
];

type CourseCompetencyRepairRule = {
  competencyName: string;
  preferredCourseIds: string[];
  preferredTitles: string[];
  weight: string;
  fallbackCourse?: {
    id: string;
    title: string;
    description: string;
    difficulty: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
    durationHours: string;
    provider: string;
  };
};

const COURSE_COMPETENCY_RULES: CourseCompetencyRepairRule[] = [
  {
    competencyName: "Survey Design",
    preferredCourseIds: ["crs-sampling", "e051d64d-8b75-417f-8eb3-f3b10ad99e5e", "crs-survey-design"],
    preferredTitles: ["Sampling Methods for Household Surveys", "Sampling Theory in Practice", "Survey Design Fundamentals"],
    weight: "0.900",
    fallbackCourse: {
      id: "crs-survey-design",
      title: "Survey Design & Questionnaire Planning",
      description: "Target population definition, sampling frames, questionnaire design, and non-sampling error control.",
      difficulty: "BEGINNER",
      durationHours: "6.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Sampling",
    preferredCourseIds: ["e051d64d-8b75-417f-8eb3-f3b10ad99e5e", "crs-sampling"],
    preferredTitles: ["Sampling Theory in Practice", "Sampling Methods for Household Surveys"],
    weight: "1.000",
    fallbackCourse: {
      id: "crs-sampling",
      title: "Sampling Methods for Household Surveys",
      description: "Stratified, multistage, and cluster sampling weights, variance estimation, and design effects.",
      difficulty: "INTERMEDIATE",
      durationHours: "6.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "National Accounts",
    preferredCourseIds: ["d384e3dc-ced0-45c0-a431-d624a3751053", "crs-na"],
    preferredTitles: ["Introduction to National Accounts", "National Accounts Compilation Workshop"],
    weight: "1.000",
    fallbackCourse: {
      id: "crs-na",
      title: "National Accounts Compilation Workshop",
      description: "SNA 2008 GDP/GVA compilation, basic vs market prices, constant-price deflation, and Supply-Use balancing.",
      difficulty: "INTERMEDIATE",
      durationHours: "8.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Price Statistics",
    preferredCourseIds: ["crs-price-stats"],
    preferredTitles: ["Price Statistics & CPI/WPI Index Compilation"],
    weight: "1.000",
    fallbackCourse: {
      id: "crs-price-stats",
      title: "Price Statistics & CPI/WPI Index Compilation",
      description: "Index number theory, Laspeyres/Paasche formulas, CPI/WPI basket weights, and quality adjustment for official price series.",
      difficulty: "INTERMEDIATE",
      durationHours: "6.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Labour Statistics",
    preferredCourseIds: ["crs-plfs"],
    preferredTitles: ["PLFS Concepts and Tabulation"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-plfs",
      title: "PLFS Concepts and Tabulation",
      description: "Periodic Labour Force Survey concepts (UPSS, CWS, CDS), LFPR, WPR, and unemployment rate estimation.",
      difficulty: "INTERMEDIATE",
      durationHours: "6.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Data Quality",
    preferredCourseIds: ["crs-quality", "crs-sdmx"],
    preferredTitles: ["NQAF and Data Quality Reporting", "SDMX and Metadata for Dissemination"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-quality",
      title: "NQAF and Data Quality Reporting",
      description: "UN National Quality Assurance Framework, statistical edit/imputation rules, and timeliness reporting.",
      difficulty: "INTERMEDIATE",
      durationHours: "5.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Python",
    preferredCourseIds: ["0e96812f-099a-4cb7-b46b-cea1c9ae0612", "crs-python-etl"],
    preferredTitles: ["Python for Data Analysis", "Python ETL for Statistical Pipelines"],
    weight: "1.000",
    fallbackCourse: {
      id: "crs-python-etl",
      title: "Python ETL for Statistical Pipelines",
      description: "Pandas, schema validation, chunked census/survey ingestion, and Parquet statistical workflows.",
      difficulty: "BEGINNER",
      durationHours: "8.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "SQL",
    preferredCourseIds: ["3007f690-5400-46ad-92e3-2851454f3f86", "crs-sql-os"],
    preferredTitles: ["SQL for Statisticians", "SQL for Official Statistics"],
    weight: "1.000",
    fallbackCourse: {
      id: "crs-sql-os",
      title: "SQL for Official Statistics",
      description: "Relational joins, weighted indicator queries, window functions, and safe microdata aggregation.",
      difficulty: "BEGINNER",
      durationHours: "6.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Data Visualization",
    preferredCourseIds: ["crs-viz"],
    preferredTitles: ["Statistical Visualization for Policy Briefs"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-viz",
      title: "Statistical Visualization for Policy Briefs",
      description: "Accurate time-series charts, zero-baseline bar comparisons, and sampling uncertainty visual design.",
      difficulty: "BEGINNER",
      durationHours: "4.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Machine Learning",
    preferredCourseIds: ["crs-aiml", "6a4a4ac3-36e2-4012-923e-298333c130ba"],
    preferredTitles: ["Responsible AI for Official Statistics", "Machine Learning for Official Statistics"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-aiml",
      title: "Responsible AI for Official Statistics",
      description: "Supervised validation splits, balanced metrics, model auditability, and statistical imputation safeguards.",
      difficulty: "INTERMEDIATE",
      durationHours: "8.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "R",
    preferredCourseIds: ["crs-r-survey"],
    preferredTitles: ["Statistical Analysis with R for Official Surveys"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-r-survey",
      title: "Statistical Analysis with R for Official Surveys",
      description: "Data manipulation in tidyverse and complex design-weighted variance estimation using the R survey package.",
      difficulty: "INTERMEDIATE",
      durationHours: "6.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "APIs",
    preferredCourseIds: ["crs-api"],
    preferredTitles: ["Publishing Statistical APIs"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-api",
      title: "Publishing Statistical APIs",
      description: "REST API design, SDMX-JSON contracts, pagination, authentication, and rate-limited dissemination.",
      difficulty: "INTERMEDIATE",
      durationHours: "5.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Cybersecurity",
    preferredCourseIds: ["crs-cyber"],
    preferredTitles: ["Microdata Protection and Cyber Hygiene"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-cyber",
      title: "Microdata Protection and Cyber Hygiene",
      description: "Statistical Disclosure Control (SDC), k-anonymity, access governance, and infrastructure hardening.",
      difficulty: "BEGINNER",
      durationHours: "4.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Data Privacy",
    preferredCourseIds: ["55971934-4753-4571-a9b0-832e14d872c5", "crs-cyber"],
    preferredTitles: ["Data Privacy & Digital Public Infrastructure"],
    weight: "1.000",
    fallbackCourse: {
      id: "crs-data-privacy",
      title: "Data Privacy & Respondent Confidentiality",
      description: "Data minimization, de-identification, DPDP compliance, and safe microdata governance.",
      difficulty: "BEGINNER",
      durationHours: "4.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Digital Public Infrastructure",
    preferredCourseIds: ["55971934-4753-4571-a9b0-832e14d872c5", "crs-dpi"],
    preferredTitles: ["Data Privacy & Digital Public Infrastructure"],
    weight: "0.900",
    fallbackCourse: {
      id: "crs-dpi",
      title: "Digital Public Infrastructure for Statistical Registries",
      description: "Interoperable statistical registries, federated APIs, consent architecture, and open metadata.",
      difficulty: "INTERMEDIATE",
      durationHours: "5.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Communication",
    preferredCourseIds: ["crs-viz", "crs-lead"],
    preferredTitles: ["Statistical Visualization for Policy Briefs", "Leading Statistical Production Teams"],
    weight: "0.750",
    fallbackCourse: {
      id: "crs-comm-stats",
      title: "Communicating Official Statistics Effectively",
      description: "Writing clear statistical releases, revision disclosures, and uncertainty summaries for decision makers.",
      difficulty: "BEGINNER",
      durationHours: "4.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Leadership",
    preferredCourseIds: ["crs-lead"],
    preferredTitles: ["Leading Statistical Production Teams"],
    weight: "0.900",
    fallbackCourse: {
      id: "crs-lead",
      title: "Leading Statistical Production Teams",
      description: "Coordinating multi-state survey rollouts, QA governance, and technical release reviews.",
      difficulty: "INTERMEDIATE",
      durationHours: "4.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Project Management",
    preferredCourseIds: ["crs-pm-stats", "crs-lead"],
    preferredTitles: ["Managing Statistical Survey Operations"],
    weight: "0.900",
    fallbackCourse: {
      id: "crs-pm-stats",
      title: "Managing Statistical Survey Operations",
      description: "Survey lifecycle planning, CAPI pilots, milestone scheduling, and verification gate management.",
      difficulty: "INTERMEDIATE",
      durationHours: "4.00",
      provider: "INTERNAL",
    },
  },
  {
    competencyName: "Decision Making",
    preferredCourseIds: ["crs-decision-analytics"],
    preferredTitles: ["Evidence-Based Statistical Decision Making"],
    weight: "0.950",
    fallbackCourse: {
      id: "crs-decision-analytics",
      title: "Evidence-Based Statistical Decision Making",
      description: "Interpreting survey uncertainty, domain indicators, and structured analytical trade-offs for policy decisions.",
      difficulty: "INTERMEDIATE",
      durationHours: "4.00",
      provider: "INTERNAL",
    },
  },
];

let referenceSeedCheckedAt = 0;

/** Idempotently initializes approved curated questions and real course-competency links in MySQL. */
export async function ensureApprovedQuestionBankAndCourseMappings(
  tx: Transaction,
  options: { force?: boolean } = {},
) {
  const now = Date.now();
  if (!options.force && now - referenceSeedCheckedAt < 60_000) {
    return { skipped: true, questionsInserted: 0, courseMappingsInserted: 0 };
  }

  const allCompetencies = await tx.select({ id: competencies.id, name: competencies.name }).from(competencies);
  const compByNormName = new Map(allCompetencies.map((c) => [c.name.trim().toLocaleLowerCase("en"), c.id]));

  const existingQuestions = await tx.select({ id: questions.id }).from(questions);
  const existingQuestionIds = new Set(existingQuestions.map((q) => q.id));

  let questionsInserted = 0;
  for (const seed of CURATED_APPROVED_QUESTIONS) {
    const competencyId = compByNormName.get(seed.competencyName.trim().toLocaleLowerCase("en"));
    if (!competencyId) continue;
    const id = stableReferenceId("curated-question", seed.key);
    if (existingQuestionIds.has(id)) continue;

    await tx.insert(questions).values({
      id,
      questionType: "MCQ",
      prompt: seed.prompt,
      options: seed.options,
      correctOptionId: String(seed.correctIndex),
      explanation: seed.explanation,
      difficulty: seed.difficulty,
      competencyId,
      maxMarks: seed.maxMarks ?? 1,
      source: "CURATED",
      qualityScore: "0.950",
      reviewStatus: "APPROVED",
    });
    existingQuestionIds.add(id);
    questionsInserted += 1;
  }

  const allCourses = await tx.select({ id: courses.id, title: courses.title, isAvailable: courses.isAvailable }).from(courses);
  const courseById = new Map(allCourses.map((c) => [c.id, c]));
  const courseByTitle = new Map(allCourses.map((c) => [c.title.trim().toLocaleLowerCase("en"), c]));

  const existingMappings = await tx
    .select({ courseId: courseCompetencies.courseId, competencyId: courseCompetencies.competencyId })
    .from(courseCompetencies);
  const mappingPairs = new Set(existingMappings.map((m) => `${m.courseId}::${m.competencyId}`));

  let courseMappingsInserted = 0;
  for (const rule of COURSE_COMPETENCY_RULES) {
    const competencyId = compByNormName.get(rule.competencyName.trim().toLocaleLowerCase("en"));
    if (!competencyId) continue;

    let matchedCourseIds = [
      ...rule.preferredCourseIds.filter((id) => courseById.has(id)),
      ...rule.preferredTitles
        .map((title) => courseByTitle.get(title.trim().toLocaleLowerCase("en"))?.id)
        .filter((id): id is string => Boolean(id)),
    ];
    matchedCourseIds = [...new Set(matchedCourseIds)];

    if (matchedCourseIds.length === 0 && rule.fallbackCourse) {
      const fb = rule.fallbackCourse;
      if (!courseById.has(fb.id)) {
        await tx.insert(courses).values({
          id: fb.id,
          title: fb.title,
          description: fb.description,
          provider: fb.provider,
          externalId: fb.id,
          durationHours: fb.durationHours,
          difficulty: fb.difficulty,
          isAvailable: true,
          source: "CURATED_REFERENCE",
        });
        courseById.set(fb.id, { id: fb.id, title: fb.title, isAvailable: true });
      }
      matchedCourseIds = [fb.id];
    }

    for (const courseId of matchedCourseIds) {
      const key = `${courseId}::${competencyId}`;
      if (mappingPairs.has(key)) continue;
      await tx.insert(courseCompetencies).values({
        id: stableReferenceId("course-competency", `${courseId}:${competencyId}`),
        courseId,
        competencyId,
        coverageWeight: rule.weight,
      });
      mappingPairs.add(key);
      courseMappingsInserted += 1;
    }
  }

  referenceSeedCheckedAt = now;
  return { skipped: false, questionsInserted, courseMappingsInserted };
}
