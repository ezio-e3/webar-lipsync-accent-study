"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Session inactivity limit (SESSION_PACING). Activity = any touch/key on the
// page, plus explicit markActive() calls (WebARView calls it while the
// stimulus is actually playing, since watching involves no touches).
// Returns whether the warning is showing and a markActive to call.
export function useInactivityTimeout(
  active: boolean,
  warningMs: number,
  timeoutMs: number,
  onTimeout: () => void
) {
  const lastActivityRef = useRef(0);
  const [isWarning, setIsWarning] = useState(false);
  const onTimeoutRef = useRef(onTimeout);
  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  const markActive = useCallback(() => {
    lastActivityRef.current = performance.now();
  }, []);

  useEffect(() => {
    if (!active) return;
    lastActivityRef.current = performance.now();
    const onInput = () => {
      lastActivityRef.current = performance.now();
      setIsWarning(false);
    };
    window.addEventListener("pointerdown", onInput, { capture: true });
    window.addEventListener("keydown", onInput, { capture: true });
    const id = window.setInterval(() => {
      const idleMs = performance.now() - lastActivityRef.current;
      if (idleMs >= timeoutMs) {
        window.clearInterval(id);
        onTimeoutRef.current();
      } else {
        setIsWarning(idleMs >= warningMs);
      }
    }, 5000);
    return () => {
      window.removeEventListener("pointerdown", onInput, { capture: true });
      window.removeEventListener("keydown", onInput, { capture: true });
      window.clearInterval(id);
    };
  }, [active, warningMs, timeoutMs]);

  // Only while the limit applies: once the session has ended (or reached the
  // debrief) a warning still set from before must not stay on screen.
  return { isWarning: active && isWarning, markActive };
}
