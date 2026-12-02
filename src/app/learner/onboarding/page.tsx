import Link from "next/link";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, hasDb } from "@/db/client";
import { employees, learnerProfiles, userProfiles } from "@/db/schema";
import { getSession, redirectForRole } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect(redirectForRole(session.role));
  if (!hasDb()) {
    return <OnboardingStatus title="Profile setup is unavailable" detail="Please try again later or contact your organization administrator." />;
  }

  const database = getDb();
  const [profile] = await database.select({ firstName: userProfiles.firstName, lastName: userProfiles.lastName })
    .from(userProfiles).where(eq(userProfiles.userId, session.id)).limit(1);
  const [learnerProfile] = await database.select({ id: learnerProfiles.id, profileCompleted: learnerProfiles.profileCompleted })
    .from(learnerProfiles).where(eq(learnerProfiles.userId, session.id)).limit(1);
  const [employee] = await database.select({ id: employees.id })
    .from(employees).where(eq(employees.userId, session.id)).limit(1);

  if (!learnerProfile) {
    return <OnboardingStatus title="Learner profile setup is incomplete" detail="Your account is active, but its learner profile was not found. Please contact support so the profile can be repaired safely." />;
  }

  if (!employee) {
    const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || session.name;
    return (
      <main className="min-h-screen bg-background px-5 py-14 text-on-surface">
        <section className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-surface-container p-8 md:p-12">
          <p className="text-xs font-label-caps tracking-widest text-primary-container">LEARNER ONBOARDING</p>
          <h1 className="mt-3 text-3xl font-bold">Welcome, {name}</h1>
          <p className="mt-4 leading-7 text-on-surface-variant">
            Your account and learner profile are saved. An organization administrator must link your account to the correct organization before the system can offer organization-specific roles, baseline assessments, Skill Gap analysis or a personalized learning path.
          </p>
          <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200">
            No organization, employee record, target role or assessment score has been assumed or created for you.
          </p>
          <p className="mt-8 text-sm text-on-surface-variant">
            You can sign out from the learner workspace menu and return after your organization administrator completes the link.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-5 py-14 text-on-surface">
      <section className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-surface-container p-8 md:p-12">
        <p className="text-xs font-label-caps tracking-widest text-primary-container">LEARNER ONBOARDING</p>
        <h1 className="mt-3 text-3xl font-bold">Your organization profile is linked</h1>
        <p className="mt-4 leading-7 text-on-surface-variant">
          {learnerProfile.profileCompleted
            ? "Your learner profile is complete. Continue to assessments to build a measured competency baseline."
            : "Your learner profile is ready for completion. Choose an organization-approved target role and complete a baseline assessment before reviewing competency gaps."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/learner/assessments" className="rounded-xl bg-primary-container px-5 py-3 font-semibold text-black">View assessments</Link>
          <Link href="/learner/gaps" className="rounded-xl border border-white/15 px-5 py-3">Open Skill Gaps</Link>
        </div>
      </section>
    </main>
  );
}

function OnboardingStatus({ title, detail }: { title: string; detail: string }) {
  return (
    <main className="min-h-screen bg-background px-5 py-14 text-on-surface">
      <section className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-surface-container p-8 md:p-12">
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-4 leading-7 text-on-surface-variant">{detail}</p>
        <Link href="/learner" className="mt-8 inline-flex rounded-xl border border-white/15 px-5 py-3">Go to learner dashboard</Link>
      </section>
    </main>
  );
}
