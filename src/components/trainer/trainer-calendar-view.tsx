"use client";

import { useState, useEffect } from "react";
import { Notice } from "@/components/app-shell";
import { useTranslation } from "@/components/language/language-provider";
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  MapPin,
  Users,
  ChevronLeft,
  ChevronRight,
  Send,
  BookOpen,
  HelpCircle,
  Award,
  Video,
  X,
  CheckCircle2,
  Filter,
} from "lucide-react";
import type { TrainingSchedule } from "@/types/domain";

export function TrainerCalendarView() {
  const { t } = useTranslation();

  const [schedules, setSchedules] = useState<TrainingSchedule[]>([]);
  const [viewMode, setViewMode] = useState<"MONTH" | "WEEK" | "LIST">("MONTH");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Month navigation
  const [currentDate, setCurrentDate] = useState(new Date(2026, 10, 1)); // November 2026

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    eventType: "WORKSHOP" as const,
    startDate: "",
    endDate: "",
    venue: "NSSTA Campus Greater Noida / Virtual",
    targetDepartment: "Survey Design and Research Division (SDRD)",
    maxParticipants: 40,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadSchedules() {
      setLoading(true);
      try {
        const res = await fetch(`/api/trainer/schedules?type=${typeFilter}`);
        if (res.ok) {
          const data = await res.json();
          setSchedules(data.schedules || []);
        }
      } catch (err) {
        console.warn("Failed to load schedules:", err);
      } finally {
        setLoading(false);
      }
    }
    loadSchedules();
  }, [typeFilter]);

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/trainer/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        const data = await res.json();
        setSchedules((prev) => [...prev, data.schedule]);
        setCreateModalOpen(false);
        setToastMessage(`Scheduled "${formData.title}" added to Training Calendar!`);
        setFormData({
          title: "",
          description: "",
          eventType: "WORKSHOP",
          startDate: "",
          endDate: "",
          venue: "NSSTA Campus Greater Noida / Virtual",
          targetDepartment: "Survey Design and Research Division (SDRD)",
          maxParticipants: 40,
        });
      }
    } catch {
      setToastMessage("Failed to create training event.");
    } finally {
      setSubmitting(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  async function handleSendReminder(sch: TrainingSchedule) {
    try {
      await fetch("/api/trainer/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Upcoming Event: ${sch.title}`,
          content: `Reminder: ${sch.title} is scheduled for ${new Date(sch.startDate).toLocaleString()}. Venue: ${sch.venue || "Virtual"}.`,
          targetType: "DEPARTMENT",
          targetDepartment: sch.targetDepartment,
          priority: "HIGH",
        }),
      });
      setToastMessage(`Calendar reminder dispatched to ${sch.targetDepartment || "registered participants"}.`);
    } catch {
      setToastMessage("Failed to dispatch reminder.");
    } finally {
      setTimeout(() => setToastMessage(null), 4000);
    }
  }

  // Days in month calculation
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleString("default", { month: "long", year: "numeric" });
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarDays = [];
  for (let i = 0; i < firstDayIndex; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  function getEventsForDay(day: number) {
    return schedules.filter((s) => {
      const d = new Date(s.startDate);
      return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
    });
  }

  const typeColor = (t: string) => {
    switch (t) {
      case "WORKSHOP":
        return "bg-primary-container/20 border-primary-container/40 text-primary-fixed-dim";
      case "ASSESSMENT_WINDOW":
        return "bg-rose-500/20 border-rose-500/40 text-rose-400";
      case "COURSE_DEADLINE":
        return "bg-amber-500/20 border-amber-500/40 text-amber-400";
      case "WEBINAR":
        return "bg-secondary-container/20 border-secondary-container/40 text-secondary-fixed-dim";
      default:
        return "bg-surface-container-high border-outline-variant/30 text-on-surface";
    }
  };

  return (
    <div className="space-y-8 animate-fade-up max-w-6xl mx-auto pb-12 relative">
      <Notice />

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-surface-container-high border border-primary/40 text-on-surface px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-primary" />
          <p className="text-sm font-medium">{toastMessage}</p>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-outline-variant/20">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-xs text-primary-container">
            <CalendarIcon className="w-3.5 h-3.5" />
            NSSTA TRAINING CALENDAR & SCHEDULES
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface tracking-tight">
            Workforce Training Calendar
          </h1>
          <p className="text-on-surface-variant text-base max-w-2xl leading-relaxed">
            Coordinate nationwide training schedules, examination windows, faculty webinars, and officer certification milestones across all statistical divisions.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setCreateModalOpen(true)}
            className="glow-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase tracking-wider font-bold text-black shadow-lg"
          >
            <Plus className="w-4 h-4" />
            Schedule Event
          </button>
        </div>
      </header>

      {/* Controls Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-outline-variant/30 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Month Navigation */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
            className="p-2 rounded-xl bg-surface-container-high hover:bg-white/10 text-on-surface transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display text-base font-bold text-on-surface min-w-[160px] text-center">
            {monthName}
          </span>
          <button
            onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
            className="p-2 rounded-xl bg-surface-container-high hover:bg-white/10 text-on-surface transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* View Modes & Filters */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Event Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl bg-surface-container-high border border-outline-variant/30 px-3 py-1.5 text-xs text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="ALL">All Event Types</option>
            <option value="WORKSHOP">Workshops</option>
            <option value="ASSESSMENT_WINDOW">Assessment Windows</option>
            <option value="COURSE_DEADLINE">Course Deadlines</option>
            <option value="WEBINAR">Webinars</option>
          </select>

          {/* Mode Switcher */}
          <div className="flex items-center rounded-xl bg-surface-container-high p-1 border border-outline-variant/30 text-xs">
            {(["MONTH", "LIST"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded-lg text-xs font-label-caps uppercase transition-colors ${
                  viewMode === mode ? "bg-primary text-black font-bold shadow" : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {mode} View
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MONTH VIEW */}
      {viewMode === "MONTH" && (
        <article className="glass-panel rounded-3xl p-6 md:p-8 border border-outline-variant/30 space-y-4">
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-label-caps text-on-surface-variant uppercase pb-2 border-b border-outline-variant/20">
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="h-28 rounded-2xl bg-white/[0.02]" />;
              }

              const dayEvents = getEventsForDay(day);

              return (
                <div
                  key={`day-${day}`}
                  className="min-h-28 p-2 rounded-2xl bg-surface-container-high/40 border border-outline-variant/20 flex flex-col justify-between hover:border-primary/40 transition-colors"
                >
                  <span className="font-mono text-xs font-bold text-on-surface self-end">{day}</span>
                  <div className="space-y-1 overflow-y-auto max-h-20 custom-scrollbar">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => handleSendReminder(ev)}
                        title={`${ev.title} (${ev.eventType}) - Click to send reminder`}
                        className={`px-1.5 py-1 rounded text-[10px] font-semibold border truncate cursor-pointer transition-all hover:scale-102 ${typeColor(
                          ev.eventType
                        )}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      )}

      {/* LIST VIEW */}
      {viewMode === "LIST" && (
        <article className="glass-panel rounded-3xl p-6 md:p-8 border border-outline-variant/30 space-y-4">
          <div className="divide-y divide-outline-variant/15">
            {schedules.map((sch) => (
              <div
                key={sch.id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/5 px-4 -mx-4 rounded-xl transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-surface-container-high border border-outline-variant/30 flex flex-col items-center justify-center shrink-0">
                    <span className="text-[10px] font-label-caps uppercase text-primary font-bold">
                      {new Date(sch.startDate).toLocaleString("default", { month: "short" })}
                    </span>
                    <span className="font-display text-base font-bold text-on-surface leading-none">
                      {new Date(sch.startDate).getDate()}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-sm font-bold text-on-surface">{sch.title}</h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-label-caps uppercase font-bold border ${typeColor(
                          sch.eventType
                        )}`}
                      >
                        {sch.eventType}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-1 leading-relaxed max-w-xl">{sch.description}</p>
                    <div className="flex items-center gap-4 mt-2 text-[11px] text-on-surface-variant font-mono">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(sch.startDate).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {sch.venue || "Virtual"}
                      </span>
                      {sch.targetDepartment && (
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {sch.targetDepartment}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end md:self-auto shrink-0">
                  <button
                    onClick={() => handleSendReminder(sch)}
                    className="glow-button-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-label-caps uppercase font-bold"
                  >
                    <Send className="w-3 h-3" />
                    Dispatch Reminder
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
      )}

      {/* SCHEDULE EVENT MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6 md:p-8 border border-outline-variant/40 space-y-5 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <h3 className="font-display text-lg font-bold text-on-surface">Schedule Training Event / Window</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSchedule} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Event Title
                </label>
                <input
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Workshop: Advanced Survey Multipliers in PLFS"
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-3 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Event Type
                  </label>
                  <select
                    value={formData.eventType}
                    onChange={(e) => setFormData({ ...formData, eventType: e.target.value as any })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="WORKSHOP">Live NSSTA Workshop</option>
                    <option value="ASSESSMENT_WINDOW">Assessment Window</option>
                    <option value="COURSE_DEADLINE">Course Deadline</option>
                    <option value="WEBINAR">Faculty Webinar</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Target Department
                  </label>
                  <input
                    value={formData.targetDepartment}
                    onChange={(e) => setFormData({ ...formData, targetDepartment: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Start Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                    Venue / Webcast URL
                  </label>
                  <input
                    value={formData.venue}
                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                    className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-label-caps text-on-surface-variant uppercase tracking-wider block">
                  Description & Officer Guidelines
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Learning outcomes, pre-reading requirements, syllabus..."
                  className="w-full rounded-xl bg-surface-container-high border border-outline-variant/40 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-label-caps text-on-surface-variant hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="glow-button px-5 py-2.5 rounded-xl text-xs font-label-caps uppercase font-bold text-black shadow-lg"
                >
                  {submitting ? "Scheduling..." : "Confirm Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

