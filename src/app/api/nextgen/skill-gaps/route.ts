import { NextResponse } from 'next/server';
import { db } from '@/db/store';
import { getSession } from '@/lib/auth/session';

const NEXTGEN_ENGINE_URL = process.env.NEXTGEN_ENGINE_URL || process.env.NEXT_PUBLIC_NEXTGEN_ENGINE_URL || 'http://127.0.0.1:8001';

const APPLICATION_TO_RESEARCH: Record<string, string> = {
  'c-survey': 'STAT001',
  'c-sampling': 'STAT002',
  'c-na': 'STAT003',
  'c-price': 'STAT004',
  'c-labour': 'STAT005',
  'c-quality': 'STAT006',
  'c-python': 'TECH001',
  'c-r': 'TECH002',
  'c-sql': 'TECH003',
  'c-viz': 'TECH004',
  'c-aiml': 'TECH005',
  'c-api': 'TECH006',
  'c-cyber': 'DIG001',
  'c-privacy': 'DIG002',
  'c-dgov': 'DIG003',
  'c-comm': 'BEH001',
  'c-lead': 'BEH002',
  'c-coord': 'BEH003',
};

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const employee = db.resolveEmployeeForSession(session);
    if (!employee) return NextResponse.json({ error: 'Employee not found' }, { status: 404 });

    const competencies = db.listCompetencies();
    const employeeCompetencies = db.listEmployeeCompetencies(employee.id);
    const roleCompetencies = db.listRoleCompetencies(employee.targetRoleId);
    const categories = db.listCategories();

    const liveCompetencies = competencies.map((competency) => {
      const current = employeeCompetencies.find(item => item.competencyId === competency.id);
      const requirement = roleCompetencies.find(item => item.competencyId === competency.id);
      const category = categories.find(c => c.id === competency.categoryId);

      const currentScore = current?.score ?? 0;
      const requiredScore = requirement?.requiredScore ?? 0;
      const gap = Math.max(0, requiredScore - currentScore);

      return {
        competencyId: competency.id,
        competency: competency.name,
        domain: category?.name || 'Official Statistics',
        currentScore,
        requiredScore,
        gap,
        roleWeight: requirement?.weight ?? 0,
        priorityScore: gap * (requirement?.weight ?? 0) * (competency.defaultTargetLevel / 100),
        inTargetRole: Boolean(requirement),
        researchCompetencyId: APPLICATION_TO_RESEARCH[competency.id] ?? null,
      };
    }).filter(item => item.inTargetRole);

    let engineRecommendations = [];
    try {
      const enrollments = db.listEnrollments(employee.id);
      const learningHistory = enrollments.map(e => ({
        course_id: e.courseId,
        status: e.status,
        progress_percent: e.progressPercent,
        learning_hours: e.learningHours,
        enrolled_at: e.enrolledAt,
        completed_at: e.completedAt ?? null,
      }));

      const engineResponse = await fetch(`${NEXTGEN_ENGINE_URL}/api/v1/live-recommendations`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(process.env.NEXTGEN_ENGINE_TOKEN
            ? { Authorization: `Bearer ${process.env.NEXTGEN_ENGINE_TOKEN}` }
            : {}),
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          learner_id: employee.id,
          role: employee.targetRoleId,
          competencies: liveCompetencies,
          learning_history: learningHistory,
          limit: 10,
        }),
      });

      if (engineResponse.ok) {
        engineRecommendations = await engineResponse.json();
      }
    } catch (err) {
      console.error('Next Gen engine unavailable', err);
    }

    const gaps = liveCompetencies.map(c => {
      let rec = null;
      if (c.gap > 0) {
        const match = engineRecommendations.find((r: any) => 
          r.application_competency_id === c.competencyId || 
          r.research_competency_id === c.researchCompetencyId ||
          r.competency.toLowerCase() === c.competency.toLowerCase()
        );
        if (match) rec = match;
      }

      let priority = 1;
      if (c.gap > 0) {
        priority = c.gap > 30 ? 3 : c.gap > 10 ? 2 : 1;
      }

      return {
        competencyId: c.competencyId,
        name: c.competency,
        domain: c.domain,
        currentScore: Math.round(c.currentScore),
        targetScore: Math.round(c.requiredScore),
        gap: Math.round(c.gap),
        priority,
        priorityScore: c.priorityScore,
        recommendation: rec ? {
          researchCourseId: rec.course_id,
          researchCourseTitle: rec.course_title,
          finalScore: rec.final_score,
          reason: rec.reason || `Directly addresses the ${c.competency} competency gap.`,
          originalRec: rec
        } : null
      };
    });

    const topGaps = gaps.filter(g => g.gap > 0).sort((a,b) => b.gap - a.gap).slice(0, 3).map(g => g.name);
    let explanation = `Your verified competency scores demonstrate strong alignment with your target role. Continue taking advanced microdata validations to maintain subject mastery.`;
    if (topGaps.length > 0) {
       explanation = `To advance toward ${db.getRole(employee.targetRoleId)?.name || 'your target role'}, prioritize addressing key gaps in: ${topGaps.join(', ')}. Completing recommended learning resources will directly elevate your verified role readiness.`;
    }

    return NextResponse.json({
      success: true,
      learner: {
        id: employee.id,
        name: employee.name,
        designation: employee.designation,
        targetRoleId: employee.targetRoleId
      },
      gaps,
      explanation
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
