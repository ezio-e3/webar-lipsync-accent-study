"use client";

import { useCallback, useEffect, useRef } from "react";
import { enqueue } from "@/lib/offlineQueue";
import type { TrialIntegrityTracker } from "@/lib/trialIntegrity";
import type { DualTaskResponseType } from "@/lib/types";

// Detection Response Task (DRT) conforming to ISO 17488:2016, the
// standardised secondary-task method for measuring the attentional effects
// of cognitive load (dual-task cognitive-load measurement in multimedia
// learning per Brünken, Plass & Leutner, 2003). See
// docs/LITERATURE_REGISTER.md and docs/PRE_PHASE5_REVIEW.md §3.2.
//
//   ISO 17488                               here
//   onset-to-onset 3-5 s, uniform random    minIntervalMs/maxIntervalMs
//   stimulus on 1 s or until response       stimulusDurationMs
//   valid response 100-2500 ms after onset  minValidRtMs/responseWindowMs
//   <100 ms = not a genuine detection       logged as "Premature" (scored as a miss)
//   response WITHOUT stimulus               logged as "FalseAlarm"
//   response via a separate button, NOT     tap ANYWHERE on screen (a whole-
//     by touching the light                   screen response area, so RT
//                                             measures detection, not visual
//                                             search + aiming at the dot)
//   visual: single red light, fixed,        fixed red dot, top-left, outside
//     peripheral                              the avatar's face
//
// Not taken from the standard (engineering choices, report as such): the
// dot's CSS size, the dark outline (keeps contrast constant over a varying
// camera background), and the exact screen position. VERIFY the size/visual
// angle against the full ISO text before final data collection.
export interface DualTaskProbeConfig {
  minIntervalMs: number;
  maxIntervalMs: number;
  stimulusDurationMs: number;
  minValidRtMs: number;
  responseWindowMs: number;
  dotSizePx: number;
  leftPercent: number;
  topPercent: number;
}

export const DRT_CONFIG: DualTaskProbeConfig = {
  minIntervalMs: 3000,
  maxIntervalMs: 5000,
  stimulusDurationMs: 1000,
  minValidRtMs: 100,
  responseWindowMs: 2500,
  dotSizePx: 28,
  // Peripheral and fixed. In portrait the avatar plane fills ~85% of the
  // screen height centred on the face, so the top-left corner stays clear
  // of the face/lips. Re-check against the final stimulus videos.
  leftPercent: 8,
  topPercent: 10,
};

// Where probe outcomes are logged. "practice" is never logged (ISO 17488:
// practice until comfortable, not analysed) - its outcomes only feed the
// tracker for on-screen feedback. "baseline" is the DRT-only baseline block,
// which has no trial and is logged against the session.
export type ProbeScope =
  | { block: "trial"; trialId: string }
  | { block: "baseline"; sessionId: string }
  | { block: "practice" };

export interface DualTaskProbeProps {
  scope: ProbeScope;
  // Probes only run while the stimulus is actually playing. When playback
  // pauses (participant looked away, etc.) the schedule stops and any
  // unresolved probe is dropped, not scored - a probe the participant had
  // no chance to see under task conditions isn't a valid observation.
  active: boolean;
  tracker: TrialIntegrityTracker | null;
  config?: Partial<DualTaskProbeConfig>;
}

interface PendingProbe {
  probeIndex: number;
  onsetUnixMs: number;
}

