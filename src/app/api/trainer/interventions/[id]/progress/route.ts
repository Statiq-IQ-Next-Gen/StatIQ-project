import { NextResponse } from "next/server";
import { getSession, canAccess } from "@/lib/auth/session";
import { recordActivityProgress } from "@/lib/services/intervention-service";
import { getDb, hasDb } from "@/db/client";
import { interventionActivityProgress } from "@/db/schema";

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
    const { activityId, employeeId, status, score, notes, evidenceUrl } = body;

    if (!activityId || !employeeId || !status) {
      return NextResponse.json(
        { error: "activityId, employeeId, and status are required" },
        { status: 400 }
      );
    }

    const result = recordActivityProgress(id, activityId, employeeId, {
      status,
      score: score !== undefined ? Number(score) : undefined,
      notes,
      evidenceUrl,
    });

    if (hasDb()) {
      try {
        const sqlDb = getDb();
        await sqlDb
          .insert(interventionActivityProgress)
          .values({
            id: result.progress.id,
            interventionId: id,
            activityId,
            employeeId,
            status,
            score: result.progress.score ? String(result.progress.score) : null,
            completedAt: result.progress.completedAt
              ? new Date(result.progress.completedAt)
              : null,
            notes: notes || null,
            evidenceUrl: evidenceUrl || null,
            lastUpdated: new Date(),
          })
          .onDuplicateKeyUpdate({
            set: {
              status,
              score: result.progress.score ? String(result.progress.score) : null,
              completedAt: result.progress.completedAt
                ? new Date(result.progress.completedAt)
                : null,
              notes: notes || null,
              evidenceUrl: evidenceUrl || null,
              lastUpdated: new Date(),
            },
          });
      } catch (dbErr) {
        console.warn("MySQL sync warning for activity progress:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      progress: result.progress,
      intervention: result.intervention,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update activity progress" },
      { status: 400 }
    );
  }
}
