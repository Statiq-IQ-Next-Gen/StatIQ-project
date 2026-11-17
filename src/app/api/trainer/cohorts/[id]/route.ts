import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getCohortDetailAnalytics } from "@/lib/services/cohort-service";
import { getDb, hasDb } from "@/db/client";
import { cohorts, cohortActivityLogs } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const data = getCohortDetailAnalytics(id);

  if (!data) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const cohort = db.getCohort(id);
  if (!cohort) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const updated = db.updateCohort(id, body);

    // Activity log
    if (body.status && body.status !== cohort.status) {
      db.addCohortActivityLog({
        id: `log-${Date.now().toString(36)}`,
        cohortId: id,
        action: "STATUS_CHANGED",
        details: `Cohort status changed from ${cohort.status} to ${body.status} by ${session.name}.`,
        actorId: session.id,
        actorName: session.name,
        timestamp: new Date().toISOString(),
      });
    }

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        await mysqlDb
          .update(cohorts)
          .set({
            ...body,
            updatedAt: new Date(),
          })
          .where(eq(cohorts.id, id));
      } catch (err) {
        console.warn("MySQL update cohort fallback:", err);
      }
    }

    return NextResponse.json({ success: true, cohort: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update cohort" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const cohort = db.getCohort(id);
  if (!cohort) {
    return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
  }

  // Soft delete / archive
  db.updateCohort(id, { status: "ARCHIVED" });

  db.addCohortActivityLog({
    id: `log-${Date.now().toString(36)}`,
    cohortId: id,
    action: "COHORT_ARCHIVED",
    details: `Cohort archived by ${session.name}.`,
    actorId: session.id,
    actorName: session.name,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({ success: true, message: "Cohort archived successfully" });
}
