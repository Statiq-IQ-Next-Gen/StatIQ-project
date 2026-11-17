import { db } from "@/db/store";
import { learnerSnapshot } from "@/lib/services/intelligence";
import type { Employee } from "@/types/domain";

export type RiskLevel = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export interface LearnerRiskAssessment {
  employeeId: string;
  name: string;
  department: string;
  jobRole: string;
  targetRole: string;
  readiness: number;
  riskLevel: RiskLevel;
  isAtRisk: boolean;
  primaryGap: string;
  competencyId?: string;
  currentScore: number;
  requiredScore: number;
  gapValue: number;
  criticalGapsCount: number;
  totalGapsCount: number;
  riskReason: string;
  lastActivity: string;
  recommendedAction: string;
}

/**
 * Authoritative Centralized Risk Assessment Service for StatIQ AI
 * Used identically across Dashboard, Learner Analytics, and Reports
 */
export function assessLearnerRisk(employee: Employee): LearnerRiskAssessment {
  const snapshot = learnerSnapshot(employee);
  const dept = db.getDepartment(employee.departmentId);
  const targetRole = db.getRole(employee.targetRoleId);
  const currentRole = db.getRole(employee.jobRoleId);

  const criticalGaps = snapshot.gaps.filter((g) => g.severity === "critical" || g.gap >= 25);
  const maxGap = snapshot.gaps.reduce((max, g) => (g.gap > max.gap ? g : max), snapshot.gaps[0] || { gap: 0, competencyName: "None", currentScore: 0, requiredScore: 0, competencyId: "" });

  const readiness = Math.round(snapshot.readiness);

  // Check interventions and enrollments
  const enrollments = db.listEnrollments(employee.id);
  const interventions = db.listInterventions(employee.id);
  const attempts = db.listAttempts(employee.id);

  const hasFailedAttempt = attempts.some((a) => a.score < 60);
  const hasOverdueIntervention = interventions.some(
    (i) => i.status !== "COMPLETED" && i.deadline && new Date(i.deadline).getTime() < Date.now()
  );

  let riskLevel: RiskLevel = "LOW";
  let riskReason = "Performance on track. Meeting competency standards.";

  // Rule 1: CRITICAL RISK
  if (readiness < 60 || criticalGaps.length >= 6 || maxGap.gap >= 35 || hasOverdueIntervention) {
    riskLevel = "CRITICAL";
    if (readiness < 60) {
      riskReason = `Overall role readiness (${readiness}%) is critically below the 60% minimum benchmark.`;
    } else if (hasOverdueIntervention) {
      riskReason = "Mandatory training intervention deadline exceeded without completion.";
    } else {
      riskReason = `Severe deficit in ${maxGap.competencyName} (-${maxGap.gap.toFixed(0)} pts) with ${criticalGaps.length} critical gaps.`;
    }
  }
  // Rule 2: HIGH RISK
  else if (criticalGaps.length >= 3 || maxGap.gap >= 25 || (readiness < 75 && criticalGaps.length >= 1) || hasFailedAttempt) {
    riskLevel = "HIGH";
    if (hasFailedAttempt) {
      riskReason = "Failed recent benchmark assessment examination. Remediation required.";
    } else {
      riskReason = `Critical Competency Deficit in ${maxGap.competencyName} (-${maxGap.gap.toFixed(0)} pts) across ${criticalGaps.length} areas.`;
    }
  }
  // Rule 3: MEDIUM RISK
  else if (snapshot.gaps.some((g) => g.gap >= 15) || readiness < 80) {
    riskLevel = "MEDIUM";
    riskReason = `Moderate gap in ${maxGap.competencyName} (-${maxGap.gap.toFixed(0)} pts). Approaching role benchmark.`;
  }

  const isAtRisk = riskLevel === "CRITICAL" || riskLevel === "HIGH";

  // Last learning activity detection
  let lastActivity = "Enrolled in official training curriculum";
  if (attempts.length > 0) {
    const latestAttempt = attempts[attempts.length - 1];
    lastActivity = `Completed assessment (${Math.round(latestAttempt.score)}%)`;
  } else if (enrollments.length > 0) {
    const latestEnr = enrollments[enrollments.length - 1];
    const courseTitle = db.getCourse(latestEnr.courseId)?.title || "curriculum";
    lastActivity = `Active in ${courseTitle}`;
  }

  // Recommended trainer action
  let recommendedAction = "Continue self-paced learning path.";
  if (riskLevel === "CRITICAL") {
    recommendedAction = `Assign urgent faculty intervention & 1-on-1 review for ${maxGap.competencyName}.`;
  } else if (riskLevel === "HIGH") {
    recommendedAction = `Assign mandatory remediation course & benchmark exam for ${maxGap.competencyName}.`;
  } else if (riskLevel === "MEDIUM") {
    recommendedAction = `Recommend supplementary microdata exercises on ${maxGap.competencyName}.`;
  }

  return {
    employeeId: employee.id,
    name: employee.name,
    department: dept?.name || "Statistical Division",
    jobRole: currentRole?.name || "Statistical Officer",
    targetRole: targetRole?.name || "Senior Statistical Officer",
    readiness,
    riskLevel,
    isAtRisk,
    primaryGap: maxGap.competencyName,
    competencyId: (maxGap as any).competencyId,
    currentScore: maxGap.currentScore,
    requiredScore: maxGap.requiredScore,
    gapValue: Math.round(maxGap.gap),
    criticalGapsCount: criticalGaps.length,
    totalGapsCount: snapshot.gaps.length,
    riskReason,
    lastActivity,
    recommendedAction,
  };
}

export function getAllLearnerRiskAssessments(): LearnerRiskAssessment[] {
  const employees = db.listEmployees().filter((e) => e.id !== "emp-ravi");
  return employees.map(assessLearnerRisk);
}

export function getAtRiskLearners(): LearnerRiskAssessment[] {
  return getAllLearnerRiskAssessments().filter((a) => a.isAtRisk);
}
