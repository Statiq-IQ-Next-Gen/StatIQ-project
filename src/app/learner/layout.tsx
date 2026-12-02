import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { canAccess, getSession, redirectForRole } from "@/lib/auth/session";

export default async function LearnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccess(session.role, "learner")) redirect(redirectForRole(session.role));
  return (
    <AppShell session={session} area="learner">
      {children}
    </AppShell>
  );
}
