import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getLiveSkillGapsForLearner } from "@/lib/recommendations/live-service";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });

  const result = await getLiveSkillGapsForLearner(session.id);
  if (!result.ok) return NextResponse.json({
    error: result.error,
    currentRole: result.currentRole ?? null,
    targetRole: result.targetRole ?? null,
    roles: result.roles ?? [],
  }, { status: result.status });
  return NextResponse.json({ success: true, ...result.data });
}
