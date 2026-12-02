import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

/** Keep both learner learning-path entry points on the authoritative live service. */
export default async function LearnerPathPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect("/unauthorized");
  redirect("/nextgen/recommendations");
}
