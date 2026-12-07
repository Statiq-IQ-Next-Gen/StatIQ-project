import { z } from "zod";

export async function generateMcqsWithAI(input: {
  topic: string;
  competencyId: string;
  difficulty: "easy" | "medium" | "hard";
  count: number;
  sourceExcerpt?: string;
  sourceDocId?: string;
  sourceEvidence?: {
    document_id: string;
    title: string;
    publisher: string;
    source_url: string;
    source_classification: string;
    content: string;
  };
  userId: string;
}) {
  const requestedCount = Math.max(1, Math.min(input.count || 5, 20));

  // If requesting more than 10 questions, batch requests in parallel chunks of 10
  if (requestedCount > 10) {
    const batchSize = 10;
    const numBatches = Math.ceil(requestedCount / batchSize);
    const combined: any[] = [];
    for (let bIndex = 0; bIndex < numBatches; bIndex++) {
      const thisBatchCount = Math.min(batchSize, requestedCount - bIndex * batchSize);
      const result = await generateSingleBatchWithAI({
        ...input,
        count: thisBatchCount,
        batchIndex: bIndex,
      });
      combined.push(...result);
    }

    if (combined.length >= requestedCount) {
      return combined.slice(0, requestedCount);
    } else if (combined.length > 0) {
      throw new Error("LOCAL_MODEL_UNAVAILABLE");
    }
  } else {
    const singleResult = await generateSingleBatchWithAI({ ...input, count: requestedCount, batchIndex: 0 });
    if (singleResult && singleResult.length === requestedCount) {
      return singleResult.slice(0, requestedCount);
    }
  }

  throw new Error("LOCAL_MODEL_UNAVAILABLE");
}

