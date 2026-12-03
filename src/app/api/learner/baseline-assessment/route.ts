import { NextResponse } from "next/server";
import { getDb, hasDb } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { loadMySqlRecommendationData } from "@/lib/recommendations/mysql-live-data";
import { prepareRoleBaselineAssessmentForLearner } from "@/lib/assessment/baseline-builder";
import { PUBLIC_LEARNER_ORGANIZATION } from "@/lib/auth/public-learner";
import { ensurePublicLearningCatalogue } from "@/lib/recommendations/public-learning-catalogue";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
  if (!hasDb()) return NextResponse.json({ error: "Assessment database is unavailable" }, { status: 503 });

  const data = await loadMySqlRecommendationData(session.id);
  if (!data) return NextResponse.json({ error: "Learner profile is not linked" }, { status: 404 });
  if (!data.targetRole) return NextResponse.json({ baselineAssessment: null, reason: "NO_TARGET_ROLE" });

  if (data.employee.organizationId === PUBLIC_LEARNER_ORGANIZATION.id) {
    await getDb().transaction((tx) => ensurePublicLearningCatalogue(tx, data.employee.organizationId));
  }

  const baselineAssessment = await prepareRoleBaselineAssessmentForLearner({
    employeeId: data.employee.id,
    organizationId: data.employee.organizationId,
    targetRoleId: data.targetRole.id,
  });

  return NextResponse.json({ success: true, baselineAssessment });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "LEARNER") return NextResponse.json({ error: "Learner account required" }, { status: 403 });
  if (!hasDb()) return NextResponse.json({ error: "Assessment database is unavailable" }, { status: 503 });

  const body = await request.json().catch(() => ({})) as { forceNew?: boolean };
  const data = await loadMySqlRecommendationData(session.id);
  if (!data) return NextResponse.json({ error: "Learner profile is not linked" }, { status: 404 });
  if (!data.targetRole) {
    return NextResponse.json({ error: "Select a target role before preparing a baseline assessment" }, { status: 409 });
  }

  if (data.employee.organizationId === PUBLIC_LEARNER_ORGANIZATION.id) {
    await getDb().transaction((tx) => ensurePublicLearningCatalogue(tx, data.employee.organizationId));
  }

  const baselineAssessment = await prepareRoleBaselineAssessmentForLearner({
    employeeId: data.employee.id,
    organizationId: data.employee.organizationId,
    targetRoleId: data.targetRole.id,
    forceNew: body.forceNew === true,
  });

  return NextResponse.json({ success: true, baselineAssessment });
}
