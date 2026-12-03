import { scoreFromAssessment } from "@/lib/competency/engine";

export interface QuestionScoringInput {
  questionId: string;
  competencyId: string;
  competencyName?: string;
  maxMarks: number;
  isCorrect: boolean;
  secondaryCompetencies?: Array<{ competencyId: string; weight: number }>;
}

export interface CompetencyAttemptScore {
  competencyId: string;
  competencyName: string;
  questionCount: number;
  earnedMarks: number;
  maxMarks: number;
  assessedScorePercent: number;
  oldScore: number | null;
  newScore: number;
  assessmentWeightUsed: number;
}

export interface OverallAttemptScoringResult {
  totalEarnedMarks: number;
  totalMaxMarks: number;
  scorePercent: number;
  competencyBreakdown: CompetencyAttemptScore[];
}

/**
 * Computes overall mark-weighted assessment score and per-competency scores
 * using Competency Score = (Earned Marks / Max Marks) * 100 and the approved 0.4
 * reassessment weight when prior assessed evidence exists.
 */
export function calculateCompetencyAttemptScores(input: {
  items: QuestionScoringInput[];
  priorScores: Map<string, number | null>;
  competencyNames?: Map<string, string>;
  assessmentWeight?: number;
}): OverallAttemptScoringResult {
  const assessmentWeight = input.assessmentWeight ?? 0.4;
  let totalEarnedMarks = 0;
  let totalMaxMarks = 0;

  const buckets = new Map<
    string,
    { earnedMarks: number; maxMarks: number; questionCount: number }
  >();

  for (const item of input.items) {
    const marks = Number.isFinite(item.maxMarks) && item.maxMarks > 0 ? item.maxMarks : 1;
    const earned = item.isCorrect ? marks : 0;
    totalMaxMarks += marks;
    totalEarnedMarks += earned;

    const secondaries = (item.secondaryCompetencies ?? []).filter(
      (s) => s.competencyId && Number.isFinite(s.weight) && s.weight > 0 && s.weight <= 1,
    );
    const secondaryWeightSum = Math.min(
      1,
      secondaries.reduce((sum, s) => sum + s.weight, 0),
    );
    const primaryWeight = Math.max(0, 1 - secondaryWeightSum);

    const allocations: Array<{ competencyId: string; share: number }> = [];
    if (primaryWeight > 0) {
      allocations.push({ competencyId: item.competencyId, share: primaryWeight });
    }
    for (const sec of secondaries) {
      allocations.push({ competencyId: sec.competencyId, share: sec.weight });
    }

    for (const alloc of allocations) {
      const current = buckets.get(alloc.competencyId) ?? {
        earnedMarks: 0,
        maxMarks: 0,
        questionCount: 0,
      };
      current.maxMarks += marks * alloc.share;
      current.earnedMarks += earned * alloc.share;
      current.questionCount += 1;
      buckets.set(alloc.competencyId, current);
    }
  }

  const scorePercent =
    totalMaxMarks > 0 ? Math.round((totalEarnedMarks / totalMaxMarks) * 100) : 0;

  const competencyBreakdown: CompetencyAttemptScore[] = [...buckets.entries()].map(
    ([competencyId, bucket]) => {
      const assessedScorePercent =
        bucket.maxMarks > 0
          ? Math.round((bucket.earnedMarks / bucket.maxMarks) * 100)
          : 0;
      const prior = input.priorScores.get(competencyId) ?? null;
      const hasPrior = prior !== null;
      const newScore = Math.round(
        scoreFromAssessment({
          currentScore: prior,
          assessmentScore: assessedScorePercent,
          assessmentWeight,
        }),
      );
      return {
        competencyId,
        competencyName: input.competencyNames?.get(competencyId) ?? competencyId,
        questionCount: bucket.questionCount,
        earnedMarks: Number(bucket.earnedMarks.toFixed(3)),
        maxMarks: Number(bucket.maxMarks.toFixed(3)),
        assessedScorePercent,
        oldScore: prior,
        newScore,
        assessmentWeightUsed: hasPrior ? assessmentWeight : 1.0,
      };
    },
  );

  return {
    totalEarnedMarks,
    totalMaxMarks,
    scorePercent,
    competencyBreakdown,
  };
}
