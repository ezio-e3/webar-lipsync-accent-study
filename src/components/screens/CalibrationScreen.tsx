"use client";

import { useEffect, useRef, useState } from "react";
import type { useGazeTracking } from "@/lib/useGazeTracking";
import { WebARView } from "@/components/WebARView";
import { GAZE_CALIBRATION_DEFAULTS } from "@/lib/gazeCalibrationEngine";
import { enqueue } from "@/lib/offlineQueue";
import { highResUnixMs } from "@/lib/highResClock";

export interface CalibrationScreenProps {
  sessionId: string;
  videoSrc: string;
  faceZoom: number;
  gazeTracking: ReturnType<typeof useGazeTracking>;
  onCalibrationComplete: () => void;
  // Called when calibration keeps failing (MAX_FAILED_ATTEMPTS). The study
  // continues without gaze (as on one-camera phones) instead of ending:
  // gaze is an exploratory measure and doesn't pause playback, so failing
  // it is no reason to lose the participant (final review 2026-10-12).
  onCalibrationAbandoned: () => void;
}

// Tips shown from this many failures on; the study moves on without gaze at
// MAX_FAILED_ATTEMPTS. Engineering values: each attempt takes ~21 s, so three
// tries (~1 min) is the most worth asking for an exploratory measure.
const TIPS_AFTER_FAILED_ATTEMPTS = 1;
const MAX_FAILED_ATTEMPTS = 3;

type Phase = "connecting" | "instructionCenter" | "instructionEscaped" | "result";

