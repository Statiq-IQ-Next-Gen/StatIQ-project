import Link from "next/link";
import { redirect } from "next/navigation";
import { LearnerOnboardingForm } from "@/components/learner-onboarding-form";
import { getSession, redirectForRole } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LEARNER") redirect(redirectForRole(session.role));

  return (
    <main className="mx-auto min-h-[calc(100vh-5rem)] w-full max-w-4xl px-4 py-8 text-on-surface sm:px-6 lg:py-12">
      <section className="rounded-3xl border border-outline-variant bg-surface-container p-5 sm:p-8 lg:p-10">
        <p className="text-xs font-label-caps tracking-widest text-primary-container">LEARNER ONBOARDING</p>
        <h1 className="mt-3 text-3xl font-bold">Welcome, {session.name}</h1>
        <p className="mt-3 max-w-2xl leading-7 text-on-surface-variant">Set up your learner profile and career preferences. You can skip any optional step and continue to your dashboard.</p>
        <LearnerOnboardingForm />
        <p className="mt-8 text-xs text-on-surface-variant">Need an institutional account? <Link href="/login" className="underline underline-offset-4">Sign out and use your institution’s approved access route.</Link></p>
      </section>
    </main>
  );
}
