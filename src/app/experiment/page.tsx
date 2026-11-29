"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AssetPreloader } from "@/components/AssetPreloader";
import { CompatibilityGate } from "@/components/CompatibilityGate";
import { WebARView } from "@/components/WebARView";
import { TrialCompleteButton } from "@/components/TrialCompleteButton";
import { CalibrationScreen } from "@/components/screens/CalibrationScreen";
import { CognitiveLoadSurveyScreen } from "@/components/screens/CognitiveLoadSurveyScreen";
import { ComprehensionQuizScreen } from "@/components/screens/ComprehensionQuizScreen";
import { ConsentScreen } from "@/components/screens/ConsentScreen";
import { DebriefScreen } from "@/components/screens/DebriefScreen";
import { DrtBaselineScreen, DrtPracticeScreen, type GateInputs } from "@/components/screens/DrtBlocks";
import { PostExperimentScreen } from "@/components/screens/PostExperimentScreen";
import { TrialSelfReportScreen } from "@/components/screens/TrialSelfReportScreen";
import { PreSessionChecklistScreen } from "@/components/screens/PreSessionChecklistScreen";
import {
  ParticipantSetupScreen,
  type ParticipantSetupResult,
} from "@/components/screens/ParticipantSetupScreen";
import { DebugVisibilityProvider, ResearcherToggleButton } from "@/lib/debugVisibilityContext";
import { ExperimentStateMachine, type ExperimentState } from "@/lib/experimentStateMachine";
import { useGazeTracking } from "@/lib/useGazeTracking";
import { useSessionIntegrity } from "@/lib/useSessionIntegrity";
import { useStrictFlow } from "@/lib/useStrictFlow";
import { useCachedVideoUrl } from "@/lib/useCachedVideoUrl";
import { useInactivityTimeout } from "@/lib/useInactivityTimeout";
import { SESSION_PACING } from "@/config/questionnaireConfig";
import { GAZE_PAUSES_PLAYBACK, resolveFaceZoom } from "@/config/presentationConfig";
import type { TrackingMode } from "@/lib/compatibilityCheck";
import { highResUnixMs } from "@/lib/highResClock";
import { startBackgroundSync } from "@/lib/backgroundSync";
import { postWithRetry, timeoutSignal } from "@/lib/resilientFetch";
import { TrialIntegrityTracker } from "@/lib/trialIntegrity";
import { enqueue } from "@/lib/offlineQueue";
import { stimulusConfig } from "@/lib/stimulusConfig";
import type { StimulusSlot } from "@/lib/types";

// Strict linear order (Phase 5; docs/PHASE5_EVALUATION.md §5). Each stage
// only advances via its own completion handler; there is no backward edge.
//   consent -> compatibility -> setup -> checklist -> preload -> calibration
//   -> drtPractice -> drtBaseline
//   -> 8 x [(trialReady) -> trialRunning -> cognitiveLoadSurvey -> comprehensionQuiz -> selfReport]
// trialReady is a self-paced "Video N of 8" screen before every trial except
// the first (the baseline's "study starts now" screen plays that role); at
// the halfway point it is the single, guided rest break (SESSION_PACING).
//   -> postExperiment -> debrief
// NASA-TLX comes BEFORE the quiz (researcher's decision, 2026-10-06): the
// workload rating is closest to the video and can't absorb quiz difficulty.
type Stage =
  | "consent"
  | "compatibility"
  | "setup"
  | "checklist"
  | "preload"
  | "calibration"
  | "drtPractice"
  | "drtBaseline"
  | "trialReady"
  | "trialRunning"
  | "cognitiveLoadSurvey"
  | "comprehensionQuiz"
  | "selfReport"
  | "postExperiment"
  | "debrief"
  | "endedEarly";

const PRE_SESSION_STAGES: Stage[] = ["consent", "compatibility", "setup"];

