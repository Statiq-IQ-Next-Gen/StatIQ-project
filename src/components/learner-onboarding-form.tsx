"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type OnboardingData = {
  organizationLinked: boolean;
  organizationType: "public" | "institutional" | "unlinked";
  employeeLinked: boolean;
  profile: null | {
    fullName: string;
    highestQualification: string;
    yearsExperience: number | null;
    currentResponsibilities: string;
    profileCompleted: boolean;
    preferredLanguage: string;
  };
  targetRole: string | null;
  targetRoleId?: string | null;
  roles: Array<{ id: string; title: string; description: string | null; level: string | null }>;
};

export function LearnerOnboardingForm() {
  const router = useRouter();
  const [data, setData] = useState<OnboardingData | null>(null);
  const [fullName, setFullName] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");
  const [responsibilities, setResponsibilities] = useState("");
  const [language, setLanguage] = useState("en");
  const [targetRoleId, setTargetRoleId] = useState("");
  const [independentLearner, setIndependentLearner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const stepComplete = [
    Boolean(data?.organizationLinked && data.employeeLinked),
    Boolean(data?.profile?.profileCompleted),
    Boolean(data?.targetRole),
    false,
    false,
  ];
  const currentStep = stepComplete.findIndex((complete) => !complete);
  const needsPublicRecovery = data?.organizationType === "unlinked" || (data?.organizationType === "public" && !data.employeeLinked);
  const needsInstitutionReview = data?.organizationType === "institutional" && !data.employeeLinked;

  useEffect(() => {
    let active = true;
    fetch("/api/learner/onboarding", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Onboarding information could not be loaded.");
        if (!active) return;
        const result = payload as OnboardingData;
        setData(result);
        setFullName(result.profile?.fullName ?? "");
        setQualification(result.profile?.highestQualification ?? "");
        setExperience(result.profile?.yearsExperience == null ? "" : String(result.profile.yearsExperience));
        setResponsibilities(result.profile?.currentResponsibilities ?? "");
        setLanguage(result.profile?.preferredLanguage ?? "en");
        setTargetRoleId(result.targetRoleId ?? result.roles.find((role) => role.title === result.targetRole)?.id ?? "");
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Onboarding information could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const save = async () => {
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      const response = await fetch("/api/learner/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(needsPublicRecovery ? { independentLearner } : {}),
          fullName: fullName.trim(),
          highestQualification: qualification,
          yearsExperience: experience === "" ? null : Number(experience),
          currentResponsibilities: responsibilities,
          preferredLanguage: language,
          targetRoleId: targetRoleId || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Your changes could not be saved.");
      setSaved(true);
      router.push("/learner");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your changes could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="mt-8 text-on-surface-variant" role="status">Loading your setup…</p>;

  return (
    <div className="mt-8 space-y-8">
      <ol aria-label="Onboarding progress" className="grid grid-cols-3 gap-2 text-sm sm:grid-cols-5">
        {["Account", "Profile", "Career goal", "Baseline", "Dashboard"].map((label, index) => (
          <li key={label} aria-current={currentStep === index ? "step" : undefined} className={`rounded-xl border px-3 py-2 ${stepComplete[index] ? "border-primary/30 bg-primary/10 text-primary" : currentStep === index ? "border-primary/40 text-on-surface" : "border-outline-variant text-on-surface-variant"}`}>
            <span className="mr-2 font-semibold">{stepComplete[index] ? "✓" : index + 1}</span>{label}
          </li>
        ))}
      </ol>

      <section className="space-y-4" aria-labelledby="account-status">
        <div>
          <h2 id="account-status" className="text-xl font-semibold">Account setup</h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            {needsInstitutionReview
              ? "Your institutional account is linked, but its learner profile is incomplete. Ask your organization administrator to review the link; this form will not move you into another organization."
              : data?.organizationLinked
                ? `Your account is linked to ${data.organizationType === "public" ? "StatIQ Learning Academy" : "your organization"}${data.employeeLinked ? " and your learner profile is ready." : ", but the learner profile needs recovery."}`
                : "Choose independent learning to link your account to StatIQ Learning Academy. If you belong to an institution, stop here and use its approved invitation."}
          </p>
        </div>
        {needsPublicRecovery && (
          <label className="flex min-h-11 items-start gap-3 rounded-xl border border-outline-variant p-4 text-sm">
            <input className="mt-1 size-4" type="checkbox" checked={independentLearner} onChange={(event) => setIndependentLearner(event.target.checked)} />
            <span>I am joining as an independent learner, not through a school, university, government agency, or other institution.</span>
          </label>
        )}
      </section>

      <section className="space-y-4" aria-labelledby="profile-heading">
        <div>
          <h2 id="profile-heading" className="text-xl font-semibold">Personal profile</h2>
          <p className="mt-1 text-sm text-on-surface-variant">Add what you are comfortable sharing. You can update this later.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">Full name
            <input required maxLength={255} value={fullName} onChange={(event) => setFullName(event.target.value)} className="min-h-11 w-full rounded-xl border border-outline bg-surface-container-low px-3 text-on-surface focus-visible:outline-2 focus-visible:outline-primary" />
          </label>
          <label className="space-y-1 text-sm">Highest qualification (optional)
            <input maxLength={255} value={qualification} onChange={(event) => setQualification(event.target.value)} className="min-h-11 w-full rounded-xl border border-outline bg-surface-container-low px-3 text-on-surface focus-visible:outline-2 focus-visible:outline-primary" />
          </label>
          <label className="space-y-1 text-sm">Years of experience (optional)
            <input type="number" min={0} max={80} value={experience} onChange={(event) => setExperience(event.target.value)} className="min-h-11 w-full rounded-xl border border-outline bg-surface-container-low px-3 text-on-surface focus-visible:outline-2 focus-visible:outline-primary" />
          </label>
          <label className="space-y-1 text-sm">Preferred language
            <select value={language} onChange={(event) => setLanguage(event.target.value)} className="min-h-11 w-full rounded-xl border border-outline bg-surface-container-low px-3 text-on-surface focus-visible:outline-2 focus-visible:outline-primary">
              <option value="en">English</option><option value="hi">Hindi</option><option value="ta">Tamil</option><option value="te">Telugu</option><option value="bn">Bengali</option>
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-sm">Learning or professional interests (optional)
          <textarea maxLength={2000} rows={3} value={responsibilities} onChange={(event) => setResponsibilities(event.target.value)} className="w-full rounded-xl border border-outline bg-surface-container-low p-3 text-on-surface focus-visible:outline-2 focus-visible:outline-primary" />
        </label>
      </section>

      <section className="space-y-3" aria-labelledby="career-heading">
        <div>
          <h2 id="career-heading" className="text-xl font-semibold">Career preference</h2>
          <p className="mt-1 text-sm text-on-surface-variant">A target role is optional and can be selected later.</p>
        </div>
        {data?.roles.length ? (
          <label className="block space-y-1 text-sm">Target role
            <select value={targetRoleId} onChange={(event) => setTargetRoleId(event.target.value)} className="min-h-11 w-full rounded-xl border border-outline bg-surface-container-low px-3 text-on-surface focus-visible:outline-2 focus-visible:outline-primary">
              <option value="">Choose later</option>
              {data.roles.map((role) => <option key={role.id} value={role.id}>{role.title}{role.level ? ` · ${role.level}` : ""}</option>)}
            </select>
          </label>
        ) : <p className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">No target roles are configured for this organization yet. You can continue to courses and assessments, and choose a role when one becomes available.</p>}
      </section>

      <section className="rounded-xl border border-outline-variant p-4" aria-labelledby="baseline-heading">
        <h2 id="baseline-heading" className="font-semibold">Baseline assessment</h2>
        <p className="mt-1 text-sm text-on-surface-variant">
          {targetRoleId
            ? "Saving your profile and target role prepares your personalized role-specific baseline assessment automatically. No scores are assumed until you complete it."
            : "Your skills stay unassessed until you complete an assessment. No scores or readiness results are created during setup."}
        </p>
        <Link href="/learner/assessments" className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-outline px-4 text-sm text-on-surface">Browse assessments</Link>
      </section>

      {error && <p role="alert" className="rounded-xl border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</p>}
      {saved && <p role="status" className="text-sm text-primary">Your onboarding details are saved.</p>}
      <div className="flex flex-wrap justify-between gap-3">
        <Link href="/learner" className="inline-flex min-h-11 items-center rounded-xl border border-outline px-4 text-on-surface">Skip for now</Link>
        <button type="button" disabled={saving || Boolean(needsInstitutionReview) || Boolean(needsPublicRecovery && !independentLearner)} onClick={() => save()} className="min-h-11 rounded-xl bg-primary px-6 font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? "Saving…" : "Save and continue"}
        </button>
      </div>
    </div>
  );
}