// Faithful port of GazeCalibrationController.RunCalibration - same
// settle/collect timings (Unity's exact defaults, from
// gazeCalibrationEngine.ts), same two-point sequence, same exact copy for
// both instructions and the pass/fail banner. The AR view underneath is
// already showing the paused avatar (WebARView's Play()-then-Pause() trick)
// - this component only ever adds the calibration overlay UI on top of it,
// matching Unity's architecture (GazeCalibrationController's own canvas
// layered above the already-running ArAvatarDisplay).
export function CalibrationScreen({
  sessionId,
  videoSrc,
  faceZoom,
  gazeTracking,
  onCalibrationComplete,
  onCalibrationAbandoned,
}: CalibrationScreenProps) {
  // Destructured once here, not accessed as gazeTracking.status/.errorDetail
  // inline in JSX - the hook's return object mixes plain reactive state
  // (status, errorDetail) with an actual DOM ref, and the lint rule
  // blanket-flags any property access on an object containing a ref as
  // unsafe, even for the non-ref fields. Destructuring plain local bindings
  // sidesteps that false positive.
  const { status, errorDetail } = gazeTracking;

  const [phase, setPhase] = useState<Phase>("connecting");
  const [resultPassed, setResultPassed] = useState(false);
  const [resultMessage, setResultMessage] = useState("");
  const [retryToken, setRetryToken] = useState(0);
  const [arError, setArError] = useState<string | null>(null);
  const [arViewKey, setArViewKey] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  // Last allowed attempt failed: no Retry, the study carries on without gaze.
  const isFinal = failedAttempts >= MAX_FAILED_ATTEMPTS;
  // Exact port of Unity's own fix (ParticipantSetupController.cs: waits for
  // AvatarVideoPlayback.VideoReady before starting calibration, instead of
  // starting immediately). Gaze tracking being "running" only means the
  // front camera + MediaPipe model are ready - it says nothing about
  // whether WebARView has ALSO finished acquiring the rear camera and
  // placing the avatar (which itself waits for a device-orientation
  // sample). Without this separate gate, the instruction sequence's timer
  // could start well before the avatar is actually visible on screen.
  const [isAvatarPlaced, setIsAvatarPlaced] = useState(false);
  const hasStartedRef = useRef(false);
  const attemptIndexRef = useRef(0);

  useEffect(() => {
    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      gazeTracking.start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status !== "running" || !isAvatarPlaced) {
      return;
    }

    let cancelled = false;

    async function runSequence() {
      setPhase("instructionCenter");
      const centerSample = await gazeTracking.calibrate(
        GAZE_CALIBRATION_DEFAULTS.settleSeconds,
        GAZE_CALIBRATION_DEFAULTS.referenceCollectSeconds
      );
      if (cancelled) return;

      setPhase("instructionEscaped");
      const escapedSample = await gazeTracking.calibrate(
        GAZE_CALIBRATION_DEFAULTS.settleSeconds,
        GAZE_CALIBRATION_DEFAULTS.referenceCollectSeconds
      );
      if (cancelled) return;

      const result = gazeTracking.finishCalibration(centerSample, escapedSample);
      // Unity parity: LogSystemStatus("Calibration", Passed/Failed (...)).
      // Every attempt is logged, including failures, so retries are visible.
      enqueue("/api/calibration-attempts", {
        session_id: sessionId,
        attempt_index: attemptIndexRef.current++,
        succeeded: result.succeeded,
        center_x: centerSample?.x ?? null,
        center_y: centerSample?.y ?? null,
        escaped_x: escapedSample?.x ?? null,
        escaped_y: escapedSample?.y ?? null,
        reference_separation: centerSample && escapedSample ? result.referenceSeparation : null,
        unix_time_ms: Math.round(highResUnixMs()),
        monotonic_ms: performance.now(),
      });
      setPhase("result");
      setResultPassed(result.succeeded);
      setResultMessage(
        result.succeeded
          ? "Calibration complete"
          : !centerSample || !escapedSample
            ? "Calibration failed - your face wasn't detected.\nMake sure your face is well lit and visible to the front camera, then tap Retry."
            : "Calibration failed - couldn't tell the lips and eyes apart.\nTap Retry, and try exaggerating the difference a bit more."
      );

      if (!result.succeeded) {
        const failures = failedAttempts + 1;
        setFailedAttempts(failures);
        if (failures >= MAX_FAILED_ATTEMPTS) {
          setResultMessage("That's okay - we'll skip this step and carry on.");
          await new Promise((r) => setTimeout(r, 2500));
          if (!cancelled) onCalibrationAbandoned();
          return;
        }
      }

      if (result.succeeded) {
        await new Promise((r) => setTimeout(r, 2000)); // resultDisplaySeconds
        if (!cancelled) {
          onCalibrationComplete();
        }
      }
    }

    runSequence();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, isAvatarPlaced, retryToken]);

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      {/* WebARView is NOT mounted until the front camera is fully acquired
          (status === "running") - confirmed live that mounting it
          immediately alongside gazeTracking.start() raced two independent,
          uncoordinated getUserMedia negotiations (front camera here, rear
          camera inside WebARView's own effect) against each other, and the
          rear-camera one silently never resolved, so the avatar never
          rendered at all. The only camera configuration actually verified
          working (Phase 4's gaze-spike test) acquired them strictly
          sequentially - front camera fully settled, then rear - so this
          enforces that same order instead of leaving it to chance. */}
      {status === "running" ? (
        <WebARView
          key={arViewKey}
          videoSrc={videoSrc}
          faceZoom={faceZoom}
          allowPlayback={false}
          onError={setArError}
          onAvatarPlaced={() => setIsAvatarPlaced(true)}
        />
      ) : (
        <div style={{ position: "fixed", inset: 0, background: "#000" }} />
      )}

      {/* NOTE: the hidden front-camera <video> element itself lives at the
          page level (ExperimentPage), not here - it must stay mounted
          across the transition into TrialRunning, or the persistent
          detection loop in useGazeTracking would silently freeze the
          moment this screen unmounts (frontVideoRef.current would become
          null), defeating gaze-gated playback for the rest of the session. */}

      {status === "starting" && (
        <Banner>
          <p>Starting face tracking...</p>
        </Banner>
      )}

      {/* While the speaker isn't placed yet, WebARView itself shows "Hold your
          phone upright in front of you..." - no second message here. */}

      {status === "failed" && (
        <Banner>
          <p style={{ color: "#ff6b6b" }}>Could not start the front camera ({errorDetail}).</p>
          <p>Make sure camera access is allowed for this site, then try again.</p>
          <button type="button" onClick={() => gazeTracking.start()}>
            Try again
          </button>
        </Banner>
      )}

      {arError && (
        <Banner>
          <p style={{ color: "#ff6b6b" }}>The back camera couldn&apos;t start ({arError}).</p>
          <button
            type="button"
            onClick={() => {
              setArError(null);
              setIsAvatarPlaced(false);
              setArViewKey((k) => k + 1);
            }}
          >
            Try again
          </button>
        </Banner>
      )}

      {phase === "instructionCenter" && (
        <Instruction
          text={"Look directly at the speaker's MOUTH."}
          note="Exaggerate it a little - a clear, deliberate look, not just a glance nearby."
        />
      )}
      {phase === "instructionEscaped" && (
        <Instruction
          text={"Now look directly at the speaker's EYES."}
          note="Exaggerate it a little - a clear, deliberate look, not just a glance nearby."
        />
      )}

      {phase === "result" && (
        <Banner>
          <p style={{ color: resultPassed ? "#8cffa0" : isFinal ? "#ffffff" : "#ff8c8c", whiteSpace: "pre-line" }}>
            {resultMessage}
          </p>
          {!resultPassed && !isFinal && failedAttempts >= TIPS_AFTER_FAILED_ATTEMPTS && (
            <ul style={{ textAlign: "left", fontSize: 14, margin: "8px 0 12px 18px" }}>
              <li>Face a window or lamp so your face is evenly lit (no strong light behind you).</li>
              <li>Hold the phone at eye level, about a forearm&apos;s length away.</li>
              <li>Remove glasses if they reflect light.</li>
              <li>Move only your eyes between the mouth and the eyes, and hold each look.</li>
            </ul>
          )}
          {!resultPassed && !isFinal && (
            <button type="button" onClick={() => setRetryToken((t) => t + 1)}>
              Retry
            </button>
          )}
        </Banner>
      )}
    </div>
  );
}

function Instruction({ text, note }: { text: string; note: string }) {
  return (
    <div
      style={{
        position: "absolute",
        top: "38%",
        left: "10%",
        right: "10%",
        textAlign: "center",
        color: "#fff2a6",
      }}
    >
      <p style={{ fontSize: 24, fontWeight: "bold" }}>{text}</p>
      <p style={{ fontSize: 15, color: "#d9cc80" }}>{note}</p>
    </div>
  );
}

function Banner({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        background: "rgba(13,13,20,0.95)",
        padding: 24,
        borderRadius: 8,
        maxWidth: 340,
        textAlign: "center",
      }}
    >
      {children}
    </div>
  );
}
