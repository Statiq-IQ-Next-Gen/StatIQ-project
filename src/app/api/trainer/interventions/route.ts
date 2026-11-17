import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import {
  getInterventionsDashboardSummary,
  getEnrichedInterventionsList,
  createTrainingIntervention,
} from "@/lib/services/intervention-service";
import { getDb, hasDb } from "@/db/client";
import { trainingInterventions } from "@/db/schema";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "ALL";
  const competencyId = searchParams.get("competencyId") || "ALL";
  const priority = searchParams.get("priority") || "ALL";
  const cohortId = searchParams.get("cohortId") || "ALL";
  const search = searchParams.get("search") || "";
  const employeeId = searchParams.get("employeeId");

  const kpis = getInterventionsDashboardSummary();
  const list = getEnrichedInterventionsList({
    status: employeeId ? "ALL" : status,
    competencyId,
    priority,
    cohortId,
    search,
  });

  const filtered = employeeId ? list.filter((i) => i.employeeId === employeeId) : list;

  return NextResponse.json({
    kpis,
    interventions: filtered,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      title,
      description,
      objective,
      expectedOutcome,
      category = "SKILL_GAP_REMEDIATION",
      priority = "MEDIUM",
      employeeId,
      competencyId,
      courseId,
      assessmentId,
      assignmentId,
      cohortId,
      departmentId,
      startDate,
      deadline,
      targetCompletionDate,
      instructions,
      targetScore = 75,
      activities = [],
      allowDuplicate = false,
    } = body;

    if (!employeeId || !competencyId) {
      return NextResponse.json(
        { error: "employeeId and competencyId are required" },
        { status: 400 }
      );
    }

    const created = createTrainingIntervention({
      title: title || `Targeted Remediation: ${competencyId}`,
      description,
      objective: objective || `Remediate competency deficit in ${competencyId}`,
      expectedOutcome,
      category,
      priority,
      trainerId: session.id || "usr-trainer",
      trainerName: session.name || "Dr. Rajeshwar Rao",
      employeeId,
      competencyId,
      courseId,
      assessmentId,
      assignmentId,
      cohortId,
      departmentId,
      startDate,
      deadline: deadline || new Date(Date.now() + 14 * 86400000).toISOString(),
      targetCompletionDate,
      instructions,
      targetScore: Number(targetScore),
      activities,
      allowDuplicate,
    });

    // Mirror to MySQL if connected
    if (hasDb()) {
      try {
        const sqlDb = getDb();
        await sqlDb.insert(trainingInterventions).values({
          id: created.id,
          title: created.title,
          description: created.description,
          objective: created.objective,
          expectedOutcome: created.expectedOutcome,
          category: created.category,
          priority: created.priority || "MEDIUM",
          trainerId: created.trainerId,
          trainerName: created.trainerName,
          employeeId: created.employeeId,
          competencyId: created.competencyId,
          courseId: created.courseId || null,
          assessmentId: created.assessmentId || null,
          assignmentId: created.assignmentId || null,
          cohortId: created.cohortId || null,
          departmentId: created.departmentId || null,
          status: created.status,
          startDate: created.startDate ? new Date(created.startDate) : new Date(),
          deadline: created.deadline ? new Date(created.deadline) : null,
          targetCompletionDate: created.targetCompletionDate
            ? new Date(created.targetCompletionDate)
            : null,
          instructions: created.instructions,
          initialScore: created.initialScore,
          requiredScore: created.requiredScore,
          initialGap: created.initialGap,
          targetScore: created.targetScore,
          assignedAt: new Date(created.assignedAt),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      } catch (dbErr) {
        console.warn("MySQL sync warning for intervention creation:", dbErr);
      }
    }

    return NextResponse.json({ success: true, intervention: created }, { status: 201 });
  } catch (err: any) {
    console.error("Intervention creation error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create intervention" },
      { status: 400 }
    );
  }
}
