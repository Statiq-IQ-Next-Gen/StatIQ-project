import { getSession } from "@/lib/auth/session";
import { db } from "@/db/store";
import { redirect } from "next/navigation";
import { LearnerNotificationsView } from "@/components/learner/learner-notifications-view";
import { getDb, hasDb } from "@/db/client";
import { notifications as notificationTable } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { LearnerWorkspaceState } from "@/components/learner/learner-workspace-state";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  let notifications: Array<{ id: string; type: string; title: string; body: string; read: boolean; createdAt: string }>;
  if (hasDb()) {
    try {
      const rows = await getDb().select().from(notificationTable)
        .where(eq(notificationTable.userId, session.id))
        .orderBy(desc(notificationTable.createdAt)).limit(100);
      notifications = rows.map((item) => ({ id: item.id, type: item.type, title: item.title, body: item.body, read: item.isRead, createdAt: item.createdAt.toISOString() }));
    } catch {
      console.error("Failed to load learner notifications from MySQL.");
      return <LearnerWorkspaceState title="Notifications unavailable" description="Your notification list could not be loaded. Please retry later." />;
    }
  } else {
    notifications = db.listNotifications(session.id);
  }

  return <LearnerNotificationsView notifications={notifications} />;
}
