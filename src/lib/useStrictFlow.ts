"use client";

import { useEffect, useState } from "react";

const ACTIVE_SESSION_KEY = "webar-active-session";

// Strict linear progression (Phase 5 brief): no going back, no silent
// restarts. Steps already can't be skipped (each needs its input); this
// covers the browser itself:
// - Back button: a history entry is pushed so Back stays on the page; each
//   attempt is logged and re-blocked.
// - Leaving/reloading: the browser's "leave site?" prompt is requested.
// - A reload that happens anyway ends the session (the page shows an
//   "interrupted" screen) instead of resuming. Resuming would break the
//   uninterrupted-exposure condition; everything logged up to that point is
//   already in the offline queue / database. The marker lives in
//   sessionStorage, so it's per tab and cleared when the tab closes.
export function useStrictFlow(
  sessionId: string | null,
  isFinished: boolean,
  logEvent: (eventType: string, detail?: Record<string, unknown>) => void
) {
  const [interruptedSessionId, setInterruptedSessionId] = useState<string | null>(null);

  // Detect a reload of a session that was in progress in this tab.
  useEffect(() => {
    try {
      const previous = sessionStorage.getItem(ACTIVE_SESSION_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (previous) setInterruptedSessionId(previous);
    } catch {
      // Storage blocked (private mode etc.) - reload detection unavailable.
    }
  }, []);

  useEffect(() => {
    if (!sessionId || isFinished) {
      if (isFinished) {
        try {
          sessionStorage.removeItem(ACTIVE_SESSION_KEY);
        } catch {}
      }
      return;
    }
    try {
      sessionStorage.setItem(ACTIVE_SESSION_KEY, sessionId);
    } catch {}

    history.pushState({ strictFlow: true }, "");
    const handlePopState = () => {
      history.pushState({ strictFlow: true }, "");
      logEvent("back_navigation_blocked");
    };
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Legacy browsers need a returnValue to show the prompt.
      event.returnValue = "";
    };
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [sessionId, isFinished, logEvent]);

  return { interruptedSessionId };
}
