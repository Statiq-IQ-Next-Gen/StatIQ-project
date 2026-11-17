import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getDb, hasDb } from "@/db/client";
import { courses as coursesTable, courseCompetencies } from "@/db/schema";
import type { Course } from "@/types/domain";

export async function GET() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const allCourses = db.listCourses();
  const maps = db.listCourseCompetencies();
  const enrollments = db.listEnrollments();

  const enriched = allCourses.map((c) => {
    const courseMaps = maps.filter((m) => m.courseId === c.id);
    const courseEnrollments = enrollments.filter((e) => e.courseId === c.id);
    const completedCount = courseEnrollments.filter((e) => e.status === "completed").length;

    return {
      ...c,
      competencies: courseMaps.map((m) => db.getCompetency(m.competencyId)?.name || m.competencyId),
      enrolledCount: courseEnrollments.length,
      completedCount,
      completionRate: courseEnrollments.length > 0 ? Math.round((completedCount / courseEnrollments.length) * 100) : 0,
      status: (c as any).status || "published",
    };
  });

  return NextResponse.json({ courses: enriched });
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
      provider = "nssta",
      difficulty = "intermediate",
      durationHours = 8,
      competencyIds = [],
      deliveryMode = "blended",
      sourceUrl,
      learningBucket = "DIGITAL_70",
    } = body;

    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const courseId = `course-${Date.now().toString(36)}`;
    const newCourse: Course = {
      id: courseId,
      title,
      description: description || "Statistical capacity-building module curated by NSSTA faculty.",
      provider: (provider === "igot" ? "igot" : provider === "internal" ? "internal" : "nssta") as any,
      difficulty: (difficulty === "easy" || difficulty === "beginner" ? "easy" : difficulty === "hard" || difficulty === "advanced" ? "hard" : "medium") as any,
      durationHours: Number(durationHours),
      language: "en",
      deliveryMode: (deliveryMode === "in-person" ? "in-person" : deliveryMode === "online" ? "online" : "blended") as any,
      qualityScore: 0.85,
      availability: "open",
      sourceUrl: sourceUrl || "https://nssta.gov.in/curriculum",
    };

    db.addCourse(newCourse);

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        await mysqlDb.insert(coursesTable).values({
          id: courseId,
          title,
          description: newCourse.description,
          provider: provider.toUpperCase(),
          durationHours: String(durationHours) as any,
          difficulty: difficulty.toUpperCase(),
          deliveryMode: deliveryMode === "in-person" ? "IN_PERSON" : "SELF_PACED",
          learningBucket,
          isAvailable: true,
          sourceUrl: newCourse.sourceUrl,
        });

        for (const compId of competencyIds) {
          await mysqlDb.insert(courseCompetencies).values({
            id: `cc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            courseId,
            competencyId: compId,
            coverageWeight: "1.000" as any,
          });
        }
      } catch (err) {
        console.warn("Failed to persist course to MySQL:", err);
      }
    }

    return NextResponse.json({ success: true, course: newCourse }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create course" }, { status: 500 });
  }
}
