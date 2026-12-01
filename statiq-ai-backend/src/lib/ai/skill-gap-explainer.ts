import { createCompletion } from "./nextgen-client";
import type { SkillGap } from "../competency/gap-engine";

const QWEN_SKILL_GAP_SYSTEM_PROMPT = `You are StatIQ AI's Official Career Advisor.
You are explaining validated competency skill gaps for a user trying to reach their Target Role.

GROUNDING RULES:
1. Do NOT introduce any numeric competency score, requirement, gap, or percentage that does not exist in the structured JSON.
2. Do NOT invent fake courses or fake learning history.
3. You must explain what the gaps mean for the target role, why the high priority gaps matter, and highlight the user's strengths (no gap).
4. Keep your tone objective, rigorous, encouraging, and professional.
5. If the user has no gaps, congratulate them on being fully competent for the target role.
6. The output should be a single, cohesive 2-3 paragraph explanation. Avoid using Markdown tables or repetitive lists. Ensure it reads like a personalized career advisory memo.`;

export async function explainSkillGaps(
  userId: string,
  currentRole: string,
  targetRole: string,
  gaps: SkillGap[]
): Promise<string> {
  // Filter out noise to avoid blowing up context or confusing the LLM
  const highPriority = gaps.filter((g) => g.gap > 0).sort((a, b) => b.priority - a.priority).slice(0, 5);
  const strengths = gaps.filter((g) => g.gap === 0);

  const structuredData = {
    currentRole: currentRole || "Unknown",
    targetRole: targetRole || "Unknown",
    topPriorityGaps: highPriority.map(g => ({
      competency: g.competencyName,
      domain: g.domain,
      current: g.currentScore,
      target: g.requiredLevel,
      gap: g.gap
    })),
    strengths: strengths.map(g => g.competencyName)
  };

  const explainRes = await createCompletion([
    { role: "system", content: QWEN_SKILL_GAP_SYSTEM_PROMPT },
    { role: "user", content: `Explain my skill gap analysis results. Here is the validated data:\n${JSON.stringify(structuredData, null, 2)}` },
  ], { temperature: 0.2, userId });
  return explainRes.content;
}
