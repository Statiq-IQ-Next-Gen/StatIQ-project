"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import { OfflineIndicator } from "@/components/offline-indicator";
import { SignOutButton } from "@/components/sign-out-button";
import { LanguageSelector } from "@/components/language/language-selector";
import { useTranslation } from "@/components/language/language-provider";
import type { SessionUser } from "@/types/domain";

export function AppShell({
  session,
  area,
  children,
}: {
  session: SessionUser;
  area: "learner" | "trainer" | "admin";
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isLearner = area === "learner";

  useEffect(() => setMobileNavOpen(false), [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  const learnerNav = [
    ["/learner", t("nav.dashboard", "Dashboard")],
    ["/learner/profile", t("nav.profile", "Profile")],
    ["/learner/competencies", t("nav.passport", "Passport")],
    ["/learner/gaps", t("nav.skillGaps", "Skill Gaps")],
    ["/nextgen/recommendations", t("nav.learningPath", "Learning Path")],
    ["/learner/courses", t("nav.courses", "Courses")],
    ["/learner/assessments", t("nav.assessments", "Assessments")],
    ["/learner/assignments", t("nav.assignments", "Assignments")],
    ["/learner/interventions", t("nav.remediationPlans", "Remediation Plans")],
    ["/learner/attendance", t("nav.attendance", "Attendance")],
    ["/learner/certificates", t("nav.certificates", "Certificates")],
    ["/learner/achievements", t("nav.achievements", "Achievements")],
    ["/learner/notes", t("nav.notes", "Notes")],
    ["/learner/bookmarks", t("nav.bookmarks", "Bookmarks")],
    ["/learner/community", t("nav.community", "Community")],
    ["/learner/notifications", t("nav.notifications", "Notifications")],
    ["/learner/tutor", t("nav.aiTutor", "AI Tutor")],
    ["/learner/microdata", t("nav.microdata", "Microdata")],
  ];

  const trainerNav = [
    ["/trainer", t("nav.dashboard", "Dashboard")],
    ["/trainer/courses", t("nav.courses", "Courses")],
    ["/trainer/quiz", t("nav.quizStudio", "Quiz Studio")],
    ["/trainer/assignments", t("nav.assignments", "Assignments")],
    ["/trainer/interventions", t("nav.trainingInterventions", "Training Interventions")],
    ["/trainer/learners", t("nav.learners", "Learners")],
    ["/trainer/cohorts", t("nav.cohorts", "Cohorts & Batches")],
    ["/trainer/attendance", t("nav.attendanceManagement", "Attendance Management")],
    ["/trainer/certifications", t("nav.certificationCompliance", "Certifications & Compliance")],
    ["/trainer/calendar", t("nav.trainingCalendar", "Training Calendar")],
    ["/trainer/reports", t("nav.reports", "Reports & Analytics")],
    ["/trainer/microdata", t("nav.microdata", "Microdata")],
  ];

  const adminNav = [
    ["/admin", t("nav.commandCenter", "Command Center")],
    ["/admin/data", t("nav.data", "Data")],
    ["/admin/data-sources", t("nav.dataSources", "Data Sources")],
    ["/admin/heatmap", t("nav.heatmap", "Heatmap")],
    ["/admin/risk", t("nav.skillRisk", "Skill Risk")],
    ["/admin/assistant", t("nav.analyticsAssistant", "Analytics Assistant")],
  ];

  const nav = area === "learner" ? learnerNav : area === "trainer" ? trainerNav : adminNav;

  return (
    <div className={`min-h-screen bg-background text-on-surface relative transition-colors duration-300 ${isLearner ? "learner-workspace md:grid md:grid-cols-[260px_1fr]" : "md:grid md:grid-cols-[260px_1fr]"}`}>
      {/* Background mesh */}
      <div className="mesh-bg opacity-50 z-0 pointer-events-none" />

      {/* Sidebar */}
      {isLearner && mobileNavOpen && <button type="button" aria-label="Close navigation menu" className="fixed inset-0 z-30 bg-slate-950/50 md:hidden" onClick={() => setMobileNavOpen(false)} />}
      <aside id={isLearner ? "learner-primary-navigation" : undefined} className={isLearner
        ? `fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(84vw,300px)] flex-col border-r border-white/5 bg-surface-container-lowest/95 shadow-xl backdrop-blur-xl transition-transform duration-200 md:sticky md:top-0 md:h-screen md:w-auto md:translate-x-0 md:shadow-none ${mobileNavOpen ? "translate-x-0" : "-translate-x-full"}`
        : "border-b border-white/5 bg-surface-container-lowest/80 backdrop-blur-xl md:border-b-0 md:border-r z-10 sticky top-0 md:h-screen flex flex-col"}>
        <div className="px-6 py-6 border-b border-white/5">
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-container to-primary-container/60 flex items-center justify-center font-bold text-black text-sm">
              Σ
            </div>
            <p className="font-display text-lg font-bold tracking-tight">StatIQ AI</p>
          </Link>
          <div className="mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-primary-container/20 bg-primary-container/10">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
            <span className="text-[10px] font-label-caps text-primary-container uppercase font-bold">
              {t(`role.${area}`, area)} {t("common.workspace", "Workspace")}
            </span>
          </div>
          {isLearner && <button type="button" className="mt-4 min-h-11 w-full rounded-xl border border-white/10 px-3 text-left text-sm font-medium text-on-surface md:hidden" onClick={() => setMobileNavOpen(false)}>Close menu</button>}
        </div>
        
        <nav aria-label={`${area} navigation`} className={isLearner ? "flex-1 flex flex-col gap-1 overflow-y-auto px-4 py-4 custom-scrollbar" : "flex-1 flex gap-1 overflow-x-auto px-4 py-4 md:flex-col md:overflow-y-auto custom-scrollbar"}>
          {nav.map(([href, label]) => {
            const isActive =
              pathname === href ||
              (href !== "/learner" && href !== "/trainer" && href !== "/admin" && pathname.startsWith(href));

            return (
              <Link
                key={href}
                href={href}
                className={`min-h-11 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition-all flex items-center justify-between ${
                  isActive
                    ? "bg-primary-container/15 text-primary-container font-bold border border-primary-container/30 shadow-[0_0_15px_rgba(57,255,20,0.08)]"
                    : "text-on-surface-variant hover:bg-black/5 dark:hover:bg-white/5 hover:text-on-surface active:scale-98"
                }`}
              >
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {isLearner && <div className="border-t border-white/10 p-4 md:hidden"><LanguageSelector variant="dropdown" /></div>}

        <div className="p-4 border-t border-white/5 mt-auto hidden md:block">
           <p className="text-[10px] text-on-surface-variant/50 font-label-caps text-center">SIH 2026 · PS 26101</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-col min-h-screen relative z-10 w-full overflow-hidden">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-2 border-b border-white/5 bg-surface/80 backdrop-blur-md px-3 py-3 sm:px-6 sm:py-4 sticky top-0 z-20">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {isLearner && <button type="button" aria-label="Open navigation menu" aria-expanded={mobileNavOpen} aria-controls="learner-primary-navigation" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-on-surface hover:bg-black/5 dark:hover:bg-white/5 md:hidden" onClick={() => setMobileNavOpen(true)}><span aria-hidden="true" className="text-xl leading-none">☰</span></button>}
            <div className="hidden h-10 w-10 shrink-0 rounded-full bg-surface-container-high border border-white/10 sm:flex items-center justify-center font-display font-bold text-on-surface">
              {session.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="max-w-[25vw] truncate text-sm font-bold text-on-surface leading-none sm:max-w-none" title={session.name}>{session.name}</p>
              <p className="mt-1 hidden text-xs text-on-surface-variant uppercase font-label-caps tracking-wider sm:block">
                {t(`role.${session.role.toLowerCase()}`, session.role.replace("_", " "))}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {isLearner ? <div className="hidden sm:block"><LanguageSelector variant="dropdown" /></div> : <LanguageSelector variant="dropdown" />}
            <ThemeToggle />
            <div className={isLearner ? "[&_button]:min-h-11 [&_button]:px-2" : undefined}><SignOutButton /></div>
          </div>
        </header>

        <OfflineIndicator />
        
        {/* Page Content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10 lg:max-w-6xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const { t, tEntity } = useTranslation();
  const transLabel = t(label, tEntity(label, label));
  const transHint = hint ? t(hint, tEntity(hint, hint)) : undefined;

  return (
    <div className="glass-panel glass-panel-interactive rounded-2xl p-6 flex flex-col justify-between group">
      <div>
        <p className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest">{transLabel}</p>
        <p className="mt-2 font-display text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary-container to-secondary-container">
          {value}
        </p>
      </div>
      {transHint ? (
        <p className="mt-4 text-xs text-on-surface-variant/80 border-t border-white/5 pt-3 group-hover:text-on-surface-variant transition-colors line-clamp-1" title={transHint}>
          {transHint}
        </p>
      ) : null}
    </div>
  );
}

export function Notice() {
  const { t } = useTranslation();
  return (
    <div className="mb-8 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-low border border-white/5 text-sm text-on-surface-variant">
      <span className="w-2 h-2 rounded-full bg-secondary-container shrink-0" />
      {t("learner.workspaceStatus", "StatIQ learning workspace")}
    </div>
  );
}