// The real experiment entry point - orchestrates every screen through the
// exact state machine ExperimentController.cs defines (see
// src/lib/experimentStateMachine.ts), replacing the ad-hoc test harnesses
// (ar-demo, gaze-spike, etc.) with the actual participant-facing flow.
export default function ExperimentPage() {
  const [stage, setStage] = useState<Stage>("consent");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [participantCode, setParticipantCode] = useState<string | null>(null);
  // "full" = gaze + aim tracking (front and back cameras together);
  // "pointing" = aim tracking only, for phones that can't run both cameras
  // at once (all iPhones, some Android). Same AR stimulus either way; see
  // TECHNICAL_DECISIONS §22.
  const [trackingMode, setTrackingMode] = useState<TrackingMode>("full");
  const isPointingMode = trackingMode === "pointing";
  // Face close-up factor for this session (presentationConfig.ts).
  const [faceZoom] = useState(resolveFaceZoom);
    const [videoRetryKey, setVideoRetryKey] = useState(0);
  // Set when a request the flow must wait on (trial creation) has failed
  // after retries: shows a "connection problem" screen with a Retry button
  // instead of leaving the participant stuck.
  const [connectionRetry, setConnectionRetry] = useState<(() => void) | null>(null);
  const [isRetryingConnection, setIsRetryingConnection] = useState(false);
  // One idempotency key per trial index for the whole session, so retrying
  // a trial creation never collides with the (session_id, trial_index)
  // unique constraint.
  const trialKeysRef = useRef<Record<number, string>>({});
  // Guards handlers against double taps (e.g. "Continue" tapped twice
  // starting two trial creations).
  const busyRef = useRef(false);

  // Sends the offline queue to the server for the whole time the page is
  // open (pre-review this was never started on /experiment, so queued data
  // only ever left the phone when a test page happened to be open).
  useEffect(() => startBackgroundSync(), []);
  const [conditionOrder, setConditionOrder] = useState<StimulusSlot[] | null>(null);
  const [assetsReady, setAssetsReady] = useState(false);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialId, setTrialId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Per-trial integrity accumulator (trial_summaries) and whether the
  // current trial's clip has played to the end - the Complete button only
  // appears after that (review §2.1).
  const [tracker, setTracker] = useState<TrialIntegrityTracker | null>(null);
  const [stimulusEnded, setStimulusEnded] = useState(false);
  // Read by useSessionIntegrity at event time (refs, so its listeners don't
  // re-subscribe on every trial change).
  const trialContextRef = useRef<{ trialId: string | null; tracker: TrialIntegrityTracker | null }>({
    trialId: null,
    tracker: null,
  });
  const getTrialContext = useCallback(() => trialContextRef.current, []);

  // Lazy useState initializer, not a ref - creates the instance exactly
  // once and keeps the same reference across renders without ever touching
  // `.current` during render (which the newer react-hooks/refs lint rule
  // now flags even for the standard "lazy ref init" idiom).
  const [stateMachine] = useState(() => new ExperimentStateMachine());

  const gazeTracking = useGazeTracking();
  // Destructured once here, not accessed as gazeTracking.isLookingAtFace
  // inline in JSX - the hook's return object mixes plain reactive state with
  // an actual DOM ref (frontVideoRef), and the lint rule blanket-flags any
  // property access on an object containing a ref as unsafe, even for the
  // non-ref fields (see the same fix in CalibrationScreen.tsx).
  const { isLookingAtFace, isCalibrated, isFaceDetected, setEventLogger, setDetectionEnabled } = gazeTracking;
  // Face detection only during the screens that use gaze (see
  // useGazeTracking's setDetectionEnabled).
  useEffect(() => {
    setDetectionEnabled(
      stage === "calibration" || stage === "drtPractice" || stage === "drtBaseline" || stage === "trialRunning"
    );
  }, [stage, setDetectionEnabled]);

  const isIntegrityActive = !PRE_SESSION_STAGES.includes(stage) && stage !== "debrief" && stage !== "endedEarly";
  const { isPageVisible, isFocused, isPortrait, logEvent, requestFullscreenAndLock } = useSessionIntegrity(
    sessionId,
    isIntegrityActive,
    getTrialContext
  );
  const { interruptedSessionId } = useStrictFlow(sessionId, stage === "debrief" || stage === "endedEarly", logEvent);

  // Same gate inputs for the practice/baseline blocks as for the trials.
  // Camera lost/restarted events from the gaze tracker go to session_events.
  useEffect(() => setEventLogger(logEvent), [setEventLogger, logEvent]);

  // Session inactivity limit (SESSION_PACING): from the checklist until the
  // end-of-study questionnaire is submitted. Not during the video download:
  // on a slow connection it can legitimately take longer than the limit with
  // no touches at all.
  const isInactivityLimitActive =
    sessionId !== null &&
    !PRE_SESSION_STAGES.includes(stage) &&
    stage !== "preload" &&
    stage !== "debrief" &&
    stage !== "endedEarly";
  const { isWarning: isInactivityWarning, markActive } = useInactivityTimeout(
    isInactivityLimitActive,
    SESSION_PACING.inactivityWarningMs,
    SESSION_PACING.inactivityTimeoutMs,
    () => {
      logEvent("session_timed_out", { stage, trial_index: trialIndex });
      // Keep the interrupted trial's summary (it is flagged by the exclusion
      // criteria as not completed) rather than losing it.
      if (stage === "trialRunning" && tracker) {
        enqueue("/api/trial-summaries", trialSummaryPayload(tracker));
      }
      gazeTracking.stop();
      setStage("endedEarly");
    }
  );

  // Gaze inputs are fixed open in pointing mode (no gaze signal) and, while
  // GAZE_PAUSES_PLAYBACK is false, in full mode too: gaze is recorded but
  // playback is gated by aim, visibility, focus and orientation for everyone.
  const gazeGate = isPointingMode || !GAZE_PAUSES_PLAYBACK
    ? { isLookingAtFace: true, isCalibrated: true, isFaceDetected: true }
    : { isLookingAtFace, isCalibrated, isFaceDetected };

  const gateInputs: GateInputs = {
    ...gazeGate,
    isPageVisible,
    isFocused,
    isPortrait,
    onRecenter: () => logEvent("recenter"),
    onActivity: markActive,
    faceZoom,
    onError: setError,
  };

  // Trial summary + tracking mode. Gaze dwell doesn't exist in pointing mode,
  // so it's stored as null rather than as misleading zeros.
  function trialSummaryPayload(t: TrialIntegrityTracker) {
    const summary = { ...t.finalize(gazeTracking.getDwellSummary()), tracking_mode: trackingMode };
    return isPointingMode
      ? { ...summary, dwell_lips_s: null, dwell_eyes_s: null, dwell_other_face_s: null, dwell_away_s: null }
      : summary;
  }

  // Logs every transition (mirrors LoggingService.HandleExperimentStateChanged
  // - the FIRST thing Unity's BootstrapManager wires up) and best-effort
  // keeps the server's sessions.current_state in sync. The state machine's
  // OWN in-memory state is this page's source of truth for which screen to
  // render; the server copy is for audit/observability, so its PATCH is
  // fire-and-forget, not blocking UI progression.
  const logTransition = useCallback(
    (currentSessionId: string, previousState: ExperimentState, currentState: ExperimentState, currentTrialIndex: number) => {
      enqueue("/api/experiment-state-log", {
        session_id: currentSessionId,
        previous_state: previousState,
        current_state: currentState,
        trial_index: currentTrialIndex >= 0 ? currentTrialIndex : undefined,
        unix_time_ms: Math.round(performance.timeOrigin + performance.now()),
        monotonic_ms: performance.now(),
      });
      fetch(`/api/sessions/${currentSessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_state: currentState }),
      }).catch(() => {});
    },
    []
  );

  async function createTrial(sessId: string, index: number): Promise<string | null> {
    trialKeysRef.current[index] ??= crypto.randomUUID();
    setIsRetryingConnection(false);
    const res = await postWithRetry<{ trial?: { id: string }; error?: string }>(
      "/api/trials",
      { idempotency_key: trialKeysRef.current[index], session_id: sessId, trial_index: index },
      () => setIsRetryingConnection(true)
    );
    setIsRetryingConnection(false);
    if (res.ok && res.json?.trial) return res.json.trial.id;
    logEvent("trial_creation_failed", { trial_index: index, status: res.status, error: res.json?.error ?? null });
    return null;
  }

  // Starts trial `index`: creates its row (retrying through brief outages),
  // then mounts it. On persistent failure the participant gets a retry
  // screen rather than a dead end.
  async function startTrialAt(index: number) {
    if (!sessionId || !conditionOrder || busyRef.current) return;
    busyRef.current = true;
    try {
      const newTrialId = await createTrial(sessionId, index);
      if (!newTrialId) {
        setConnectionRetry(() => () => {
          setConnectionRetry(null);
          startTrialAt(index);
        });
        return;
      }
      const slot = conditionOrder[index];
      const condition = `${slot.accent_condition}_${slot.lip_sync_condition}`;
      const previousState = stateMachine.currentState;
      if (stateMachine.startTrial(condition)) {
        logTransition(sessionId, previousState, "TrialRunning", index);
      }
      beginTrial(index, newTrialId);
    } finally {
      busyRef.current = false;
    }
  }

  async function handleSetupSubmitted(result: ParticipantSetupResult) {
    // participantId itself isn't kept as separate page state - the state
    // machine already tracks it internally (registerParticipant below), and
    // every subsequent API call only ever needs sessionId/trialId.
    setSessionId(result.sessionId);
    setParticipantCode(result.participantCode);
    setConditionOrder(result.conditionOrder);
    // Same role as TrialSequencer.cs calling ConfigureTotalTrials(trialConditions.Length).
    // Without it totalTrials stays at its default of 1, so isLastTrial is
    // already true after trial 0 and every later startTrial() is refused -
    // the UI kept advancing but trials 2-8 were never logged as transitions.
    stateMachine.configureTotalTrials(result.conditionOrder.length);

    if (stateMachine.registerParticipant(result.participantId)) {
      logTransition(result.sessionId, "NotStarted", "ParticipantRegistration", -1);
    }
    setStage("checklist");
  }

  // The download runs in the background from the end of the device check
  // (timing review 2026-10-08: it used to start only after the checklist,
  // making participants wait for ~175 MB they could have been downloading
  // during the 4-6 min of questionnaires).
  function enterCalibration() {
    if (sessionId && stateMachine.beginCalibration()) {
      logTransition(sessionId, "ParticipantRegistration", "Calibration", -1);
    }
    // Gaze samples are logged from calibration onward (trial_id null until
    // a trial starts), matching Unity logging gaze from the moment the
    // tracker exists.
    if (isPointingMode) {
      // No front camera, so no gaze calibration: straight to the DRT practice.
      stateMachine.setCalibrationValid(true);
      logEvent("calibration_skipped_pointing_mode");
      setStage("drtPractice");
      return;
    }
    gazeTracking.setLogContext(sessionId, null);
    setStage("calibration");
  }

  // Whichever happens last - the download finishing, or the participant
  // reaching the download step - moves on to calibration.
  function handleAssetsReady() {
    setAssetsReady(true);
    if (stage === "preload") enterCalibration();
  }

  function handleChecklistComplete() {
    if (assetsReady) enterCalibration();
    else setStage("preload");
  }



  // Shared by the first trial and every later one. Unity's dwell summary
  // was only reset on calibration, so trial N's dwell also contained the
  // questionnaire time after trial N-1; resetting here scopes it to the
  // trial itself.
  function beginTrial(index: number, newTrialId: string) {
    const newTracker = new TrialIntegrityTracker(newTrialId);
    trialContextRef.current = { trialId: newTrialId, tracker: newTracker };
    gazeTracking.resetDwell();
    gazeTracking.setLogContext(sessionId, newTrialId);
    setTracker(newTracker);
    setStimulusEnded(false);
    setError(null);
    setTrialIndex(index);
    setTrialId(newTrialId);
    setStage("trialRunning");
  }

  // Calibration passed -> DRT practice -> DRT baseline -> first trial. The
  // state machine stays in Calibration through practice and baseline (they
  // are pre-trial preparation, like Unity's calibration step); both are
  // recorded as session events.
  function handleCalibrationComplete() {
    stateMachine.setCalibrationValid(true);
    logEvent("drt_practice_started");
    setStage("drtPractice");
  }

  async function handleTrialComplete() {
    if (!sessionId || !trialId || busyRef.current) return;
    busyRef.current = true;
    // Unity parity (LogTrialGazeDwellSummary on TrialCompleted) plus the
    // exposure/interruption/probe/exclusion fields - see trialIntegrity.ts.
    if (tracker) {
      enqueue("/api/trial-summaries", trialSummaryPayload(tracker));
    }
    trialContextRef.current = { trialId: null, tracker: null };
    gazeTracking.setLogContext(sessionId, null);
    // Not awaited: completion time is a convenience copy (trial_summaries
    // and experiment_state_log already record the end), so a slow network
    // must not hold the participant on this screen.
    fetch(`/api/trials/${trialId}`, { method: "PATCH", signal: timeoutSignal(10_000) }).catch(() => {});
    if (stateMachine.completeTrial()) {
      logTransition(sessionId, "TrialRunning", "TrialCompleted", trialIndex);
    }
    busyRef.current = false;
    setStage("cognitiveLoadSurvey");
  }

  function handleSelfReportComplete() {
    if (!conditionOrder) return;
    const nextIndex = trialIndex + 1;
    if (nextIndex < conditionOrder.length) {
      setTrialIndex(nextIndex);
      setStage("trialReady");
    } else {
      // Trials done: stop the front camera and flush gaze samples before the
      // end-of-study questionnaire - nothing more needs tracking.
      gazeTracking.stop();
      setStage("postExperiment");
    }
  }

  function handlePostExperimentComplete() {
    if (sessionId && stateMachine.completeExperiment()) {
      logTransition(sessionId, "TrialCompleted", "ExperimentCompleted", trialIndex);
    }
    setStage("debrief");
  }

  // The one video the current stage shows, read from the cache on demand
  // (only one stimulus in memory at a time). Calibration and the DRT
  // baseline show the first trial's clip paused on its first frame.
  const activeVideoFile =
    !assetsReady || !conditionOrder
      ? null
      : stage === "calibration" || stage === "drtBaseline"
        ? conditionOrder[0].video_file
        : stage === "drtPractice"
          ? stimulusConfig.practice.video_file
          : stage === "trialRunning"
            ? conditionOrder[trialIndex].video_file
            : null;
  const { url: activeVideoUrl, error: activeVideoError } = useCachedVideoUrl(activeVideoFile, videoRetryKey);
  useEffect(() => {
    if (activeVideoError) logEvent("video_cache_read_failed", { file: activeVideoFile, error: activeVideoError });
  }, [activeVideoError, activeVideoFile, logEvent]);

  const videoFiles = [...stimulusConfig.slots.map((slot) => slot.video_file), stimulusConfig.practice.video_file];

  // Mounted once here, not inside CalibrationScreen - it must stay in the
  // DOM continuously from Calibration through every trial (React clears a
  // ref on unmount, which would silently freeze useGazeTracking's
  // persistent detection loop the moment the calibration screen goes away,
  // defeating gaze-gated playback for the rest of the session). Hidden,
  // never shown to the participant, matching Unity's own front-camera
  // preview being researcher/debug-only.
  const isGazeTrackingActive =
    !isPointingMode &&
    !PRE_SESSION_STAGES.includes(stage) &&
    stage !== "checklist" &&
    stage !== "preload" &&
    stage !== "postExperiment" &&
    stage !== "debrief" &&
    stage !== "endedEarly";

  // A reload mid-session lands back here with a fresh page: the session is
  // ended, not resumed (see useStrictFlow).
  if (interruptedSessionId && stage === "consent") {
    return <InterruptedScreen sessionId={interruptedSessionId} />;
  }

  return (
    <DebugVisibilityProvider>
      {isGazeTrackingActive && (
        <video
          // Forwarding a ref returned from a custom hook into a DOM ref=
          // attribute is a standard, safe pattern (not reading .current
          // during render) - the lint rule blanket-flags any touch of an
          // object containing a ref, including this legitimate one.
           
          ref={gazeTracking.frontVideoRef}
          playsInline
          muted
          style={{ position: "fixed", width: 1, height: 1, opacity: 0 }}
        />
      )}

      {stage === "consent" && <ConsentScreen onConsent={() => setStage("compatibility")} />}

      {stage === "compatibility" && (
        <CompatibilityGate
          onAllPassed={(mode) => {
            // Researcher override for testing pointing mode on a two-camera
            // phone: /experiment?researcher=1&mode=pointing
            const params = new URLSearchParams(window.location.search);
            const forced = params.get("researcher") === "1" && params.get("mode") === "pointing";
            setTrackingMode(forced ? "pointing" : mode);
            setStage("setup");
          }}
        />
      )}

      {stage === "setup" && <ParticipantSetupScreen trackingMode={trackingMode} faceZoom={faceZoom} onSubmitted={handleSetupSubmitted} />}

      {stage === "checklist" && sessionId && (
        <PreSessionChecklistScreen
          trackingMode={trackingMode}
          sessionId={sessionId}
          logEvent={logEvent}
          requestFullscreenAndLock={requestFullscreenAndLock}
          onComplete={handleChecklistComplete}
        />
      )}

      {(stage === "setup" || stage === "checklist" || stage === "preload") && !assetsReady && (
        <AssetPreloader videoFiles={videoFiles} visible={stage === "preload"} onAllReady={handleAssetsReady} />
      )}

      {stage === "calibration" && sessionId && activeVideoUrl && (
        <CalibrationScreen
          sessionId={sessionId}
          videoSrc={activeVideoUrl}
          // Passing a hook's return object (which happens to contain a ref
          // alongside plain state) down via props is standard prop-drilling,
          // not an unsafe read of .current during render.
           
          gazeTracking={gazeTracking}
          faceZoom={faceZoom}
          onCalibrationComplete={handleCalibrationComplete}
          onCalibrationAbandoned={() => {
            // Continue exactly as a one-camera phone would (pointing mode):
            // same playback rules, trials recorded with tracking_mode
            // "pointing", calibration attempts kept for the record.
            logEvent("calibration_failed_continuing_without_gaze");
            gazeTracking.stop();
            setTrackingMode("pointing");
            stateMachine.setCalibrationValid(true);
            setStage("drtPractice");
          }}
        />
      )}

      {stage === "drtPractice" && activeVideoUrl && (
        <DrtPracticeScreen
          videoSrc={activeVideoUrl}
          gate={gateInputs}
          logEvent={logEvent}
          onComplete={() => {
            logEvent("drt_baseline_started");
            setStage("drtBaseline");
          }}
        />
      )}

      {stage === "drtBaseline" && sessionId && activeVideoUrl && (
        <DrtBaselineScreen
          sessionId={sessionId}
          videoSrc={activeVideoUrl}
          gate={gateInputs}
          logEvent={logEvent}
          onComplete={() => startTrialAt(0)}
        />
      )}

      {stage === "trialReady" && conditionOrder && (
        <TrialReadyScreen
          index={trialIndex}
          total={conditionOrder.length}
          onStart={(breakDurationMs) => {
            if (breakDurationMs !== null) logEvent("break_completed", { duration_ms: Math.round(breakDurationMs) });
            startTrialAt(trialIndex);
          }}
        />
      )}

      {stage === "trialRunning" && activeVideoUrl && trialId && (
        <>
          <WebARView
            videoSrc={activeVideoUrl}
            trialId={trialId}
            allowPlayback
            isLookingAtFace={gazeGate.isLookingAtFace}
            isCalibrated={gazeGate.isCalibrated}
            isFaceDetected={gazeGate.isFaceDetected}
            isPageVisible={isPageVisible}
            isFocused={isFocused}
            isPortrait={isPortrait}
            tracker={tracker}
            onStimulusEnded={() => setStimulusEnded(true)}
            onRecenter={() => logEvent("recenter")}
            onActivity={markActive}
            faceZoom={faceZoom}
            onError={setError}
          />
          <TrialCompleteButton enabled={stimulusEnded} onClick={handleTrialComplete} />
        </>
      )}

      {stage === "cognitiveLoadSurvey" && trialId && (
        <CognitiveLoadSurveyScreen trialId={trialId} onComplete={() => setStage("comprehensionQuiz")} />
      )}

      {stage === "comprehensionQuiz" && trialId && (
        <ComprehensionQuizScreen
          trialId={trialId}
          videoId={conditionOrder?.[trialIndex]?.video_id ?? ""}
          onComplete={() => setStage("selfReport")}
        />
      )}

      {stage === "selfReport" && trialId && (
        <TrialSelfReportScreen trialId={trialId} onComplete={handleSelfReportComplete} />
      )}

      {stage === "postExperiment" && sessionId && (
        <PostExperimentScreen sessionId={sessionId} onComplete={handlePostExperimentComplete} />
      )}

      {stage === "debrief" && <DebriefScreen participantCode={participantCode} />}

      {stage === "endedEarly" && (
        <div style={{ maxWidth: 480, margin: "0 auto", padding: 24 }}>
          {/* Inactivity is the only early ending: calibration failure now
              continues without gaze (TECHNICAL_DECISIONS §27). */}
          <h2>This session has ended</h2>
          <p>
            There was no activity for {SESSION_PACING.inactivityTimeoutMs / 60_000} minutes, so the session was
            closed. The study needs to be done in one sitting. Your answers so far have been saved. Thank you for
            your time.
          </p>
          <p>
            If you have questions, or want your data withdrawn, contact the researcher at{" "}
            <a href="mailto:edinam.ahadzie@gmail.com" style={{ color: "#8fc1ff" }}>
              edinam.ahadzie@gmail.com
            </a>
            {participantCode && (
              <>
                {" "}
                and quote your participant code <strong>{participantCode}</strong>
              </>
            )}
            .
          </p>
        </div>
      )}

      {activeVideoFile && !activeVideoUrl && (
        <div
          role="status"
          style={{
            position: "fixed",
            inset: 0,
            background: "#0a0a0a",
            zIndex: 1400,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            textAlign: "center",
          }}
        >
          {activeVideoError ? (
            <div>
              <h2>The video couldn&apos;t be loaded</h2>
              <p>Please tap Try again.</p>
              <button type="button" onClick={() => setVideoRetryKey((k) => k + 1)}>
                Try again
              </button>
            </div>
          ) : (
            <p>Loading the video...</p>
          )}
        </div>
      )}

      {isInactivityWarning && (
        <div
          role="alertdialog"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10,10,10,0.92)",
            zIndex: 1600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            textAlign: "center",
          }}
        >
          <div style={{ maxWidth: 360 }}>
            <h2>Are you still there?</h2>
            <p>
              The study needs to be done in one sitting. If there&apos;s no activity for a couple more minutes, the session
              will end.
            </p>
            <button type="button">I&apos;m here - continue</button>
          </div>
        </div>
      )}

      {(connectionRetry || isRetryingConnection) && (
        <div
          role="alert"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10,10,10,0.92)",
            zIndex: 1500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div style={{ maxWidth: 360, textAlign: "center" }}>
            <h2>{connectionRetry ? "Connection problem" : "Reconnecting..."}</h2>
            <p>
              {connectionRetry
                ? "We couldn't reach the server. Check that you're connected to the internet, then tap Try again. Nothing you've done so far is lost."
                : "Please wait a moment."}
            </p>
            {connectionRetry && (
              <button type="button" onClick={connectionRetry}>
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            background: "#c0392b",
            color: "white",
            padding: 12,
            zIndex: 1000,
          }}
        >
          {error}{" "}
          <button type="button" onClick={() => setError(null)} style={{ marginLeft: 8 }}>
            Dismiss
          </button>
        </div>
      )}

      <ResearcherToggleButton />
    </DebugVisibilityProvider>
  );
}

function InterruptedScreen({ sessionId }: { sessionId: string }) {
  const loggedRef = useRef(false);
  // Researcher-only escape hatch for testing (?researcher=1): clears this
  // tab's interrupted-session marker so a new session can start.
  const [isResearcher, setIsResearcher] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsResearcher(new URLSearchParams(window.location.search).get("researcher") === "1");
  }, []);
  useEffect(() => {
    if (loggedRef.current) return;
    loggedRef.current = true;
    enqueue("/api/session-events", {
      session_id: sessionId,
      entries: [
        {
          idempotency_key: crypto.randomUUID(),
          event_type: "session_interrupted_by_reload",
          unix_time_ms: Math.round(highResUnixMs()),
          monotonic_ms: performance.now(),
        },
      ],
    });
  }, [sessionId]);

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white" }}>
      <h2>This session was interrupted</h2>
      <p>
        The page was reloaded or closed during the study, so this session can&apos;t be continued: the videos need to
        be watched without breaks. Your answers so far have been saved.
      </p>
      <p>
        If you have questions, or want your data withdrawn, contact the researcher at{" "}
        <a href="mailto:edinam.ahadzie@gmail.com" style={{ color: "#8fc1ff" }}>
          edinam.ahadzie@gmail.com
        </a>
        .
      </p>
      {isResearcher && (
        <button
          type="button"
          onClick={() => {
            try {
              sessionStorage.removeItem("webar-active-session");
            } catch {}
            window.location.reload();
          }}
        >
          Researcher: start a new session
        </button>
      )}
    </div>
  );
}

function TrialReadyScreen({
  index,
  total,
  onStart,
}: {
  index: number;
  total: number;
  // breakDurationMs is non-null only for the break screen (logged).
  onStart: (breakDurationMs: number | null) => void;
}) {
  const isBreak = index === SESSION_PACING.breakAfterVideo;
  const [shownAt] = useState(() => performance.now());
  const [secondsLeft, setSecondsLeft] = useState<number>(SESSION_PACING.suggestedBreakSeconds);
  useEffect(() => {
    if (!isBreak) return;
    const id = window.setInterval(() => {
      setSecondsLeft(Math.max(0, SESSION_PACING.suggestedBreakSeconds - Math.floor((performance.now() - shownAt) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [isBreak, shownAt]);

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: 24 }}>
      <p style={{ color: "#aaa" }}>
        Video {index + 1} of {total}
      </p>
      {isBreak ? (
        <>
          <h2>You&apos;re halfway through: short break</h2>
          <p>
            Put the phone down and rest your arms for a minute. Please stay on this page and keep Do Not Disturb on.
          </p>
          <p style={{ fontSize: 28, fontWeight: "bold", margin: "16px 0" }}>
            {secondsLeft > 0
              ? `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`
              : "Ready when you are"}
          </p>
        </>
      ) : (
        <h2>Ready for the next video?</h2>
      )}
      <p>
        When you&apos;re ready: hold the phone upright, point it at the speaker and look at their face. Tap anywhere when
        the red dot appears.
      </p>
      <button type="button" onClick={() => onStart(isBreak ? performance.now() - shownAt : null)}>
        Start video {index + 1}
      </button>
    </div>
  );
}
