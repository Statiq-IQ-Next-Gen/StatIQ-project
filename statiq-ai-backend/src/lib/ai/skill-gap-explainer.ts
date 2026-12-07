import type { SkillGap } from "../competency/gap-engine";

/** Deterministic explanation over the already-authorized gap calculation. */
export async function explainSkillGaps(
  _userId: string,
  currentRole: string,
  targetRole: string,
  gaps: SkillGap[],
): Promise<string> {
  if (gaps.length === 0) {
    return `A competency gap analysis is not available yet for ${targetRole || "the selected target role"}. Check that role requirements and assessment evidence are configured.`;
  }

  const assessed = gaps.filter((gap) => Number.isFinite(gap.currentScore));
  const priorities = assessed.filter((gap) => gap.gap > 0).sort((a, b) => b.priority - a.priority).slice(0, 5);
  const strengths = assessed.filter((gap) => gap.gap === 0).slice(0, 5);
  const opening = currentRole
    ? `Based on the available competency records, this compares ${currentRole} with the target role ${targetRole || "selected role"}.`
    : `Based on the available competency records for the target role ${targetRole || "selected role"}.`;
  const gapText = priorities.length
    ? ` Areas with a positive calculated gap include ${priorities.map((gap) => `${gap.competencyName} (${gap.currentScore} current, ${gap.requiredLevel} required)`).join("; ")}.`
    : " No positive gaps were found among the assessed competencies in this result.";
  const strengthText = strengths.length
    ? ` Competencies meeting the listed requirement include ${strengths.map((gap) => gap.competencyName).join(", ")}.`
    : " No competencies meeting the listed requirements were found in this result.";
  return `${opening}${gapText}${strengthText} Scores and priorities come from the existing deterministic competency calculation; unassessed competencies are not inferred here.`;
}
