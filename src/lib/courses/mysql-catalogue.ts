import { and, eq } from "drizzle-orm";
import { getDb, hasDb } from "@/db/client";
import { db } from "@/db/store";
import { competencies, courseCompetencies, courses, employees, enrollments } from "@/db/schema";
import type { Course, CourseProvider, DeliveryMode, Difficulty } from "@/types/domain";

function mapProvider(value: string | null | undefined): CourseProvider {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "igot") return "igot";
  if (normalized === "nssta") return "nssta";
  if (normalized === "tpac") return "tpac";
  return "internal";
}

function mapDifficulty(value: string | null | undefined): Difficulty {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "advanced" || normalized === "hard") return "hard";
  if (normalized === "intermediate" || normalized === "medium") return "medium";
  return "easy";
}

function mapDeliveryMode(value: string | null | undefined): DeliveryMode {
  const normalized = (value ?? "").trim().toLowerCase();
  if (normalized === "blended") return "blended";
  if (normalized === "in_person" || normalized === "in-person" || normalized === "classroom") return "in-person";
  return "online";
}

export function mapMySqlCourseRowToDomain(row: {
  id: string;
  title: string;
  description: string | null;
  provider: string;
  externalId: string | null;
  durationHours: string | number | null;
  difficulty: string | null;
  language: string | null;
  deliveryMode: string | null;
  sourceUrl: string | null;
  qualityScore: string | number | null;
  isAvailable: boolean;
}): Course {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "Official competency-aligned training module for public statistics and analytics.",
    provider: mapProvider(row.provider),
    externalId: row.externalId ?? undefined,
    durationHours: Math.max(1, Number(row.durationHours ?? 1) || 1),
    difficulty: mapDifficulty(row.difficulty),
    language: row.language ?? "en",
    deliveryMode: mapDeliveryMode(row.deliveryMode),
    sourceUrl: row.sourceUrl ?? undefined,
    qualityScore: Number(row.qualityScore ?? 0.7) || 0.7,
    availability: row.isAvailable ? "open" : "closed",
  };
}

export async function resolveMySqlEmployeeIdByUserId(userId: string): Promise<string | null> {
  if (!hasDb()) return null;
  const mysqlDb = getDb();
  const [emp] = await mysqlDb
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.userId, userId), eq(employees.isSynthetic, false)))
    .limit(1);
  if (emp) return emp.id;

  const [fallbackEmp] = await mysqlDb
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);
  return fallbackEmp?.id ?? null;
}

export async function listAvailableCoursesForLearner(userId?: string): Promise<{
  courses: Course[];
  enrolledCourseIds: string[];
}> {
  if (!hasDb()) {
    const enrolledCourseIds = userId
      ? (() => {
          const emp = db.listEmployees().find((item) => item.userId === userId);
          return emp ? db.listEnrollments(emp.id).map((e) => e.courseId) : [];
        })()
      : [];
    return { courses: db.listCourses(), enrolledCourseIds };
  }

  const mysqlDb = getDb();
  const courseRows = await mysqlDb
    .select({
      id: courses.id,
      title: courses.title,
      description: courses.description,
      provider: courses.provider,
      externalId: courses.externalId,
      durationHours: courses.durationHours,
      difficulty: courses.difficulty,
      language: courses.language,
      deliveryMode: courses.deliveryMode,
      sourceUrl: courses.sourceUrl,
      qualityScore: courses.qualityScore,
      isAvailable: courses.isAvailable,
    })
    .from(courses)
    .where(eq(courses.isAvailable, true))
    .limit(500);

  let enrolledCourseIds: string[] = [];
  if (userId) {
    const empId = await resolveMySqlEmployeeIdByUserId(userId);
    if (empId) {
      const enrRows = await mysqlDb
        .select({ courseId: enrollments.courseId })
        .from(enrollments)
        .where(eq(enrollments.employeeId, empId))
        .limit(1000);
      enrolledCourseIds = enrRows.map((row) => row.courseId);
    }
  }

  return {
    courses: courseRows.map(mapMySqlCourseRowToDomain),
    enrolledCourseIds,
  };
}

export async function getAvailableCourseDetail(courseId: string, userId?: string): Promise<{
  course: Course | null;
  isEnrolled: boolean;
  competencies: Array<{ competencyId: string; name: string; desc: string; coverage: number }>;
}> {
  if (!hasDb()) {
    const course = db.getCourse(courseId) ?? null;
    if (!course) return { course: null, isEnrolled: false, competencies: [] };
    const emp = userId ? db.listEmployees().find((item) => item.userId === userId) : undefined;
    const isEnrolled = emp ? db.listEnrollments(emp.id).some((e) => e.courseId === course.id) : false;
    const mapped = db
      .listCourseCompetencies()
      .filter((c) => c.courseId === course.id)
      .map((cc) => {
        const comp = db.getCompetency(cc.competencyId);
        return {
          competencyId: cc.competencyId,
          name: comp?.name || "Unknown",
          desc: comp?.description || "",
          coverage: cc.coverage,
        };
      });
    return { course, isEnrolled, competencies: mapped };
  }

  const mysqlDb = getDb();
  const [courseRow] = await mysqlDb
    .select({
      id: courses.id,
      title: courses.title,
      description: courses.description,
      provider: courses.provider,
      externalId: courses.externalId,
      durationHours: courses.durationHours,
      difficulty: courses.difficulty,
      language: courses.language,
      deliveryMode: courses.deliveryMode,
      sourceUrl: courses.sourceUrl,
      qualityScore: courses.qualityScore,
      isAvailable: courses.isAvailable,
    })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);

  if (!courseRow) return { course: null, isEnrolled: false, competencies: [] };

  const mappingRows = await mysqlDb
    .select({
      competencyId: courseCompetencies.competencyId,
      coverageWeight: courseCompetencies.coverageWeight,
      name: competencies.name,
      description: competencies.description,
    })
    .from(courseCompetencies)
    .innerJoin(competencies, eq(competencies.id, courseCompetencies.competencyId))
    .where(eq(courseCompetencies.courseId, courseId))
    .limit(50);

  let isEnrolled = false;
  if (userId) {
    const empId = await resolveMySqlEmployeeIdByUserId(userId);
    if (empId) {
      const [enr] = await mysqlDb
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(and(eq(enrollments.employeeId, empId), eq(enrollments.courseId, courseId)))
        .limit(1);
      isEnrolled = Boolean(enr);
    }
  }

  return {
    course: mapMySqlCourseRowToDomain(courseRow),
    isEnrolled,
    competencies: mappingRows.map((row) => ({
      competencyId: row.competencyId,
      name: row.name,
      desc: row.description ?? "",
      coverage: Number(row.coverageWeight ?? 1) || 1,
    })),
  };
}
