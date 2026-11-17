import { db } from "@/db/store";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { getAllLearnerRiskAssessments, getAtRiskLearners } from "@/lib/services/risk-engine";
import { TrainerLearnersView } from "@/components/trainer/trainer-learners-view";

export default function TrainerLearners() {
  const learners = db.listEmployees().filter((e) => e.id !== "emp-ravi");
  const snaps = learners.map(learnerSnapshot);
  const avgReadiness =
    snaps.reduce((acc, s) => acc + s.readiness, 0) / (snaps.length || 1);

  const riskAssessments = getAllLearnerRiskAssessments();
  const riskMap = new Map(riskAssessments.map((r) => [r.employeeId, r]));
  const atRiskLearners = getAtRiskLearners();

  const learnerRows = learners.map((emp) => {
    const snap = learnerSnapshot(emp);
    const risk = riskMap.get(emp.id);
    const top = snap.gaps.find((g) => g.gap > 0);
    return {
      id: emp.id,
      name: emp.name,
      department: db.getDepartment(emp.departmentId)?.name || "Statistical Division",
      roleName: snap.currentRole?.name || "Statistical Officer",
      readiness: snap.readiness,
      riskLevel: risk?.riskLevel || "LOW",
      riskReason: risk?.riskReason || "Performance on track",
      topGap: top
        ? {
            competencyName: top.competencyName,
            gap: top.gap,
          }
        : undefined,
    };
  });

  return (
    <TrainerLearnersView
      learners={learnerRows}
      totalOfficers={learners.length}
      avgReadiness={avgReadiness}
      atRiskCount={atRiskLearners.length}
    />
  );
}
