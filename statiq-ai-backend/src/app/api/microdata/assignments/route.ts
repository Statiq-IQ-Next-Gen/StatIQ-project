import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { unitdataAssignments } from "@/db/schema";
import { requireRole } from "@/lib/auth/session";
import { desc, eq } from "drizzle-orm";
import { logAccess } from "@/lib/integrations/mospi/unitdataCache";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/read-json-body";

export const dynamic = "force-dynamic";
const assignmentBodySchema = z.object({
  sourceDatasetId: z.string().min(1).max(128),
  learnerUserId: z.string().min(1).max(128).optional(),
  title: z.string().max(200).nullable().optional(),
  tasks: z.array(z.string().max(1_000)).max(50).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireRole(req, ["TRAINER", "CONTENT_MANAGER", "ORG_ADMIN", "SUPER_ADMIN", "LEARNER"]);
  if (!auth.ok) return auth.response;
  const rows = await getDb()
    .select()
    .from(unitdataAssignments)
    .orderBy(desc(unitdataAssignments.createdAt))
    .limit(100);
  return NextResponse.json({ assignments: rows, source: "MoSPI Microdata Portal" });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(req, ["TRAINER", "CONTENT_MANAGER", "ORG_ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = await readJsonBody(req, 64 * 1024);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  const parsed = assignmentBodySchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid assignment request", category: "INVALID_REQUEST" },
      { status: 400 },
    );
  }
  const data = parsed.data;
  const assignmentId = randomUUID();
  const db = getDb();
  await db
    .insert(unitdataAssignments)
    .values({
      id: assignmentId,
      trainerUserId: auth.user.userId,
      learnerUserId: data.learnerUserId ?? null,
      sourceDatasetId: data.sourceDatasetId,
      title: data.title ?? null,
      tasks: data.tasks ?? [],
    });
  const [row] = await db
    .select()
    .from(unitdataAssignments)
    .where(eq(unitdataAssignments.id, assignmentId))
    .limit(1);
  if (!row) {
    return NextResponse.json({ error: "Assignment was not persisted." }, { status: 500 });
  }
  await logAccess({
    userId: auth.user.userId,
    role: auth.user.role,
    action: "assign_dataset",
    datasetId: data.sourceDatasetId,
    status: "ok",
  });
  return NextResponse.json({ assignment: row });
}
