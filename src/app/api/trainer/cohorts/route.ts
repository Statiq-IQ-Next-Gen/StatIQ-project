import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getCohortsDashboardSummary } from "@/lib/services/cohort-service";
import { getDb, hasDb } from "@/db/client";
import { cohorts, cohortActivityLogs } from "@/db/schema";
import type { Cohort } from "@/types/domain";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "ALL";
  const departmentId = searchParams.get("departmentId") || "ALL";
  const search = searchParams.get("search") || "";

  // Get summary KPIs
  const kpis = getCohortsDashboardSummary();

  // Get cohorts list
  const cohortsList = db.listCohorts({ status, departmentId, search });

  // Enrich with live member count and average readiness
  const enriched = cohortsList.map((c) => {
    const members = db.listCohortMembers(c.id);
    const dept = c.departmentId ? db.getDepartment(c.departmentId) : undefined;
    const targetRole = c.targetRoleId ? db.getRole(c.targetRoleId) : undefined;

    const avgReadiness =
      members.length > 0
        ? Math.round(members.reduce((sum, m) => sum + (m.readinessScore || 70), 0) / members.length)
        : 75;

    const avgCompletion =
      members.length > 0
        ? Math.round(members.reduce((sum, m) => sum + (m.completionPercent || 0), 0) / members.length)
        : 0;

    return {
      ...c,
      departmentName: dept?.name || "Statistical Cadre",
      targetRoleName: targetRole?.name || "Senior Statistical Officer",
      enrolledCount: members.length,
      availableCapacity: Math.max(0, c.capacity - members.length),
      avgReadiness,
      avgCompletion,
    };
  });

  return NextResponse.json({
    kpis,
    cohorts: enriched,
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
      name,
      code,
      description,
      trainingProgramme,
      category = "Statistical Methodology",
      departmentId,
      targetRoleId,
      level = "FOUNDATIONAL",
      mode = "HYBRID",
      venue = "NSSTA Campus / Virtual",
      capacity = 30,
      startDate,
      endDate,
      enrollmentDeadline,
      durationWeeks = 4,
      attendanceThreshold = 75,
      minPassScore = 70,
      status = "DRAFT",
    } = body;

    // Server-side validation
    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Cohort name is required" }, { status: 400 });
    }
    if (!code || !code.trim()) {
      return NextResponse.json({ error: "Unique cohort code is required" }, { status: 400 });
    }
    if (!startDate || !endDate) {
      return NextResponse.json({ error: "Start date and end date are required" }, { status: 400 });
    }
    if (new Date(endDate).getTime() <= new Date(startDate).getTime()) {
      return NextResponse.json({ error: "End date must be after start date" }, { status: 400 });
    }
    if (enrollmentDeadline && new Date(enrollmentDeadline).getTime() > new Date(endDate).getTime()) {
      return NextResponse.json({ error: "Enrollment deadline cannot exceed cohort end date" }, { status: 400 });
    }
    const capNum = Number(capacity);
    if (!Number.isInteger(capNum) || capNum <= 0) {
      return NextResponse.json({ error: "Capacity must be a positive integer" }, { status: 400 });
    }

    // Check duplicate code
    const existing = db.getCohortByCode(code.trim());
    if (existing) {
      return NextResponse.json(
        { error: `Cohort code '${code}' is already in use. Please provide a unique code.` },
        { status: 409 }
      );
    }

    const cohortId = `cohort-${Date.now().toString(36)}`;
    const nowIso = new Date().toISOString();

    const newCohort: Cohort = {
      id: cohortId,
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description ? description.trim() : undefined,
      trainingProgramme: trainingProgramme ? trainingProgramme.trim() : undefined,
      category,
      departmentId: departmentId || undefined,
      targetRoleId: targetRoleId || undefined,
      level,
      mode,
      venue,
      capacity: capNum,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      enrollmentDeadline: enrollmentDeadline ? new Date(enrollmentDeadline).toISOString() : undefined,
      durationWeeks: Number(durationWeeks) || 4,
      primaryTrainerId: session.id,
      attendanceThreshold: Number(attendanceThreshold) || 75,
      minPassScore: Number(minPassScore) || 70,
      status,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // Save to store
    db.addCohort(newCohort);

    // Save to activity log
    db.addCohortActivityLog({
      id: `log-${Date.now().toString(36)}`,
      cohortId,
      action: "COHORT_CREATED",
      details: `Cohort '${newCohort.name}' created by ${session.name} with capacity ${newCohort.capacity}.`,
      actorId: session.id,
      actorName: session.name,
      timestamp: nowIso,
    });

    // Save to MySQL if connected
    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        await mysqlDb.insert(cohorts).values({
          id: newCohort.id,
          name: newCohort.name,
          code: newCohort.code,
          description: newCohort.description,
          trainingProgramme: newCohort.trainingProgramme,
          category: newCohort.category,
          departmentId: newCohort.departmentId,
          targetRoleId: newCohort.targetRoleId,
          level: newCohort.level,
          mode: newCohort.mode,
          venue: newCohort.venue,
          capacity: newCohort.capacity,
          startDate: new Date(newCohort.startDate),
          endDate: new Date(newCohort.endDate),
          enrollmentDeadline: newCohort.enrollmentDeadline ? new Date(newCohort.enrollmentDeadline) : null,
          durationWeeks: newCohort.durationWeeks,
          primaryTrainerId: newCohort.primaryTrainerId,
          attendanceThreshold: newCohort.attendanceThreshold,
          minPassScore: newCohort.minPassScore,
          status: newCohort.status,
          createdAt: new Date(newCohort.createdAt),
          updatedAt: new Date(newCohort.updatedAt),
        });

        await mysqlDb.insert(cohortActivityLogs).values({
          id: crypto.randomUUID(),
          cohortId: newCohort.id,
          action: "COHORT_CREATED",
          details: `Cohort '${newCohort.name}' created by ${session.name}.`,
          actorId: session.id,
          actorName: session.name,
          timestamp: new Date(),
        });
      } catch (err) {
        console.warn("MySQL insert cohort non-blocking fallback:", err);
      }
    }

    return NextResponse.json({ success: true, cohort: newCohort }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create cohort" }, { status: 500 });
  }
}
