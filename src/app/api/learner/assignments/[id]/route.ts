import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/db/store";
import { submitAssignmentWork } from "@/lib/services/assignment-service";
import { getDb, hasDb } from "@/db/client";
import { assignmentSubmissions } from "@/db/schema";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  const employeeId = session?.employeeId || "emp-ananya";

  const { id } = await params;
  const assignment = db.getAssignment(id);
  if (!assignment) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  }

  const comp = db.getCompetency(assignment.competencyId);
  const course = assignment.courseId ? db.getCourse(assignment.courseId) : undefined;
  const submissions = db.listAssignmentSubmissions(id, employeeId);
  const allocation = db.listAssignmentAllocations(id, employeeId)[0];

  const now = new Date();
  const deadline = new Date(assignment.deadline);
  const isPastDeadline = now > deadline;
  const hoursRemaining = Math.max(
    0,
    Math.round((deadline.getTime() - now.getTime()) / (1000 * 3600))
  );

  return NextResponse.json({
    assignment,
    competencyName: comp?.name ?? assignment.competencyId,
    courseTitle: course?.title,
    allocationStatus: allocation?.status ?? "ASSIGNED",
    isPastDeadline,
    hoursRemaining,
    submissions,
    latestSubmission: submissions[0],
    canSubmit:
      (submissions.length < assignment.maxAttempts ||
        submissions[0]?.status === "NEEDS_RESUBMISSION") &&
      (!isPastDeadline || assignment.lateSubmissionAllowed),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  const employeeId = session?.employeeId || "emp-ananya";

  const { id } = await params;

  try {
    const body = await request.json();
    const { comments = "", files = [] } = body;

    if (!comments.trim() && (!files || files.length === 0)) {
      return NextResponse.json(
        { error: "Please provide submission comments or attach completed files" },
        { status: 400 }
      );
    }

    const submission = submitAssignmentWork({
      assignmentId: id,
      employeeId,
      comments,
      files,
    });

    // Mirror to MySQL if connected
    if (hasDb()) {
      try {
        const sqlDb = getDb();
        await sqlDb.insert(assignmentSubmissions).values({
          id: submission.id,
          assignmentId: submission.assignmentId,
          employeeId: submission.employeeId,
          version: submission.version,
          comments: submission.comments,
          submittedAt: new Date(submission.submittedAt),
          isLate: submission.isLate,
          daysLate: submission.daysLate,
          status: submission.status,
          files: submission.files,
        });
      } catch (dbErr) {
        console.warn("MySQL sync warning for learner submission:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      submission,
      message: `Version ${submission.version} submitted successfully!`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to submit assignment" },
      { status: 400 }
    );
  }
}
