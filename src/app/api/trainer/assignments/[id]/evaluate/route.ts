import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { evaluateAssignmentSubmission } from "@/lib/services/assignment-service";
import { getDb, hasDb } from "@/db/client";
import { assignmentSubmissions } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      submissionId,
      rubricScores = {},
      feedback = "",
      strengths = [],
      improvements = [],
      isDraft = false,
      requestResubmission = false,
    } = body;

    if (!submissionId) {
      return NextResponse.json(
        { error: "Submission ID is required for evaluation" },
        { status: 400 }
      );
    }

    const evaluated = evaluateAssignmentSubmission({
      submissionId,
      trainerId: session.id || "usr-trainer",
      trainerName: session.name || "Dr. Rajeshwar Rao",
      rubricScores,
      feedback,
      strengths,
      improvements,
      isDraft,
      requestResubmission,
    });

    // Sync to MySQL if connected
    if (hasDb()) {
      try {
        const sqlDb = getDb();
        await sqlDb
          .update(assignmentSubmissions)
          .set({
            status: evaluated.status,
            evaluatedAt: evaluated.evaluatedAt ? new Date(evaluated.evaluatedAt) : null,
            evaluatedBy: evaluated.evaluatedBy,
            evaluatorName: evaluated.evaluatorName,
            rubricScores: evaluated.rubricScores,
            rawScore: evaluated.rawScore !== undefined ? String(evaluated.rawScore) : null,
            penaltyApplied: evaluated.penaltyApplied !== undefined ? String(evaluated.penaltyApplied) : null,
            finalScore: evaluated.finalScore !== undefined ? String(evaluated.finalScore) : null,
            percentage: evaluated.percentage !== undefined ? String(evaluated.percentage) : null,
            passed: evaluated.passed,
            feedback: evaluated.feedback,
            strengths: evaluated.strengths,
            improvements: evaluated.improvements,
            evaluationStatus: evaluated.evaluationStatus,
          })
          .where(eq(assignmentSubmissions.id, submissionId));
      } catch (dbErr) {
        console.warn("MySQL sync warning for evaluation submission:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      submission: evaluated,
      message: isDraft
        ? "Evaluation draft saved successfully."
        : requestResubmission
        ? "Resubmission requested from learner."
        : "Evaluation finalized and learner competency model updated.",
    });
  } catch (err: any) {
    console.error("Evaluation error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to evaluate submission" },
      { status: 400 }
    );
  }
}
