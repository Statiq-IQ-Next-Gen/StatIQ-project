import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { compareCohortsBatch } from "@/lib/services/cohort-service";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const idsParam = searchParams.get("ids");

  let cohortIds: string[] = [];
  if (idsParam) {
    cohortIds = idsParam.split(",").map((s) => s.trim()).filter(Boolean);
  }

  // If no IDs specified, default to the top active/completed cohorts
  if (cohortIds.length === 0) {
    cohortIds = db.listCohorts().slice(0, 3).map((c) => c.id);
  }

  const comparison = compareCohortsBatch(cohortIds);

  return NextResponse.json({
    cohorts: comparison,
    availableCohorts: db.listCohorts().map((c) => ({ id: c.id, name: c.name, code: c.code })),
  });
}
