import { NextResponse } from "next/server";
import { db } from "@/db/store";
import { getSession, canAccess } from "@/lib/auth/session";
import { getDb, hasDb } from "@/db/client";
import { trainerAnnouncements, notifications } from "@/db/schema";
import type { TrainerAnnouncement } from "@/types/domain";

export async function GET() {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const announcements = db.listAnnouncements();
  return NextResponse.json({ announcements });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canAccess(session.role, "trainer")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { title, content, targetType = "ALL", targetDepartment, targetEmployeeId, priority = "NORMAL" } = body;

    if (!title || !content) {
      return NextResponse.json({ error: "Title and content are required" }, { status: 400 });
    }

    const newAnnouncement: TrainerAnnouncement = {
      id: `ann-${Date.now().toString(36)}`,
      trainerId: session.id,
      title,
      content,
      targetType,
      targetDepartment,
      targetEmployeeId,
      priority,
      createdAt: new Date().toISOString(),
    };

    db.addAnnouncement(newAnnouncement);

    if (hasDb()) {
      try {
        const mysqlDb = getDb();
        await mysqlDb.insert(trainerAnnouncements).values({
          id: newAnnouncement.id,
          trainerId: session.id,
          title,
          content,
          targetType,
          targetDepartment: targetDepartment || null,
          targetEmployeeId: targetEmployeeId || null,
          priority,
        });
      } catch (err) {
        console.warn("Failed to persist announcement to MySQL:", err);
      }
    }

    // Broadcast notifications to relevant learners
    let targetEmployees = db.listEmployees().filter((e) => e.id !== "emp-ravi");
    if (targetType === "DEPARTMENT" && targetDepartment) {
      targetEmployees = targetEmployees.filter((e) => e.departmentId === targetDepartment);
    } else if (targetType === "INDIVIDUAL" && targetEmployeeId) {
      targetEmployees = targetEmployees.filter((e) => e.id === targetEmployeeId);
    }

    for (const emp of targetEmployees) {
      db.addNotification({
        id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        userId: emp.userId || emp.id,
        type: "TRAINER_ANNOUNCEMENT",
        title: `Faculty Announcement: ${title}`,
        body: content,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({ success: true, announcement: newAnnouncement, recipientCount: targetEmployees.length }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to broadcast announcement" }, { status: 500 });
  }
}

