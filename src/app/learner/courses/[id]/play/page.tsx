import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getAvailableCourseDetail } from "@/lib/courses/mysql-catalogue";
import { CoursePlayer } from "@/components/course-player";

export const dynamic = "force-dynamic";

export default async function CoursePlayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const { course } = await getAvailableCourseDetail(id, session?.id);

  if (!course) {
    notFound();
  }

  return (
    <div className="animate-fade-up">
      <CoursePlayer course={course} />
    </div>
  );
}