async function generateSingleBatchWithAI(input: {
  topic: string;
  competencyId: string;
  difficulty: "easy" | "medium" | "hard";
  count: number;
  sourceExcerpt?: string;
  sourceDocId?: string;
  sourceEvidence?: {
    document_id: string;
    title: string;
    publisher: string;
    source_url: string;
    source_classification: string;
    content: string;
  };
  userId: string;
  batchIndex?: number;
}) {
  const count = Math.max(1, Math.min(input.count, 10));
  const batchOffset = (input.batchIndex || 0) * 10;

  const prompt = `You are a Senior Statistical Assessment Specialist for India's National Statistical System (MoSPI).
Generate ${count} distinct, high-quality, technically rigorous Multiple Choice Questions (MCQs) for the topic: "${input.topic}".
Competency Domain: ${input.competencyId}. Target Difficulty: ${input.difficulty}.
${input.sourceExcerpt ? `Grounding Source Context:\n"""${input.sourceExcerpt}"""` : ""}

Rules for each MCQ:
1. Must have exactly 4 options.
2. Only 1 option is unequivocally correct.
3. Correct index is 0, 1, 2, or 3.
4. Answer MUST be supported by the Grounding Source Context. Do not hallucinate.

Return ONLY a valid JSON object matching this schema:
{
  "questions": [
    {
      "prompt": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Explanation here..."
    }
  ]
}`;

  try {
    const { createCompletion } = await import("@/lib/ai/nextgen-client");
    const completion = await createCompletion([
          { role: "system", content: "You are an official psychometric exam designer. Always return pure JSON matching the requested schema." },
          { role: "user", content: prompt },
        ], {
          temperature: 0.2, max_tokens: 512, userId: input.userId,
          policyContext: {
            purpose: "quiz_generation",
            question: `Generate exactly ${count} statistical assessment questions about ${input.topic} for competency ${input.competencyId} at ${input.difficulty} difficulty using the supplied source.`,
            evidence: input.sourceEvidence ? [{ kind: "document", ...input.sourceEvidence }] : [],
          },
        });

    let rawContent = completion.content || "{}";
    
    // Qwen sometimes wraps JSON in markdown blocks
    if (rawContent.startsWith("\`\`\`json")) {
      rawContent = rawContent.replace(/^\`\`\`json\n/, "").replace(/\n\`\`\`$/, "");
    } else if (rawContent.startsWith("\`\`\`")) {
      rawContent = rawContent.replace(/^\`\`\`\n/, "").replace(/\n\`\`\`$/, "");
    }

    const parsed = z.object({
      questions: z.array(z.object({
        prompt: z.string().trim().min(1).max(1000),
        options: z.tuple([z.string().trim().min(1), z.string().trim().min(1), z.string().trim().min(1), z.string().trim().min(1)]),
        correctIndex: z.number().int().min(0).max(3),
        explanation: z.string().trim().min(1).max(2000),
      })).length(count),
    }).parse(JSON.parse(rawContent.trim()));
    if (parsed.questions.length === count) {
      return parsed.questions.map((q, i) => ({
        id: `ai-gen-${Date.now()}-${batchOffset + i}`,
        competencyId: input.competencyId,
        difficulty: input.difficulty,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        sourceDocumentId: input.sourceDocId || "",
        status: "review" as const,
      }));
    }
  } catch (error) {
    console.warn("[QUIZ_GEN] Self-hosted Qwen batch failed", { errorType: error instanceof Error ? error.name : "unknown" });
    throw new Error("LOCAL_MODEL_UNAVAILABLE");
  }
  throw new Error("LOCAL_MODEL_UNAVAILABLE");
}

export function generateMcqs(input: {
  topic: string;
  competencyId: string;
  difficulty: "easy" | "medium" | "hard";
  count: number;
  sourceExcerpt?: string;
  sourceDocId?: string;
}) {
  const schema = z.object({
    topic: z.string().min(2),
    competencyId: z.string(),
    difficulty: z.enum(["easy", "medium", "hard"]),
    count: z.number().int().min(1).max(50),
  });
  schema.parse({ ...input, count: Math.max(1, Math.min(input.count || 5, 50)) });

  const statisticalQuestionBank = [
    {
      prompt: `In the context of ${input.topic}, what is the primary methodology recommended by MoSPI for compiling index numbers (such as WPI/CPI)?`,
      options: [
        "Unweighted arithmetic mean of price relatives without item basket revision.",
        "Laspeyres formula with base-year weights, chaining, and geometric mean for micro-items.",
        "Simple median price aggregation across all state centers.",
        "Harmonic mean of maximum retail prices without quality adjustments.",
      ],
      correctIndex: 1,
      explanation: "Official Indian price indices (WPI, CPI) predominantly utilize Laspeyres base-weighted formulation with item-level geometric mean aggregation.",
    },
    {
      prompt: `When conducting large-scale sample surveys like PLFS or HCES under ${input.topic}, how are sampling weights (Multipliers) determined?`,
      options: [
        "Uniform multiplier of 1.0 is assigned to every surveyed household.",
        "Inverse of the inclusion probability based on the multi-stage stratified sample design.",
        "Weights are determined arbitrarily by the field investigator during data entry.",
        "Only self-weighting designs are permitted without post-stratification.",
      ],
      correctIndex: 1,
      explanation: "Sampling multipliers in NSSO surveys reflect the inverse probability of selection at each stage of the stratified multi-stage design.",
    },
    {
      prompt: `For ${input.topic}, how should outliers in Annual Survey of Industries (ASI) unit-record data be validated?`,
      options: [
        "Instantly delete any record where gross output deviates by more than 10%.",
        "Verify against previous round panel data, physical input ratios (e.g., fuel/power consumption), and contact unit if unverified.",
        "Replace raw figures with synthetic averages generated by a neural model.",
        "Exclude all micro and small enterprise returns from aggregate tabulation.",
      ],
      correctIndex: 1,
      explanation: "ASI validation protocols require cross-referencing input-output technical coefficients (power, raw material vs output) before imputation or editing.",
    },
    {
      prompt: `Under ${input.topic} data governance protocols, what is the mandatory measure before releasing public microdata?`,
      options: [
        "Direct publication with full enterprise GSTIN and geo-coordinates intact.",
        "Statistical disclosure control (SDC), identifier masking, and top-coding of sensitive economic variables.",
        "Distributing raw databases via unauthenticated HTTP endpoints.",
        "Publishing only aggregate PDF press releases with no microdata access.",
      ],
      correctIndex: 1,
      explanation: "National Data Sharing and Accessibility Policy (NDSAP) requires Statistical Disclosure Control (SDC) to prevent unit re-identification.",
    },
    {
      prompt: `In National Accounts Statistics (NAS) relevant to ${input.topic}, how is Gross Value Added (GVA) at basic prices computed from GDP at market prices?`,
      options: [
        "GVA = GDP + Product Taxes - Product Subsidies",
        "GVA = GDP - Product Taxes + Product Subsidies",
        "GVA = GDP + Intermediate Consumption - Gross Capital Formation",
        "GVA = GDP / Total Working-Age Population",
      ],
      correctIndex: 1,
      explanation: "GVA at basic prices = GDP at market prices - Product Taxes + Product Subsidies, in accordance with SNA 2008 guidelines.",
    },
    {
      prompt: `When analyzing Periodic Labour Force Survey (PLFS) data for ${input.topic}, how is Usual Principal and Subsidiary Status (UPSS) worker status defined?`,
      options: [
        "A person who worked for at least 1 hour in the reference week.",
        "A person who was engaged in economic activity for a major part of the 365 days or for at least 30 days in subsidiary status.",
        "Only persons with formal written contracts and provident fund contributions.",
        "Any individual registered in the National Career Service (NCS) portal.",
      ],
      correctIndex: 1,
      explanation: "UPSS categorizes an individual as employed if they worked for the major time of the preceding 365 days (Principal) or at least 30 days in a subsidiary economic capacity.",
    },
    {
      prompt: `In stratified two-stage sampling for ${input.topic}, what constitutes the Primary Sampling Unit (PSU) in rural and urban sectors respectively?`,
      options: [
        "Rural: Individual Household; Urban: Commercial Establishment",
        "Rural: Census Village; Urban: Urban Frame Survey (UFS) Block",
        "Rural: District; Urban: Municipal Corporation Ward",
        "Rural: Gram Panchayat Member; Urban: Residential Society",
      ],
      correctIndex: 1,
      explanation: "In NSS surveys, the PSU is typically the Census Village in rural areas and the Urban Frame Survey (UFS) block in urban areas.",
    },
    {
      prompt: `Which statistical test is most appropriate when assessing variance equality across NSS sub-rounds for ${input.topic}?`,
      options: [
        "Paired t-test without degrees of freedom correction",
        "Levene's test or Bartlett's test for homogeneity of variances",
        "Simple Spearman rank correlation between sample weights",
        "Durbin-Watson test for first-order autocorrelation",
      ],
      correctIndex: 1,
      explanation: "Levene's test assesses whether multiple sub-round subsamples have equal variances across survey strata.",
    },
    {
      prompt: `For Index of Industrial Production (IIP) compilation in ${input.topic}, how are item weights distributed across mining, manufacturing, and electricity sectors?`,
      options: [
        "Equal weights of 33.33% to each sector regardless of GVA contribution.",
        "Proportional to their Gross Value Added (GVA) contributions in the base year.",
        "Determined by physical output tonnage during the current calendar month.",
        "Adjusted dynamically based on daily wholesale commodity market quotes.",
      ],
      correctIndex: 1,
      explanation: "Sectoral weights in IIP correspond strictly to the relative GVA share derived from National Accounts in the selected base year.",
    },
    {
      prompt: `When handling missing microdata values in household consumption surveys for ${input.topic}, what is the standard imputation approach?`,
      options: [
        "Discarding all records that contain any missing entry (complete-case omission).",
        "Hot-deck imputation or donor matching within the same stratum and expenditure class.",
        "Replacing all blanks with overall national mean expenditure.",
        "Setting missing values unconditionally to zero.",
      ],
      correctIndex: 1,
      explanation: "Hot-deck imputation replaces missing items with observed responses from a donor household within the same stratum/demographic cell.",
    },
    {
      prompt: `In the Generic Statistical Business Process Model (GSBPM) applied to ${input.topic}, which phase immediately precedes 'Analyze'?`,
      options: [
        "Specify Needs",
        "Process (data integration, coding, imputation, and validation)",
        "Disseminate",
        "Evaluate",
      ],
      correctIndex: 1,
      explanation: "GSBPM Phase 5 (Process) covers data cleaning, editing, integration, and aggregation prior to Phase 6 (Analyze).",
    },
    {
      prompt: `Under ${input.topic}, what is the significance of the Sub-Sample Multiplier (Multiplier) adjustment in NSS pooling exercises?`,
      options: [
        "It doubles the sample count to artificially inflate sample size.",
        "It harmonizes Central and State sample estimates for pooled district-level precision.",
        "It converts monthly expenditure into annual constant US Dollars.",
        "It eliminates all non-sampling errors completely.",
      ],
      correctIndex: 1,
      explanation: "Pooling Central and State NSS samples requires matching multiplier weights to generate unified, robust district-level estimates.",
    },
    {
      prompt: `When calculating Consumer Price Index (CPI) item relatives for ${input.topic}, how are geometric means calculated across sample retail price quotations?`,
      options: [
        "GM = exp( (1/n) * sum( ln( p_it / p_i0 ) ) )",
        "GM = sum( p_it * q_i0 ) / sum( p_i0 * q_i0 )",
        "GM = (max(p_it) + min(p_it)) / 2",
        "GM = median(p_it) / mean(p_i0)",
      ],
      correctIndex: 0,
      explanation: "Micro-level item price relatives use the Jevons elementary index formulation based on the geometric mean of price ratios.",
    },
    {
      prompt: `For ${input.topic}, how is Design Effect (Deff) utilized in assessing survey sampling efficiency?`,
      options: [
        "Ratio of the complex design variance to the variance under simple random sampling (SRS) with the same sample size.",
        "Total number of primary sampling units divided by total households.",
        "The difference between mean response rate and non-contact rate.",
        "The ratio of interview duration to questionnaire length.",
      ],
      correctIndex: 0,
      explanation: "Deff = Var_complex / Var_SRS; values > 1 indicate clustering effect on survey estimator variance.",
    },
    {
      prompt: `In MoSPI Data Informatics standards for ${input.topic}, which metadata exchange standard is prescribed for statistical data and metadata?`,
      options: [
        "SDMX (Statistical Data and Metadata eXchange) and DDI (Data Documentation Initiative)",
        "Raw comma-separated plain text without dictionary tags",
        "Proprietary encrypted binary spreadsheet formats",
        "Unstructured HTML tables without variable classifications",
      ],
      correctIndex: 0,
      explanation: "SDMX and DDI are global ISO-certified standards adopted by MoSPI for automated statistical metadata cataloguing and open data APIs.",
    },
  ];

  const count = Math.max(1, Math.min(input.count || 5, 50));
  return Array.from({ length: count }, (_, index) => {
    const base = statisticalQuestionBank[index % statisticalQuestionBank.length];
    const qNum = index + 1;
    return {
      id: `gen-${Date.now()}-${index}`,
      competencyId: input.competencyId,
      difficulty: input.difficulty,
      prompt: index >= statisticalQuestionBank.length
        ? `[Question ${qNum}] Regarding ${input.topic} (Case ${qNum}): ${base.prompt}`
        : base.prompt,
      options: base.options,
      correctIndex: base.correctIndex,
      explanation: base.explanation,
      sourceDocumentId: input.sourceDocId || "mospi-official-handbook",
      status: "review" as const,
    };
  });
}

export function validateQuestion(question: {
  options: string[];
  correctIndex: number;
  prompt: string;
  sourceDocumentId?: string;
}) {
  const issues: string[] = [];
  if (question.options.length !== 4) issues.push("MCQ must have exactly four options.");
  if (new Set(question.options.map((item) => item.trim().toLowerCase())).size !== question.options.length) {
    issues.push("Duplicate options detected.");
  }
  if (question.correctIndex < 0 || question.correctIndex >= question.options.length) {
    issues.push("Correct answer index is invalid.");
  }
  if (question.prompt.trim().length < 12) issues.push("Stem is too short or ambiguous.");
  if (!question.sourceDocumentId) issues.push("Missing source grounding.");
  return { ok: issues.length === 0, issues };
}
