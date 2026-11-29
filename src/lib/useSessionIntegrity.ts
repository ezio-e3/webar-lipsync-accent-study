"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { enqueue } from "@/lib/offlineQueue";
import { highResUnixMs } from "@/lib/highResClock";
import type { TrialIntegrityTracker } from "@/lib/trialIntegrity";

export interface TrialContext {
  trialId: string | null;
  tracker: TrialIntegrityTracker | null;
}

// Session-integrity monitoring (pre-Phase-5 review §2.6, §3.1, §4) - no
// Unity equivalent (a native app owns the screen; a browser tab doesn't).
// Follows jsPsych's "record browser interactions" practice: blur/focus and
// fullscreen enter/exit are logged as data-quality signals, here extended
// with page visibility (app switch / screen lock), orientation and Screen
// Wake Lock. Exposes the live state WebARView's playback gate needs
// (visible, focused, portrait) so playback pauses the moment flow breaks.
//
// Active from the pre-session checklist onward (a session row must exist to
// log against). getTrialContext is read at event time, so events land on
// whichever trial is current without re-subscribing listeners.
export function useSessionIntegrity(
  sessionId: string | null,
  active: boolean,
  getTrialContext: () => TrialContext
) {
  const [isPageVisible, setIsPageVisible] = useState(true);
  const [isFocused, setIsFocused] = useState(true);
  const [isPortrait, setIsPortrait] = useState(true);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const getTrialContextRef = useRef(getTrialContext);
  useEffect(() => {
    getTrialContextRef.current = getTrialContext;
  }, [getTrialContext]);

  const logEvent = useCallback(
    (eventType: string, detail?: Record<string, unknown>) => {
      if (!sessionId) return;
      const nowMs = highResUnixMs();
      enqueue("/api/session-events", {
        session_id: sessionId,
        trial_id: getTrialContextRef.current().trialId,
        entries: [
          {
            idempotency_key: crypto.randomUUID(),
            event_type: eventType,
            detail,
            unix_time_ms: Math.round(nowMs),
            monotonic_ms: performance.now(),
          },
        ],
      });
    },
    [sessionId]
  );

  // Screen Wake Lock: without it the phone can dim/lock mid-trial, which is
  // both an interruption and a change in viewing conditions. The browser
  // releases the lock whenever the page is hidden, so it's re-requested on
  // every return to visible.
  const acquireWakeLock = useCallback(async () => {
    if (!("wakeLock" in navigator)) {
      logEvent("wake_lock_unsupported");
      return;
    }
    if (wakeLockRef.current && !wakeLockRef.current.released) return;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      wakeLockRef.current = sentinel;
      logEvent("wake_lock_acquired");
      sentinel.addEventListener("release", () => logEvent("wake_lock_released"));
    } catch (err) {
      logEvent("wake_lock_failed", { error: err instanceof Error ? err.message : String(err) });
    }
  }, [logEvent]);

  useEffect(() => {
    if (!active || !sessionId) return;

    const portraitQuery = window.matchMedia("(orientation: portrait)");
    // Initial snapshot of the external browser state on activation.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsPageVisible(document.visibilityState === "visible");
    setIsFocused(document.hasFocus());
    setIsPortrait(portraitQuery.matches);
    acquireWakeLock();

    const handleVisibility = () => {
      const visible = document.visibilityState === "visible";
      setIsPageVisible(visible);
      logEvent(visible ? "page_visible" : "page_hidden");
      if (!visible) {
        getTrialContextRef.current().tracker?.recordPageHidden();
      } else {
        acquireWakeLock();
      }
    };
    const handleBlur = () => {
      setIsFocused(false);
      logEvent("window_blur");
      getTrialContextRef.current().tracker?.recordWindowBlur();
    };
    const handleFocus = () => {
      setIsFocused(true);
      logEvent("window_focus");
    };
    const handleOrientation = (event: MediaQueryListEvent) => {
      setIsPortrait(event.matches);
      logEvent("orientation_change", { portrait: event.matches });
    };
    const handleFullscreen = () => {
      logEvent(document.fullscreenElement ? "fullscreen_enter" : "fullscreen_exit");
    };
    const handlePageHide = () => logEvent("page_hide");
    // Audio output changes (headphones unplugged/connected, Bluetooth
    // connect/disconnect) fire devicechange on most browsers. Logged with
    // the current output list so a mid-session switch to the phone speaker
    // or to Bluetooth is visible in the data. Labels may be empty without
    // permissions; the count and kinds still show the change.
    const handleDeviceChange = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        logEvent("media_devices_changed", {
          audio_outputs: devices.filter((d) => d.kind === "audiooutput").map((d) => d.label || "(unlabelled)"),
          audio_inputs: devices.filter((d) => d.kind === "audioinput").length,
        });
      } catch {
        logEvent("media_devices_changed");
      }
    };
    // Mobile browsers don't always fire focus after blur (or report
    // hasFocus() reliably). A touch on the page proves it has focus, so it
    // clears a stale blur - otherwise the gate could hold the video paused
    // on a "window opened" message that's no longer true.
    const handlePointerDown = () => {
      setIsFocused((wasFocused) => {
        if (!wasFocused) logEvent("window_focus", { inferred_from: "pointerdown" });
        return true;
      });
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    portraitQuery.addEventListener("change", handleOrientation);
    document.addEventListener("fullscreenchange", handleFullscreen);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pointerdown", handlePointerDown, { capture: true });
    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    logEvent("integrity_monitoring_started", {
      visible: document.visibilityState === "visible",
      focused: document.hasFocus(),
      portrait: portraitQuery.matches,
    });

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      portraitQuery.removeEventListener("change", handleOrientation);
      document.removeEventListener("fullscreenchange", handleFullscreen);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pointerdown", handlePointerDown, { capture: true });
      navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
      wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
  }, [active, sessionId, acquireWakeLock, logEvent]);

  // Must be called from a user gesture (a button tap). Fullscreen + portrait
  // lock work on Android Chrome; iPhone Safari supports neither for a page,
  // so failure is expected there and only logged - the visibility/blur/
  // orientation gate still applies on every platform.
  const requestFullscreenAndLock = useCallback(async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      }
    } catch (err) {
      logEvent("fullscreen_failed", { error: err instanceof Error ? err.message : String(err) });
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      await orientation.lock?.("portrait");
      logEvent("orientation_locked");
    } catch (err) {
      logEvent("orientation_lock_failed", { error: err instanceof Error ? err.message : String(err) });
    }
    acquireWakeLock();
  }, [acquireWakeLock, logEvent]);

  return { isPageVisible, isFocused, isPortrait, logEvent, requestFullscreenAndLock };
}
