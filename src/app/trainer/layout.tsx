import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { canAccess, getSession, redirectForRole } from "@/lib/auth/session";

export default async function TrainerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccess(session.role, "trainer")) redirect(redirectForRole(session.role));
  return (
    <AppShell session={session} area="trainer">
      {children}
    </AppShell>
  );
}
