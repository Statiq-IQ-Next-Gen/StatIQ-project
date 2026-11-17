"use client";

import { useState } from "react";
import { 
  ShieldCheck, 
  Maximize, 
  Eye, 
  CopySlash, 
  MousePointer, 
  AlertTriangle, 
  Info,
  CheckCircle2,
  Lock
} from "lucide-react";

interface SecureAssessmentInstructionsProps {
  assessmentTitle: string;
  timeLimitMinutes: number;
  questionCount?: number;
  onBegin: () => Promise<void>;
  isStarting: boolean;
  errorMessage?: string | null;
}

export function SecureAssessmentInstructions({
  assessmentTitle,
  timeLimitMinutes,
  questionCount = 5,
  onBegin,
  isStarting,
  errorMessage,
}: SecureAssessmentInstructionsProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);

  const handleStartClick = async () => {
    if (!acknowledged) return;
    setFullscreenError(null);

    try {
      // Explicit user gesture to request fullscreen
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if ((document.documentElement as any).webkitRequestFullscreen) {
        await (document.documentElement as any).webkitRequestFullscreen();
      }
    } catch (err: any) {
      console.warn("Fullscreen request failed or was dismissed:", err);
      setFullscreenError(
        "Fullscreen activation is required to begin this secure assessment. Please click below to allow fullscreen mode."
      );
      return;
    }

    // Call onBegin callback
    await onBegin();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-up">
      {/* Title Header */}
      <div className="glass-panel rounded-3xl p-8 border-t-[3px] border-t-primary-container shadow-2xl relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-container/30 bg-primary-container/10 font-label-caps text-xs text-primary-container font-bold">
            <Lock className="w-3.5 h-3.5" />
            STANDARD SECURE ASSESSMENT MODE
          </div>
          <div className="flex items-center gap-4 text-xs font-label-caps text-on-surface-variant">
            <span>Duration: <strong className="text-on-surface">{timeLimitMinutes} Mins</strong></span>
            <span>•</span>
            <span>Format: <strong className="text-on-surface">{questionCount} Questions</strong></span>
          </div>
        </div>

        <h1 className="font-display text-3xl md:text-4xl font-bold text-on-surface mb-3 tracking-tight">
          {assessmentTitle}
        </h1>
        <p className="text-on-surface-variant text-sm leading-relaxed max-w-2xl">
          This official competency assessment runs in <strong className="text-on-surface">Standard Secure Mode</strong> to preserve evaluation integrity and ensure authentic skill demonstration. Please read the guidelines below before starting.
        </p>
      </div>

      {/* Security Guidelines Grid */}
      <div className="glass-panel rounded-3xl p-6 md:p-8 space-y-6 border border-white/5">
        <h2 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary-container" />
          Assessment Environment & Integrity Rules
        </h2>

        <div className="grid md:grid-cols-2 gap-4 text-xs">
          {/* Rule 1: Fullscreen */}
          <div className="p-4 rounded-2xl bg-surface-container border border-white/5 flex gap-3.5">
            <Maximize className="w-5 h-5 text-primary-container shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface mb-1">1. Mandatory Fullscreen</p>
              <p className="text-on-surface-variant leading-relaxed">
                The assessment must be completed entirely in fullscreen mode. Exiting fullscreen will be logged as an integrity event.
              </p>
            </div>
          </div>

          {/* Rule 2: Tab Switching */}
          <div className="p-4 rounded-2xl bg-surface-container border border-white/5 flex gap-3.5">
            <Eye className="w-5 h-5 text-primary-container shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface mb-1">2. Tab Switching Monitored</p>
              <p className="text-on-surface-variant leading-relaxed">
                Switching to another browser tab or minimizing the window will trigger an immediate warning and record a violation.
              </p>
            </div>
          </div>

          {/* Rule 3: Copy / Paste Restrictions */}
          <div className="p-4 rounded-2xl bg-surface-container border border-white/5 flex gap-3.5">
            <CopySlash className="w-5 h-5 text-primary-container shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface mb-1">3. Copy, Paste & Cut Restricted</p>
              <p className="text-on-surface-variant leading-relaxed">
                Copying question text, cutting content, and pasting into answer inputs are strictly disabled during the session.
              </p>
            </div>
          </div>

          {/* Rule 4: Right-click & Context Menu */}
          <div className="p-4 rounded-2xl bg-surface-container border border-white/5 flex gap-3.5">
            <MousePointer className="w-5 h-5 text-primary-container shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface mb-1">4. Context Menu Disabled</p>
              <p className="text-on-surface-variant leading-relaxed">
                Right-clicking to inspect elements, view source, or invoke context shortcuts is disabled on all assessment pages.
              </p>
            </div>
          </div>

          {/* Rule 5: Focus Changes */}
          <div className="p-4 rounded-2xl bg-surface-container border border-white/5 flex gap-3.5">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface mb-1">5. Focus Loss Tracking</p>
              <p className="text-on-surface-variant leading-relaxed">
                Clicking outside the assessment window or launching secondary applications will pause the session and issue a warning.
              </p>
            </div>
          </div>

          {/* Rule 6: Warning & Auto-submission policy */}
          <div className="p-4 rounded-2xl bg-surface-container border border-white/5 flex gap-3.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-on-surface mb-1">6. 3-Warning Violation Policy</p>
              <p className="text-on-surface-variant leading-relaxed">
                You will receive up to 3 warnings for minor accidental events. Further violations will result in automatic submission.
              </p>
            </div>
          </div>
        </div>

        {/* Technical Limitation Disclosure */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex gap-3 text-xs text-amber-200/90 leading-relaxed">
          <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-amber-300 block mb-1">Browser-Level Security Limitation Disclosure:</strong>
            Standard Secure Mode applies best-effort browser restrictions. Browser-level web APIs cannot guarantee detection or prevention of external camera devices, secondary monitors, screen capture software, or hardware keystroke tools. StatIQ AI relies on ethical academic conduct.
          </div>
        </div>

        {/* Acknowledgment Checkbox */}
        <div className="pt-4 border-t border-white/10">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-1 w-4 h-4 rounded border-white/20 bg-surface-container-high text-primary-container focus:ring-primary-container"
            />
            <span className="text-sm text-on-surface">
              I have read and agree to adhere to the Standard Secure Assessment guidelines. I understand that leaving fullscreen, switching tabs, or copying text will be recorded on my official learning transcript.
            </span>
          </label>
        </div>

        {/* Error Banners */}
        {(fullscreenError || errorMessage) && (
          <div className="p-4 rounded-xl bg-error/10 border border-error/30 text-xs text-error flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{fullscreenError || errorMessage}</span>
          </div>
        )}

        {/* Action Button */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-xs text-on-surface-variant font-label-caps">
            Server timer begins upon entering fullscreen
          </span>

          <button
            type="button"
            disabled={!acknowledged || isStarting}
            onClick={handleStartClick}
            className={`w-full sm:w-auto px-8 py-3.5 rounded-xl font-label-caps text-xs font-bold transition-all flex items-center justify-center gap-2.5 ${
              acknowledged && !isStarting
                ? "glow-button-primary shadow-[0_0_25px_rgba(57,255,20,0.2)]"
                : "opacity-50 cursor-not-allowed bg-surface-container-highest text-on-surface-variant"
            }`}
          >
            <Maximize className="w-4 h-4" />
            {isStarting ? "PREPARING SECURE SESSION..." : "ENTER FULLSCREEN & BEGIN ASSESSMENT"}
          </button>
        </div>
      </div>
    </div>
  );
}
