import { db } from "@/db/store";
import { learnerSnapshot } from "@/lib/services/intelligence";
import { getSession } from "@/lib/auth/session";
import { getAtRiskLearners } from "@/lib/services/risk-engine";
import { TrainerDashboardView } from "@/components/trainer/trainer-dashboard-view";

export default async function TrainerHome() {
  const session = await getSession();
  const trainerName = session?.name || "Dr. Rajeshwar Rao (Senior Faculty)";

  const learners = db.listEmployees().filter((e) => e.id !== "emp-ravi");
  const snaps = learners.map(learnerSnapshot);
  const weak = snaps.flatMap((s) =>
    s.gaps.filter((g) => g.severity === "critical").map((g) => ({
      employeeId: s.employee.id,
      name: s.employee.name,
      department: db.getDepartment(s.employee.departmentId)?.name || "Statistical Division",
      competencyId: g.competencyId,
      gap: g.competencyName,
      value: g.gap,
      currentScore: g.currentScore,
      targetScore: g.requiredScore,
    })),
  );
  const hours = db.listEnrollments().reduce((sum, e) => sum + e.learningHours, 0);
  const completed = db.listEnrollments().filter((e) => e.status === "completed").length;
  const total = db.listEnrollments().length;
  const avgReadiness =
    snaps.reduce((acc, s) => acc + s.readiness, 0) / (snaps.length || 1);

  const atRiskList = getAtRiskLearners();

  return (
    <TrainerDashboardView
      trainerName={trainerName}
      reportingPeriod="Q4 2026 (Oct – Dec)"
      currentDate={new Date().toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })}
      learnersCount={learners.length}
      avgReadiness={avgReadiness}
      completed={completed}
      total={total}
      hours={hours}
      weak={weak}
      initialAtRiskCount={atRiskList.length}
    />
  );
}
