import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getDb, hasDb } from "@/db/client";
import { assessments as assessmentsTable } from "@/db/schema";
import type { Assessment } from "@/types/domain";

export async function GET() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const allAssessments = db.listAssessments();
  const enriched = allAssessments.map((a) => {
    const questions = db.listQuestions(a.id);
    const comp = a.competencyId ? db.getCompetency(a.competencyId) : undefined;
    const course = a.courseId ? db.getCourse(a.courseId) : undefined;

    return {
      id: a.id,
      title: a.title,
      competencyId: a.competencyId,
      competencyName: comp?.name || "Official Statistics",
      courseId: a.courseId,
      courseTitle: course?.title,
      questionCount: questions.length || a.questionCount || 5,
      timeLimitMinutes: (a as any).timeLimitMinutes || 25,
      passingScore: (a as any).passingScore || 60,
      adaptive: a.adaptive,
      secureMode: true,
      status: "PUBLISHED",
    };
  });

  return NextResponse.json({ assessments: enriched });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { title, competencyId, courseId, timeLimitMinutes = 30, passingScore = 60, adaptive = true } = body;

    if (!title || !competencyId) {
      return NextResponse.json({ error: "Title and competencyId are required" }, { status: 400 });
    }

    const asmId = `asm-${Date.now().toString(36)}`;
    const newAsm: Assessment = {
      id: asmId,
      title,
      competencyId,
      courseId,
      questionCount: 5,
      adaptive,
    };

    const existing = db.listAssessments();
    existing.push(newAsm);

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        await mysqlDb.insert(assessmentsTable).values({
          id: asmId,
          title,
          competencyId,
          isAdaptive: adaptive,
          timeLimitMinutes: Number(timeLimitMinutes),
          passingScore: Number(passingScore),
        });
      } catch (err) {
        console.warn("Failed to persist assessment to MySQL:", err);
      }
    }

    return NextResponse.json({ success: true, assessment: newAsm }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create assessment" }, { status: 500 });
  }
}