export function DualTaskProbe({ scope, active, tracker, config }: DualTaskProbeProps) {
  const cfg = { ...DRT_CONFIG, ...config };
  const dotRef = useRef<HTMLDivElement>(null);
  const probeIndexRef = useRef(0);
  const pendingRef = useRef<PendingProbe | null>(null);
  const scheduleTimeoutRef = useRef<number | undefined>(undefined);
  const hideTimeoutRef = useRef<number | undefined>(undefined);
  const windowTimeoutRef = useRef<number | undefined>(undefined);
  const rafRef = useRef(0);
  const trackerRef = useRef(tracker);
  useEffect(() => {
    trackerRef.current = tracker;
  }, [tracker]);

  const log = useCallback(
    (entry: {
      probe_index?: number;
      probe_onset_unix_ms?: number;
      response_unix_ms?: number;
      response_type: DualTaskResponseType;
    }) => {
      if (scope.block === "practice") return;
      enqueue("/api/dual-task-logs", {
        ...(scope.block === "trial"
          ? { block: "trial", trial_id: scope.trialId }
          : { block: "baseline", session_id: scope.sessionId }),
        entries: [
          {
            idempotency_key: crypto.randomUUID(),
            stimulus_modality: "Visual",
            ...entry,
            probe_onset_unix_ms: entry.probe_onset_unix_ms !== undefined ? Math.round(entry.probe_onset_unix_ms) : undefined,
            response_unix_ms: entry.response_unix_ms !== undefined ? Math.round(entry.response_unix_ms) : undefined,
          },
        ],
      });
    },
    // scope is a fresh object each render; its identifying fields are the
    // real dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope.block, scope.block === "trial" ? scope.trialId : scope.block === "baseline" ? scope.sessionId : null]
  );

  const hideDot = () => {
    if (dotRef.current) dotRef.current.style.visibility = "hidden";
  };

  const clearTimers = () => {
    window.clearTimeout(scheduleTimeoutRef.current);
    window.clearTimeout(hideTimeoutRef.current);
    window.clearTimeout(windowTimeoutRef.current);
    cancelAnimationFrame(rafRef.current);
  };

  useEffect(() => {
    if (!active) {
      clearTimers();
      hideDot();
      pendingRef.current = null;
      return;
    }

    const scheduleNext = () => {
      const delay = cfg.minIntervalMs + Math.random() * (cfg.maxIntervalMs - cfg.minIntervalMs);
      scheduleTimeoutRef.current = window.setTimeout(present, delay);
    };

    // The dot is shown by a direct style change inside a requestAnimationFrame
    // callback, and onset is stamped in that same callback - i.e. on the frame
    // the dot is actually committed for display, not when React state is set
    // (frame-aligned onset per Bridges et al., 2020; removes 1-2 frames of
    // variable delay that would otherwise inflate RT).
    const present = () => {
      rafRef.current = requestAnimationFrame(() => {
        const probeIndex = probeIndexRef.current++;
        if (dotRef.current) dotRef.current.style.visibility = "visible";
        const onsetUnixMs = performance.timeOrigin + performance.now();
        pendingRef.current = { probeIndex, onsetUnixMs };

        hideTimeoutRef.current = window.setTimeout(hideDot, cfg.stimulusDurationMs);
        windowTimeoutRef.current = window.setTimeout(() => {
          if (pendingRef.current?.probeIndex === probeIndex) {
            pendingRef.current = null;
            trackerRef.current?.recordProbeMiss();
            log({ probe_index: probeIndex, probe_onset_unix_ms: onsetUnixMs, response_type: "Miss" });
          }
        }, cfg.responseWindowMs);

        // Onset-to-onset interval (the response window, 2.5 s, is always
        // shorter than the minimum interval, 3 s, so windows never overlap).
        scheduleNext();
      });
    };

    scheduleNext();
    return () => {
      clearTimers();
      hideDot();
      pendingRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, log]);

  // event.timeStamp is the high-resolution time the browser received the
  // touch (same clock as performance.now()), which is more accurate than
  // reading the clock when this handler eventually runs.
  const handleResponse = (event: React.PointerEvent) => {
    const responseUnixMs = performance.timeOrigin + event.timeStamp;
    const pending = pendingRef.current;
    if (!pending) {
      trackerRef.current?.recordProbeFalseAlarm();
      log({ response_unix_ms: responseUnixMs, response_type: "FalseAlarm" });
      return;
    }
    pendingRef.current = null;
    window.clearTimeout(windowTimeoutRef.current);
    window.clearTimeout(hideTimeoutRef.current);
    hideDot();

    const rt = responseUnixMs - pending.onsetUnixMs;
    const type: DualTaskResponseType = rt < cfg.minValidRtMs ? "Premature" : "Hit";
    if (type === "Hit") trackerRef.current?.recordProbeHit(rt);
    else trackerRef.current?.recordProbePremature();
    log({
      probe_index: pending.probeIndex,
      probe_onset_unix_ms: pending.onsetUnixMs,
      response_unix_ms: responseUnixMs,
      response_type: type,
    });
  };

  if (!active) return null;

  return (
    // Whole-screen response area (the DRT "button"). Sits above the AR
    // canvas but below the pause overlay and the Complete button, which
    // only appear when playback isn't running anyway.
    <div
      onPointerDown={handleResponse}
      aria-label="Tap anywhere when the red dot appears"
      style={{ position: "absolute", inset: 0, zIndex: 5, touchAction: "manipulation" }}
    >
      <div
        ref={dotRef}
        style={{
          position: "absolute",
          left: `${cfg.leftPercent}%`,
          top: `calc(${cfg.topPercent}% + env(safe-area-inset-top))`,
          width: cfg.dotSizePx,
          height: cfg.dotSizePx,
          borderRadius: "50%",
          background: "#e00000",
          border: "2px solid rgba(0,0,0,0.6)",
          visibility: "hidden",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
