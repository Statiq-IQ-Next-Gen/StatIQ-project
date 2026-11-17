import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import {
  getAssignmentsDashboardSummary,
  getEnrichedAssignmentsList,
  createNewAssignment,
} from "@/lib/services/assignment-service";
import { getDb, hasDb } from "@/db/client";
import { assignments, assignmentActivityLogs } from "@/db/schema";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "ALL";
  const type = searchParams.get("type") || "ALL";
  const cohortId = searchParams.get("cohortId") || undefined;
  const competencyId = searchParams.get("competencyId") || undefined;
  const search = searchParams.get("search") || "";

  const kpis = getAssignmentsDashboardSummary();
  const list = getEnrichedAssignmentsList({
    status,
    type,
    cohortId,
    competencyId,
    search,
  });

  return NextResponse.json({
    kpis,
    assignments: list,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const created = createNewAssignment({
      ...body,
      trainerId: session.id || "usr-trainer",
    });

    // Mirror to MySQL if connected
    if (hasDb()) {
      try {
        const sqlDb = getDb();
        await sqlDb.insert(assignments).values({
          id: created.id,
          title: created.title,
          code: created.code,
          description: created.description,
          instructions: created.instructions,
          type: created.type,
          courseId: created.courseId,
          competencyId: created.competencyId,
          difficulty: created.difficulty,
          estimatedMinutes: created.estimatedMinutes,
          maxMarks: created.maxMarks,
          passingMarks: created.passingMarks,
          startDate: new Date(created.startDate),
          deadline: new Date(created.deadline),
          lateSubmissionAllowed: created.lateSubmissionAllowed,
          latePenaltyPercent: created.latePenaltyPercent,
          maxAttempts: created.maxAttempts,
          resubmissionAllowed: created.resubmissionAllowed,
          status: created.status,
          trainerId: created.trainerId,
          cohortId: created.cohortId,
          rubric: created.rubric,
          resources: created.resources,
          createdAt: new Date(created.createdAt),
          updatedAt: new Date(created.updatedAt),
        });

        await sqlDb.insert(assignmentActivityLogs).values({
          id: `asg-log-${Date.now()}`,
          assignmentId: created.id,
          action: "ASSIGNMENT_CREATED",
          details: `Assignment "${created.title}" created via trainer API.`,
          actorId: session.id || "usr-trainer",
          actorName: session.name || "Trainer",
          timestamp: new Date(),
        });
      } catch (dbErr) {
        console.warn("MySQL sync warning for assignment creation:", dbErr);
      }
    }

    return NextResponse.json({ assignment: created }, { status: 201 });
  } catch (err: any) {
    console.error("Assignment creation error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create assignment" },
      { status: 400 }
    );
  }
}
