import { describe, it, expect } from "vitest";
import { db } from "@/db/store";
import type { TrainingIntervention, TrainingSchedule } from "@/types/domain";

describe("Trainer Workforce Workspace Engine", () => {
  it("should calculate correct baseline KPIs and track enrolled learners", () => {
    const learners = db.listEmployees().filter((e) => e.id !== "emp-ravi");
    expect(learners.length).toBeGreaterThan(0);

    const enrollments = db.listEnrollments();
    const completed = enrollments.filter((e) => e.status === "completed").length;
    expect(enrollments.length).toBeGreaterThanOrEqual(completed);
  });

  it("should create and track training interventions with lifecycle progression", () => {
    const testIntervention: TrainingIntervention = {
      id: "itv-test-unit",
      trainerId: "usr-trainer",
      employeeId: "emp-amit",
      competencyId: "c-sql",
      courseId: "course-sql-microdata",
      assessmentId: "asm-sql",
      status: "ASSIGNED",
      deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      instructions: "Unit test intervention",
      initialScore: 48,
      targetScore: 80,
      assignedAt: new Date().toISOString(),
    };

    db.addIntervention(testIntervention);
    const list = db.listInterventions("emp-amit");
    const found = list.find((i) => i.id === "itv-test-unit");

    expect(found).toBeDefined();
    expect(found?.status).toBe("ASSIGNED");

    // Progress intervention
    const updated = db.updateIntervention("itv-test-unit", {
      status: "COMPLETED",
      finalScore: 86,
      completedAt: new Date().toISOString(),
    });

    expect(updated?.status).toBe("COMPLETED");
    expect(updated?.finalScore).toBe(86);
  });

  it("should manage training schedules and calendar items", () => {
    const newSchedule: TrainingSchedule = {
      id: "sch-test-unit",
      title: "Unit Test Sampling Workshop",
      eventType: "WORKSHOP",
      startDate: new Date(Date.now() + 5 * 86400000).toISOString(),
      endDate: new Date(Date.now() + 5 * 86400000 + 3 * 3600000).toISOString(),
      targetDepartment: "Survey Design and Research Division (SDRD)",
      trainerId: "usr-trainer",
      venue: "NSSTA Greater Noida",
      status: "SCHEDULED",
      maxParticipants: 35,
    };

    db.addSchedule(newSchedule);
    const schedules = db.listSchedules();
    expect(schedules.some((s) => s.id === "sch-test-unit")).toBe(true);

    db.deleteSchedule("sch-test-unit");
    const updatedSchedules = db.listSchedules();
    expect(updatedSchedules.some((s) => s.id === "sch-test-unit")).toBe(false);
  });

  it("should broadcast trainer announcements to notification store", () => {
    const announcement = {
      id: "ann-test-unit",
      trainerId: "usr-trainer",
      title: "Unit Test Broadcast Notice",
      content: "This is a test notification",
      targetType: "ALL" as const,
      priority: "HIGH" as const,
      createdAt: new Date().toISOString(),
    };

    db.addAnnouncement(announcement);
    const all = db.listAnnouncements();
    expect(all.some((a) => a.id === "ann-test-unit")).toBe(true);
  });
});

