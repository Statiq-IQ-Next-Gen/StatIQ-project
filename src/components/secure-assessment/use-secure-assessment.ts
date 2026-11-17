"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export type IntegrityEventType =
  | "TAB_SWITCH"
  | "WINDOW_BLUR"
  | "FULLSCREEN_EXIT"
  | "COPY_ATTEMPT"
  | "PASTE_ATTEMPT"
  | "CUT_ATTEMPT"
  | "CONTEXT_MENU_ATTEMPT"
  | "RESTRICTED_SHORTCUT"
  | "SCREEN_CAPTURE_SESSION_DETECTED";

interface UseSecureAssessmentOptions {
  assessmentId: string;
  attemptId: string | null;
  isActive: boolean;
  violationLimit?: number;
  initialViolationCount?: number;
  onAutoSubmit: (reason: string) => Promise<void>;
}

export function useSecureAssessment({
  assessmentId,
  attemptId,
  isActive,
  violationLimit = 3,
  initialViolationCount = 0,
  onAutoSubmit,
}: UseSecureAssessmentOptions) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFullscreenPrompt, setShowFullscreenPrompt] = useState(false);
  const [violationCount, setViolationCount] = useState(initialViolationCount);
  const [activeWarning, setActiveWarning] = useState<{
    title: string;
    message: string;
    eventType: IntegrityEventType;
    currentCount: number;
  } | null>(null);

  // Debouncing to avoid double-counting visibility and blur events
  const lastVisibilityEventRef = useRef<number>(0);
  const isAutoSubmittingRef = useRef(false);

  // Send integrity event to server
  const reportEvent = useCallback(
    async (eventType: IntegrityEventType, metadata?: Record<string, any>) => {
      if (!attemptId || !isActive || isAutoSubmittingRef.current) return;

      try {
        const res = await fetch(`/api/assessments/${assessmentId}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId,
            eventType,
            metadata: metadata || null,
            violationLimit,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const newCount = typeof data.violationCount === "number" ? data.violationCount : violationCount + 1;
          setViolationCount(newCount);

          if (data.shouldAutoSubmit) {
            isAutoSubmittingRef.current = true;
            await onAutoSubmit("VIOLATION_LIMIT_EXCEEDED");
            return;
          }

          // Build appropriate user-facing warning
          let warningTitle = "Security Integrity Alert";
          let warningMsg = "Suspicious activity detected.";

          if (eventType === "FULLSCREEN_EXIT") {
            warningTitle = "Fullscreen Exited";
            warningMsg = "Assessments must be conducted in fullscreen mode. Please return to fullscreen immediately.";
          } else if (eventType === "TAB_SWITCH") {
            warningTitle = "Tab Switch Detected";
            warningMsg = "You switched to another browser tab. All tab navigation is monitored and logged.";
          } else if (eventType === "WINDOW_BLUR") {
            warningTitle = "Application Lost Focus";
            warningMsg = "You navigated away from the assessment window. Please keep the assessment in focus.";
          } else if (eventType === "COPY_ATTEMPT" || eventType === "CUT_ATTEMPT") {
            warningTitle = "Copy / Cut Action Blocked";
            warningMsg = "Copying or cutting assessment questions and options is strictly restricted.";
          } else if (eventType === "PASTE_ATTEMPT") {
            warningTitle = "Paste Action Blocked";
            warningMsg = "Pasting external content into the assessment is not permitted.";
          } else if (eventType === "CONTEXT_MENU_ATTEMPT") {
            warningTitle = "Context Menu Restricted";
            warningMsg = "Right-click context menu is disabled during the assessment session.";
          } else if (eventType === "RESTRICTED_SHORTCUT") {
            warningTitle = "Restricted Shortcut Detected";
            warningMsg = `Shortcut combination (${metadata?.key || "DevTools / Copy"}) is disabled.`;
          }

          setActiveWarning({
            title: warningTitle,
            message: warningMsg,
            eventType,
            currentCount: newCount,
          });
        }
      } catch (err) {
        console.error("Failed to report integrity event:", err);
      }
    },
    [attemptId, assessmentId, isActive, violationCount, violationLimit, onAutoSubmit]
  );

  // Request / Return to Fullscreen
  const requestFullscreen = useCallback(async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if ((document.documentElement as any).webkitRequestFullscreen) {
        await (document.documentElement as any).webkitRequestFullscreen();
      }
      setIsFullscreen(true);
      setShowFullscreenPrompt(false);
    } catch (err) {
      console.warn("Fullscreen request failed:", err);
      setShowFullscreenPrompt(true);
    }
  }, []);

  const dismissWarning = useCallback(() => {
    setActiveWarning(null);
  }, []);

  // Main listener effect
  useEffect(() => {
    if (!isActive) return;

    // 1. Initial check for fullscreen
    const checkFullscreenState = () => {
      const inFs = Boolean(
        document.fullscreenElement || (document as any).webkitFullscreenElement
      );
      setIsFullscreen(inFs);
      if (!inFs && isActive) {
        setShowFullscreenPrompt(true);
      } else {
        setShowFullscreenPrompt(false);
      }
    };

    checkFullscreenState();

    // 2. Fullscreen change listener
    const handleFullscreenChange = () => {
      const inFs = Boolean(
        document.fullscreenElement || (document as any).webkitFullscreenElement
      );
      setIsFullscreen(inFs);

      if (!inFs && isActive) {
        setShowFullscreenPrompt(true);
        reportEvent("FULLSCREEN_EXIT", { timestamp: Date.now() });
      } else if (inFs) {
        setShowFullscreenPrompt(false);
      }
    };

    // 3. Tab visibility listener
    const handleVisibilityChange = () => {
      if (!isActive) return;
      if (document.visibilityState === "hidden") {
        lastVisibilityEventRef.current = Date.now();
        reportEvent("TAB_SWITCH", { visibilityState: "hidden" });
      }
    };

    // 4. Window blur listener (debounced against visibility)
    const handleWindowBlur = () => {
      if (!isActive) return;
      const now = Date.now();
      // Skip if visibilitychange fired within 500ms (same tab switch event)
      if (now - lastVisibilityEventRef.current < 500) {
        return;
      }
      reportEvent("WINDOW_BLUR", { timestamp: now });
    };

    // 5. Clipboard restrictions
    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      reportEvent("COPY_ATTEMPT");
    };

    const handleCut = (e: ClipboardEvent) => {
      e.preventDefault();
      reportEvent("CUT_ATTEMPT");
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      reportEvent("PASTE_ATTEMPT");
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      reportEvent("CONTEXT_MENU_ATTEMPT");
    };

    // 6. Keyboard shortcut restrictions
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMac = typeof navigator !== "undefined" && navigator.platform?.toUpperCase().indexOf("MAC") >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;
      const key = e.key.toUpperCase();

      // Check restricted keys
      let restricted = false;

      // F12 (DevTools)
      if (e.key === "F12") {
        restricted = true;
      }
      // Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+P, Ctrl+S, Ctrl+U
      else if (cmdOrCtrl && ["C", "V", "X", "P", "S", "U"].includes(key)) {
        restricted = true;
      }
      // Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C (DevTools Inspect & Console)
      else if (cmdOrCtrl && e.shiftKey && ["I", "J", "C"].includes(key)) {
        restricted = true;
      }

      if (restricted) {
        e.preventDefault();
        e.stopPropagation();
        reportEvent("RESTRICTED_SHORTCUT", {
          key: `${cmdOrCtrl ? "Ctrl+" : ""}${e.shiftKey ? "Shift+" : ""}${key}`,
        });
      }
    };

    // Attach listeners
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("copy", handleCopy);
    document.addEventListener("cut", handleCut);
    document.addEventListener("paste", handlePaste);
    document.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("cut", handleCut);
      document.removeEventListener("paste", handlePaste);
      document.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isActive, reportEvent]);

  return {
    isFullscreen,
    showFullscreenPrompt,
    violationCount,
    activeWarning,
    requestFullscreen,
    dismissWarning,
  };
}

