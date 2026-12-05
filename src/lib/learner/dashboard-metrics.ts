export interface LearnerCompetencyEvidence {
  domain: string | null | undefined;
  assessed: boolean;
  currentScore: number | null;
}

export interface LearnerDomainScore {
  categoryId: string;
  name: string;
  score: number;
  assessedCount: number;
}

/** Average only recorded assessment evidence; a genuine score of zero remains visible. */
export function aggregateAssessedCompetenciesByDomain(
  competencies: LearnerCompetencyEvidence[],
): LearnerDomainScore[] {
  const totals = new Map<string, { scoreTotal: number; count: number }>();
  for (const competency of competencies) {
    if (!competency.assessed || competency.currentScore === null || !Number.isFinite(competency.currentScore)) continue;
    const domain = competency.domain?.trim();
    if (!domain) continue;
    const total = totals.get(domain) ?? { scoreTotal: 0, count: 0 };
    total.scoreTotal += competency.currentScore;
    total.count += 1;
    totals.set(domain, total);
  }

  return [...totals.entries()]
    .map(([name, total]) => ({ categoryId: name, name, score: total.scoreTotal / total.count, assessedCount: total.count }))
    .sort((left, right) => left.name.localeCompare(right.name));
}
