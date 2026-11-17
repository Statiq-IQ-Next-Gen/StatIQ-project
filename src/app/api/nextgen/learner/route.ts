import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  try {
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

    const employee = db.resolveEmployeeForSession(session);

    if (!employee) {
      return NextResponse.json(
        {
          error: "Employee not found",
          message: "The current session is not linked to an employee.",
        },
        { status: 404 }
      );
    }

    const competencies = db.listCompetencies();
    const employeeCompetencies = db.listEmployeeCompetencies(employee.id);
    const roleCompetencies = db.listRoleCompetencies(employee.targetRoleId);

    const targetRole = db.getRole(employee.targetRoleId);
    const currentRole = db.getRole(employee.jobRoleId);
    const department = db.getDepartment(employee.departmentId);

    const competencyState = competencies.map((competency) => {
      const current = employeeCompetencies.find(
        (item) => item.competencyId === competency.id
      );

      const requirement = roleCompetencies.find(
        (item) => item.competencyId === competency.id
      );

      const currentScore = current?.score ?? 0;
      const requiredScore = requirement?.requiredScore ?? 0;

      const gap = Math.max(0, requiredScore - currentScore);

      const roleWeight = requirement?.weight ?? 0;

      const priorityScore =
        gap * roleWeight * (competency.defaultTargetLevel / 100);

      return {
        competencyId: competency.id,
        competency: competency.name,
        categoryId: competency.categoryId,
        currentScore,
        requiredScore,
        gap,
        roleWeight,
        priorityScore,
        confidence: current?.confidence ?? 0,
        evidenceSource: current?.evidenceSource ?? null,
        lastAssessedAt: current?.lastAssessedAt ?? null,
        targetLevel: current?.targetLevel ?? competency.defaultTargetLevel,
        inTargetRole: Boolean(requirement),
      };
    });

    const gaps = competencyState
      .filter((item) => item.inTargetRole && item.gap > 0)
      .sort((a, b) => b.priorityScore - a.priorityScore);

    return NextResponse.json({
      success: true,

      learner: {
        id: employee.id,
        userId: employee.userId,
        name: employee.name,
        designation: employee.designation,
        experienceYears: employee.experienceYears,
        preferredLanguage: employee.preferredLanguage,
        careerGoal: employee.careerGoal,
      },

      organization: {
        department: department
          ? {
              id: department.id,
              name: department.name,
              code: department.code,
            }
          : null,

        currentRole: currentRole
          ? {
              id: currentRole.id,
              name: currentRole.name,
            }
          : null,

        targetRole: targetRole
          ? {
              id: targetRole.id,
              name: targetRole.name,
            }
          : null,
      },

      competencies: competencyState,

      gaps: {
        count: gaps.length,
        items: gaps,
      },

      metadata: {
        competencyCount: competencyState.length,
        assessedCompetencyCount: employeeCompetencies.length,
        targetRoleCompetencyCount: roleCompetencies.length,
        generatedAt: new Date().toISOString(),
        source: "application-competency-state",
      },
    });
  } catch (error) {
    console.error("Next Gen learner bridge error:", error);

    return NextResponse.json(
      {
        error: "Internal server error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to load learner intelligence.",
      },
      { status: 500 }
    );
  }
}