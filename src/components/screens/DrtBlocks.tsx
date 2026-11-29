"use client";

import { useState } from "react";
import { WebARView } from "@/components/WebARView";
import { DRT_BLOCKS } from "@/config/questionnaireConfig";
import { TrialIntegrityTracker } from "@/lib/trialIntegrity";

// Shared playback-gate inputs from the experiment page (gaze + session
// integrity), so the practice and baseline blocks run under exactly the
// same gate as the real trials.
export interface GateInputs {
  isLookingAtFace: boolean;
  isCalibrated: boolean;
  isFaceDetected: boolean;
  isPageVisible: boolean;
  isFocused: boolean;
  isPortrait: boolean;
  onRecenter: () => void;
  onActivity: () => void;
  faceZoom: number;
  onError: (message: string) => void;
}

type ProbeStats = ReturnType<TrialIntegrityTracker["getProbeStats"]>;

// ISO 17488 procedure, step 1: practise the DRT until comfortable. Plays
// the practice clip (not one of the 8 stimuli) with the DRT active; nothing
// is logged as data - only a summary session event - and the participant
// gets feedback, with the option to repeat (suggested when the hit rate is
// below 50%).
export function DrtPracticeScreen({
  videoSrc,
  gate,
  logEvent,
  onComplete,
}: {
  videoSrc: string;
  gate: GateInputs;
  logEvent: (eventType: string, detail?: Record<string, unknown>) => void;
  onComplete: () => void;
}) {
  const [attempt, setAttempt] = useState(1);
  const [tracker, setTracker] = useState(() => new TrialIntegrityTracker("practice-1"));
  const [result, setResult] = useState<ProbeStats | null>(null);
  const [started, setStarted] = useState(false);
  const [isPlaced, setIsPlaced] = useState(false);

  if (result) {
    const lowHitRate = (result.hitRate ?? 0) < DRT_BLOCKS.practiceRepeatBelowHitRate;
    // Frequent stray taps (more than 2, and more than half the hits): a nudge,
    // not a retry requirement.
    const manyFalseAlarms = result.falseAlarms > Math.max(2, result.hits / 2);
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white" }}>
        <h2>Practice complete</h2>
        <p>
          You caught <strong>{result.hits}</strong> of <strong>{result.resolved}</strong> red dots
          {result.falseAlarms > 0 && (
            <>
              {" "}
              and tapped {result.falseAlarms} {result.falseAlarms === 1 ? "time" : "times"} when there was no dot
            </>
          )}
          .
        </p>
        <p>
          {lowHitRate
            ? "Try another practice round: tap anywhere on the screen as soon as you see the red dot, while still watching the speaker."
            : manyFalseAlarms
              ? "Good. Try to tap only when the red dot is showing, not in between."
              : "Well done. Remember: tap anywhere as soon as the red dot appears, and only when it appears."}
        </p>
        <button
          type="button"
          onClick={() => {
            setIsPlaced(false);
            setAttempt(attempt + 1);
            setTracker(new TrialIntegrityTracker(`practice-${attempt + 1}`));
            setResult(null);
          }}
        >
          Practise again
        </button>{" "}
        <button type="button" onClick={onComplete} disabled={lowHitRate && attempt < 3}>
          Continue
        </button>
        {lowHitRate && attempt < 3 && (
          <p style={{ fontSize: 13, color: "#aaa" }}>Please practise once more before continuing.</p>
        )}
      </div>
    );
  }

  if (!started) {
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white" }}>
        <h2>Practice round (about 20 seconds)</h2>
        <p>
          Hold your phone upright in front of you. The speaker will appear on your screen and start talking. Watch
          them, and <strong>tap anywhere on the screen as soon as the red dot appears</strong>.
        </p>
        <button type="button" onClick={() => setStarted(true)} style={{ width: "100%" }}>
          Start practice
        </button>
      </div>
    );
  }

  return (
    <>
      <WebARView
        key={`practice-${attempt}`}
        onAvatarPlaced={() => setIsPlaced(true)}
        videoSrc={videoSrc}
        allowPlayback
        probeScope={{ block: "practice" }}
        tracker={tracker}
        {...gate}
        onStimulusEnded={() => {
          const stats = tracker.getProbeStats();
          logEvent("drt_practice_result", { attempt, ...stats });
          setResult(stats);
        }}
      />
      {/* Only once the speaker is actually on screen. */}
      {isPlaced && <Banner text="Practice: watch the speaker and tap anywhere when the red dot appears." />}
    </>
  );
}

