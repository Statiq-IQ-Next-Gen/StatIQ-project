import { db } from "@/db/store";
import { fail, ok } from "@/lib/api/http";
import { getSession } from "@/lib/auth/session";
import { getDb, hasDb } from "@/db/client";
import { notifications } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function PUT(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in required.", 401);
  const { id } = await params;
  if (hasDb()) {
    try {
      const database = getDb();
      const [existing] = await database.select({ id: notifications.id }).from(notifications)
        .where(and(eq(notifications.id, id), eq(notifications.userId, session.id))).limit(1);
      if (!existing) return fail("RESOURCE_NOT_FOUND", "Notification not found.", 404);
      await database.update(notifications).set({ isRead: true })
        .where(and(eq(notifications.id, id), eq(notifications.userId, session.id)));
      const [notification] = await database.select().from(notifications)
        .where(and(eq(notifications.id, id), eq(notifications.userId, session.id))).limit(1);
      if (!notification) return fail("RESOURCE_NOT_FOUND", "Notification not found.", 404);
      return ok({ notification: { id: notification.id, type: notification.type, title: notification.title, body: notification.body, read: notification.isRead, createdAt: notification.createdAt.toISOString() } });
    } catch {
      console.error("Failed to update learner notification in MySQL.");
      return fail("SERVICE_UNAVAILABLE", "Notifications are temporarily unavailable.", 503);
    }
  }
  const updated = db.markNotificationRead(id);
  if (!updated) return fail("RESOURCE_NOT_FOUND", "Notification not found.", 404);
  return ok({ notification: updated });
}
