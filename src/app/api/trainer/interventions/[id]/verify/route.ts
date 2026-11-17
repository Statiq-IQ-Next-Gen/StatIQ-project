import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { verifyIntervention } from "@/lib/services/intervention-service";
import { getDb, hasDb } from "@/db/client";
import { trainingInterventions, interventionVerifications } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const { outcome, evaluatorComments, evidenceSummary, postScore } = body;

    if (!outcome) {
      return NextResponse.json(
        { error: "Verification outcome is required" },
        { status: 400 }
      );
    }
    if (!evaluatorComments || !evaluatorComments.trim()) {
      return NextResponse.json(
        { error: "Faculty appraisal comments and justification are required" },
        { status: 400 }
      );
    }

    const result = verifyIntervention({
      interventionId: id,
      trainerId: session.id || "usr-trainer",
      trainerName: session.name || "Dr. Rajeshwar Rao",
      outcome,
      evaluatorComments: evaluatorComments.trim(),
      evidenceSummary,
      postScore: postScore !== undefined ? Number(postScore) : undefined,
    });

    // Mirror to MySQL if connected
    if (hasDb()) {
      try {
        const sqlDb = getDb();
        await sqlDb.insert(interventionVerifications).values({
          id: result.verification.id,
          interventionId: id,
          employeeId: result.verification.employeeId,
          trainerId: result.verification.trainerId,
          trainerName: result.verification.trainerName,
          baselineScore: String(result.verification.baselineScore),
          postScore: String(result.verification.postScore),
          competencyGain: String(result.verification.competencyGain),
          initialGap: String(result.verification.initialGap),
          remainingGap: String(result.verification.remainingGap),
          gapReductionPercent: String(result.verification.gapReductionPercent),
          outcome: result.verification.outcome,
          evaluatorComments: result.verification.evaluatorComments,
          evidenceSummary: result.verification.evidenceSummary || null,
          verifiedAt: new Date(result.verification.verifiedAt),
        });

        await sqlDb
          .update(trainingInterventions)
          .set({
            status: result.intervention.status,
            finalScore: result.intervention.finalScore,
            remainingGap: result.intervention.remainingGap,
            competencyGain: result.intervention.competencyGain,
            gapReductionPercent: result.intervention.gapReductionPercent,
            verificationOutcome: result.intervention.verificationOutcome,
            verificationNotes: result.intervention.verificationNotes,
            verifiedAt: result.intervention.verifiedAt
              ? new Date(result.intervention.verifiedAt)
              : null,
            verifiedBy: result.intervention.verifiedBy,
            closedAt: result.intervention.closedAt
              ? new Date(result.intervention.closedAt)
              : null,
            updatedAt: new Date(),
          })
          .where(eq(trainingInterventions.id, id));
      } catch (dbErr) {
        console.warn("MySQL sync warning for intervention verification:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      verification: result.verification,
      intervention: result.intervention,
      message: `Intervention verification recorded: ${outcome}. Learner competency model updated.`,
    });
  } catch (err: any) {
    console.error("Verification error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to verify intervention" },
      { status: 400 }
    );
  }
}
