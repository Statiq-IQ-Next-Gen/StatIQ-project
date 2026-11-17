import { getSession, canAccess } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/db/store";
import { compareCohortsBatch } from "@/lib/services/cohort-service";
import { TrainerCohortCompareView } from "@/components/trainer/trainer-cohort-compare-view";

export default async function TrainerCohortComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    redirect("/login");
  }

  const { ids } = await searchParams;
  const allCohorts = db.listCohorts();
  let selectedIds = ids ? ids.split(",").map((s) => s.trim()).filter(Boolean) : [];

  if (selectedIds.length === 0) {
    selectedIds = allCohorts.slice(0, 3).map((c) => c.id);
  }

  const comparisonData = compareCohortsBatch(selectedIds);

  return (
    <TrainerCohortCompareView
      initialCohorts={comparisonData}
      allAvailableCohorts={allCohorts.map((c) => ({ id: c.id, name: c.name, code: c.code }))}
    />
  );
}