// ISO 17488 procedure, step 2: DRT-only baseline. Avatar shown paused on its
// first frame (same visual scene as the trials, no speech), DRT active for
// DRT_BLOCKS.baselineActiveMs of gate-open time. Presented to the
// participant as the last step of the practice, followed by an explicit
// "the study starts now" screen - in testing, labelling the practice's exit
// button "Continue to the study" and then showing this block read as
// misleading.
//
// Why the practice itself can't serve as the baseline: ISO 17488's baseline
// is DRT performance WITHOUT the task under evaluation. During practice the
// video is playing (that IS the load being measured), and it is also the
// participant's first exposure to the dot, so its RTs mix load with
// learning. Probes are logged with
// block = "baseline" against the session; this gives a per-participant,
// per-device reference RT for the loaded (video) conditions.
export function DrtBaselineScreen({
  sessionId,
  videoSrc,
  gate,
  logEvent,
  onComplete,
}: {
  sessionId: string;
  videoSrc: string;
  gate: GateInputs;
  logEvent: (eventType: string, detail?: Record<string, unknown>) => void;
  onComplete: () => void;
}) {
  const [tracker] = useState(() => new TrialIntegrityTracker("baseline"));
  const [phase, setPhase] = useState<"intro" | "running" | "done">("intro");
  const [isPlaced, setIsPlaced] = useState(false);

  if (phase === "intro") {
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white" }}>
        <h2>Last practice step (30 seconds)</h2>
        <p>
          This time the speaker stays still and silent. Hold the phone upright so they appear, keep it pointed at them,
          look at their face, and{" "}
          <strong>tap anywhere as soon as the red dot appears</strong>.
        </p>
        <button type="button" onClick={() => setPhase("running")}>
          Start
        </button>
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white" }}>
        <h2>Practice finished</h2>
        <p>
          <strong>The study starts now.</strong> There are 8 videos. After each one you&apos;ll answer a few
          questions. Keep watching the speaker and tap anywhere whenever the red dot appears.
        </p>
        <button type="button" onClick={onComplete}>
          Start the study
        </button>
      </div>
    );
  }

  return (
    <>
      <WebARView
        videoSrc={videoSrc}
        allowPlayback={false}
        probeScope={{ block: "baseline", sessionId }}
        onAvatarPlaced={() => setIsPlaced(true)}
        tracker={tracker}
        drtOnly={{
          activeMs: DRT_BLOCKS.baselineActiveMs,
          onComplete: () => {
            logEvent("drt_baseline_complete", { ...tracker.getProbeStats(), activeMs: DRT_BLOCKS.baselineActiveMs });
            setPhase("done");
          },
        }}
        {...gate}
      />
      {isPlaced && <Banner text="Look at the speaker and tap anywhere when the red dot appears." />}
    </>
  );
}

function Banner({ text }: { text: string }) {
  return (
    <div
      style={{
        position: "fixed",
        left: 16,
        right: 16,
        // Sits above the "Bring the speaker back" button (bottom 24 px).
        bottom: "calc(92px + env(safe-area-inset-bottom))",
        background: "rgba(13,13,20,0.8)",
        color: "#fff",
        padding: 10,
        borderRadius: 8,
        textAlign: "center",
        fontSize: 14,
        zIndex: 4,
        pointerEvents: "none",
      }}
    >
      {text}
    </div>
  );
}
