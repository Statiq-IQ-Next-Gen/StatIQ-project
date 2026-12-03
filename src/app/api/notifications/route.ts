import { db } from "@/db/store";
import { fail, ok } from "@/lib/api/http";
import { requireAuth } from "@/lib/auth/rbac";
import { getDb, hasDb } from "@/db/client";
import { notifications } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  const session = await requireAuth();
  if (!session) return fail("UNAUTHENTICATED", "Sign in required.", 401);
  if (hasDb()) {
    try {
      const rows = await getDb().select().from(notifications)
        .where(eq(notifications.userId, session.id))
        .orderBy(desc(notifications.createdAt)).limit(100);
      return ok(rows.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        read: item.isRead,
        createdAt: item.createdAt.toISOString(),
      })));
    } catch {
      console.error("Failed to load learner notifications from MySQL.");
      return fail("SERVICE_UNAVAILABLE", "Notifications are temporarily unavailable.", 503);
    }
  }
  return ok(db.listNotifications(session.id));
}
