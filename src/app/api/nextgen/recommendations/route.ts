import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";

const NEXTGEN_ENGINE_URL =
  process.env.NEXTGEN_ENGINE_URL ||
  process.env.NEXT_PUBLIC_NEXTGEN_ENGINE_URL ||
  "http://127.0.0.1:8001";

const APPLICATION_TO_RESEARCH: Record<string, string> = {
  "c-survey": "STAT001",
  "c-sampling": "STAT002",
  "c-na": "STAT003",
  "c-price": "STAT004",
  "c-labour": "STAT005",
  "c-quality": "STAT006",

  "c-python": "TECH001",
  "c-r": "TECH002",
  "c-sql": "TECH003",
  "c-viz": "TECH004",
  "c-aiml": "TECH005",
  "c-api": "TECH006",

  "c-cyber": "DIG001",
  "c-privacy": "DIG002",
  "c-dgov": "DIG003",

  "c-comm": "BEH001",
  "c-lead": "BEH002",
  "c-coord": "BEH003",
};
const engineHeaders = {
  Accept: "application/json",
  "Content-Type": "application/json",
  ...(process.env.NEXTGEN_ENGINE_TOKEN
    ? { Authorization: `Bearer ${process.env.NEXTGEN_ENGINE_TOKEN}` }
    : {}),
};

export async function GET(request: Request) {
  try {
    // --------------------------------------------------------
    // 1. Authenticate learner
    // --------------------------------------------------------

    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          error: "Unauthorized",
          message: "You must be logged in.",
        },
        { status: 401 }
      );
    }

    // --------------------------------------------------------
    // 2. Resolve actual application employee
    // --------------------------------------------------------

    const employee = db.resolveEmployeeForSession(session);

    if (!employee) {
      return NextResponse.json(
        {
          error: "Employee not found",
          message:
            "The current session is not linked to an employee.",
        },
        { status: 404 }
      );
    }

    // --------------------------------------------------------
    // 3. Read optional recommendation limit
    // --------------------------------------------------------

    const url = new URL(request.url);

    const requestedLimit = Number(
      url.searchParams.get("limit") || "5"
    );

    const limit = Number.isFinite(requestedLimit)
      ? Math.max(1, Math.min(requestedLimit, 20))
      : 5;

    // --------------------------------------------------------
    // 4. Read actual application competency state
    // --------------------------------------------------------

    const competencies = db.listCompetencies();

    const employeeCompetencies =
      db.listEmployeeCompetencies(employee.id);

    const roleCompetencies =
      db.listRoleCompetencies(employee.targetRoleId);

    // --------------------------------------------------------
    // 5. Build live competency payload
    // --------------------------------------------------------

    const liveCompetencies = competencies
      .map((competency) => {
        const current =
          employeeCompetencies.find(
            (item) =>
              item.competencyId === competency.id
          );

        const requirement =
          roleCompetencies.find(
            (item) =>
              item.competencyId === competency.id
          );

        const currentScore =
          current?.score ?? 0;

        const requiredScore =
          requirement?.requiredScore ?? 0;

        const gap = Math.max(
          0,
          requiredScore - currentScore
        );

        return {
          competencyId: competency.id,
          competency: competency.name,
          currentScore,
          requiredScore,
          gap,
          roleWeight:
            requirement?.weight ?? 0,
          priorityScore:
            gap *
            (requirement?.weight ?? 0) *
            (competency.defaultTargetLevel / 100),
          confidence:
            current?.confidence ?? 0,
          evidenceSource:
            current?.evidenceSource ?? null,
          lastAssessedAt:
            current?.lastAssessedAt ?? null,
          targetLevel:
            current?.targetLevel ??
            competency.defaultTargetLevel,
          inTargetRole: Boolean(requirement),

          // Useful for debugging/mapping on the Python side.
          researchCompetencyId:
            APPLICATION_TO_RESEARCH[competency.id] ??
            null,
        };
      })
      .filter(
        (item) => item.inTargetRole
      );

    // --------------------------------------------------------
    // 6. Build actual learning history
    // --------------------------------------------------------

    const enrollments =
      db.listEnrollments(employee.id);

    const learningHistory = enrollments.map(
      (enrollment) => ({
        course_id: enrollment.courseId,
        status: enrollment.status,
        progress_percent:
          enrollment.progressPercent,
        learning_hours:
          enrollment.learningHours,
        enrolled_at:
          enrollment.enrolledAt,
        completed_at:
          enrollment.completedAt ?? null,
      })
    );

    // --------------------------------------------------------
    // 7. Send live state to Python research engine
    // --------------------------------------------------------

    const engineResponse = await fetch(
      `${NEXTGEN_ENGINE_URL}/api/v1/live-recommendations`,
      {
        method: "POST",
        headers: engineHeaders,
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          learner_id: employee.id,
          role: employee.targetRoleId,
          competencies: liveCompetencies,
          learning_history: learningHistory,
          limit,
        }),
      }
    );

    if (!engineResponse.ok) {
      const message =
        await engineResponse.text();

      console.error(
        "Next Gen live recommendation engine error:",
        engineResponse.status,
        message
      );

      return NextResponse.json(
        {
          error:
            "Next Gen recommendation engine unavailable",
          message,
        },
        { status: 502 }
      );
    }

    const recommendations =
      await engineResponse.json();

    // --------------------------------------------------------
    // 8. Return live recommendations
    // --------------------------------------------------------

    return NextResponse.json({
      success: true,

      learner: {
        id: employee.id,
        name: employee.name,
        designation:
          employee.designation,
        targetRoleId:
          employee.targetRoleId,
        targetRole:
          db.getRole(
            employee.targetRoleId
          )?.name ?? null,
      },

      recommendations,

      metadata: {
        source:
          "application competency state + StatIQ AI research methodology",
        researchDataUsed:
          "course catalogue and competency metadata",
        liveCompetencyCount:
          liveCompetencies.length,
        learningHistoryCount:
          learningHistory.length,
        generatedAt:
          new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error(
      "Next Gen live recommendation API error:",
      error
    );

    return NextResponse.json(
      {
        error: "Internal server error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to generate live recommendations.",
      },
      { status: 500 }
    );
  }
}
