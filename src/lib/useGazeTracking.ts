"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MediaPipeGazeAdapter, type GazeSample } from "@/lib/mediaPipeGazeAdapter";
import { GazeCalibrationEngine, type GazeRegion, type Point2D, type UpdateResult } from "@/lib/gazeCalibrationEngine";
import { enqueue } from "@/lib/offlineQueue";
import { highResUnixMs } from "@/lib/highResClock";

// Same batching as WebARView's orientation logs: ~5 s of 5 Hz samples per
// queued write.
const GAZE_LOG_FLUSH_BATCH_SIZE = 25;
// "Face not detected" only after this long without a detection, so a single
// missed 5 Hz frame doesn't flicker it.
const FACE_LOST_AFTER_MS = 1000;
// The front camera can be taken away mid-session (incoming call, another
// app, OS). It's re-acquired automatically this many times before giving up.
const MAX_CAMERA_RESTARTS = 3;

interface GazeLogEntry {
  idempotency_key: string;
  unix_time_ms: number;
  monotonic_ms: number;
  gaze_x: number;
  gaze_y: number;
  is_tracking: boolean;
  calibration_applied: boolean;
  is_looking_at_face?: boolean;
  is_gaze_compliant?: boolean;
  gaze_region?: GazeRegion;
  detection_ms: number;
}

export type GazeTrackingStatus = "idle" | "starting" | "running" | "failed";

// Connects the two pieces validated separately in the Phase 4 front-camera
// spike - MediaPipeGazeAdapter (the real eye-gaze signal) and
// GazeCalibrationEngine (Unity's exact calibration/classification algorithm)
// - into one persistent unit shared across the calibration screen and the
// rest of the session. Owns its own front-camera stream and detection loop,
// independent of WebARView's own render loop (which handles the rear
// camera + AR view), matching how Unity's IGazeSource adapters run as their
// own independent, persistent components rather than being owned by
// whichever screen currently cares about their output.
export function useGazeTracking() {
  const frontVideoRef = useRef<HTMLVideoElement>(null);
  const adapterRef = useRef<MediaPipeGazeAdapter | null>(null);
  const engineRef = useRef(new GazeCalibrationEngine());
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const lastTickSecondsRef = useRef<number | null>(null);
  // Unity parity: LoggingService.HandleGazeUpdated logged every gaze sample
  // with the calibration controller's live classification. Logged once per
  // NEW detection (the adapter returns a fresh object each time it actually
  // runs the model), not per animation frame. Context is set by the page;
  // nothing is logged until a session exists.
  const logContextRef = useRef<{ sessionId: string | null; trialId: string | null }>({
    sessionId: null,
    trialId: null,
  });
  const logBatchRef = useRef<GazeLogEntry[]>([]);
  const lastLoggedSampleRef = useRef<GazeSample | null>(null);

  const [status, setStatus] = useState<GazeTrackingStatus>("idle");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  // Fail-open default (true), matching Unity's ExperimentController/
  // GazeCalibrationController fields both defaulting IsLookingAtFace=true -
  // a tracking hiccup should not itself pause playback for a compliant
  // participant.
  const [isLookingAtFace, setIsLookingAtFace] = useState(true);
  const [isGazeCompliant, setIsGazeCompliant] = useState(true);
  const [currentRegion, setCurrentRegion] = useState<GazeRegion>("Lips");
  const [isCalibrated, setIsCalibrated] = useState(false);
  // Whether a face is currently being detected at all - lets the playback
  // gate tell "looking away" apart from "camera can't see you" (dim light,
  // phone held too low), which need different instructions.
  const [isFaceDetected, setIsFaceDetected] = useState(true);
  const isFaceDetectedRef = useRef(true);
  const lastFaceSeenMsRef = useRef(0);
  const statusRef = useRef<GazeTrackingStatus>("idle");
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  const cameraRestartsRef = useRef(0);
  // Face detection only runs while the page needs it (calibration, DRT
  // blocks, trials). During questionnaires it is paused: the MediaPipe model
  // is the heaviest CPU load in the app (heat/battery over a ~40 min
  // session), and gaze data there isn't analysed. The camera stays open so
  // resuming is instant.
  const detectionEnabledRef = useRef(true);
  const setDetectionEnabled = useCallback((enabled: boolean) => {
    // Resuming: treat the face as just seen, so the gap while paused doesn't
    // flash a "we can't see your face" message before the first detection.
    if (enabled && !detectionEnabledRef.current) lastFaceSeenMsRef.current = performance.now();
    detectionEnabledRef.current = enabled;
  }, []);
  const startRef = useRef<() => Promise<void>>(async () => {});
  // Optional sink for tracking events (camera lost/restarted), set by the
  // page so they land in session_events.
  const eventLoggerRef = useRef<((eventType: string, detail?: Record<string, unknown>) => void) | null>(null);
  const setEventLogger = useCallback((logger: (eventType: string, detail?: Record<string, unknown>) => void) => {
    eventLoggerRef.current = logger;
  }, []);

  const flushGazeLog = useCallback(() => {
    const { sessionId, trialId } = logContextRef.current;
    const entries = logBatchRef.current.splice(0, logBatchRef.current.length);
    if (!sessionId || entries.length === 0) return;
    enqueue("/api/gaze-samples", { session_id: sessionId, trial_id: trialId, entries });
  }, []);

  // Flushes anything buffered under the previous context first, so samples
  // never get attributed to the wrong trial.
  const setLogContext = useCallback(
    (sessionId: string | null, trialId: string | null) => {
      flushGazeLog();
      logContextRef.current = { sessionId, trialId };
    },
    [flushGazeLog]
  );

  const maybeLogSample = useCallback(
    (sample: GazeSample, result: UpdateResult | null) => {
      if (sample === lastLoggedSampleRef.current || !logContextRef.current.sessionId) return;
      lastLoggedSampleRef.current = sample;
      logBatchRef.current.push({
        idempotency_key: crypto.randomUUID(),
        unix_time_ms: Math.round(highResUnixMs()),
        monotonic_ms: performance.now(),
        gaze_x: sample.x,
        gaze_y: sample.y,
        is_tracking: sample.isTracking,
        calibration_applied: result !== null,
        is_looking_at_face: result?.isLookingAtFace,
        is_gaze_compliant: result?.isGazeCompliant,
        gaze_region: result?.currentRegion,
        detection_ms: sample.lastDetectionDurationMs,
      });
      if (logBatchRef.current.length >= GAZE_LOG_FLUSH_BATCH_SIZE) {
        flushGazeLog();
      }
    },
    [flushGazeLog]
  );

  const start = useCallback(async () => {
    if (statusRef.current === "running" || statusRef.current === "starting") return;
    statusRef.current = "starting";
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "user" } },
        audio: false,
      });
      streamRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (streamRef.current !== stream) return;
        cancelAnimationFrame(rafRef.current);
        streamRef.current = null;
        const attempt = ++cameraRestartsRef.current;
        eventLoggerRef.current?.("front_camera_ended", { restart_attempt: attempt });
        if (attempt > MAX_CAMERA_RESTARTS) {
          statusRef.current = "failed";
          setStatus("failed");
          setErrorDetail("The front camera stopped and couldn't be restarted.");
          return;
        }
        statusRef.current = "idle";
        setStatus("idle");
        window.setTimeout(() => startRef.current(), 1000);
      });
      if (frontVideoRef.current) {
        frontVideoRef.current.srcObject = stream;
        await frontVideoRef.current.play().catch(() => {});
      }

      // Reused across camera restarts - the model only needs loading once.
      if (!adapterRef.current) {
        const adapter = new MediaPipeGazeAdapter();
        await adapter.initialize();
        adapterRef.current = adapter;
      }

      statusRef.current = "running";
      setStatus("running");
      if (cameraRestartsRef.current > 0) {
        eventLoggerRef.current?.("front_camera_restarted", { restart_attempt: cameraRestartsRef.current });
      }

      const tick = () => {
        const video = frontVideoRef.current;
        if (!detectionEnabledRef.current) {
          lastTickSecondsRef.current = null;
        } else if (video && adapterRef.current) {
          const nowMs = performance.now();
          const sample = adapterRef.current.detect(video, nowMs);
          if (sample.faceFound) lastFaceSeenMsRef.current = nowMs;
          const faceDetected = nowMs - lastFaceSeenMsRef.current < FACE_LOST_AFTER_MS;
          if (faceDetected !== isFaceDetectedRef.current) {
            isFaceDetectedRef.current = faceDetected;
            setIsFaceDetected(faceDetected);
          }

          const nowSeconds = nowMs / 1000;
          const lastSeconds = lastTickSecondsRef.current;
          const deltaSeconds = lastSeconds === null ? 0 : Math.max(0, nowSeconds - lastSeconds);
          lastTickSecondsRef.current = nowSeconds;

          let result: UpdateResult | null = null;
          if (engineRef.current.isCalibrated) {
            const point: Point2D = { x: sample.x, y: sample.y };
            result = engineRef.current.update(point, sample.isTracking, deltaSeconds, nowSeconds);
            setIsLookingAtFace(result.isLookingAtFace);
            setIsGazeCompliant(result.isGazeCompliant);
            setCurrentRegion(result.currentRegion);
          }
          maybeLogSample(sample, result);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      statusRef.current = "failed";
      setStatus("failed");
      setErrorDetail(err instanceof Error ? err.message : "Failed to start gaze tracking.");
    }
  }, [maybeLogSample]);
  useEffect(() => {
    startRef.current = start;
  }, [start]);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    flushGazeLog();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    statusRef.current = "idle";
    adapterRef.current?.dispose();
    adapterRef.current = null;
    setStatus("idle");
  }, [flushGazeLog]);

  useEffect(() => stop, [stop]);

  // Collects samples for durationSeconds, returning their average - direct
  // port of GazeCalibrationController's CollectSamples()+Average() pair
  // (settleSeconds' delay is the caller's responsibility, same as Unity's
  // RunCalibration awaiting settleSeconds before calling this).
  const collectAverageSample = useCallback((durationSeconds: number): Promise<Point2D | null> => {
    return new Promise((resolve) => {
      const samples: Point2D[] = [];
      const startTime = performance.now();
      const sampleTick = () => {
        const adapter = adapterRef.current;
        if (adapter) {
          const current = adapter.current;
          if (current.isTracking) {
            samples.push({ x: current.x, y: current.y });
          }
        }
        if (performance.now() - startTime < durationSeconds * 1000) {
          requestAnimationFrame(sampleTick);
        } else {
          const avg = samples.reduce(
            (acc, p) => ({ x: acc.x + p.x / samples.length, y: acc.y + p.y / samples.length }),
            { x: 0, y: 0 }
          );
          // null, not {0,0}, when the face was never tracked - a fake (0,0)
          // baseline paired with a real one produces a large "separation"
          // and falsely PASSES calibration. Unity fails this case explicitly
          // (centerSamples.Count > 0 && escapedSamples.Count > 0).
          resolve(samples.length > 0 ? avg : null);
        }
      };
      sampleTick();
    });
  }, []);

  // Direct port of GazeCalibrationController.RunCalibration's two-point
  // sequence, minus the UI (the caller renders its own instruction text
  // between these two calls, matching Unity's SetInstruction() calls).
  const calibrate = useCallback(
    async (settleSeconds: number, referenceCollectSeconds: number) => {
      await new Promise((r) => setTimeout(r, settleSeconds * 1000));
      const centerSample = await collectAverageSample(referenceCollectSeconds);
      return centerSample;
    },
    [collectAverageSample]
  );

  const finishCalibration = useCallback((centerSample: Point2D | null, escapedSample: Point2D | null) => {
    const result = engineRef.current.calibrate(
      centerSample ? [centerSample] : [],
      escapedSample ? [escapedSample] : []
    );
    setIsCalibrated(result.succeeded);
    if (result.succeeded) {
      setIsLookingAtFace(true);
      setIsGazeCompliant(true);
    }
    return result;
  }, []);

  const getDwellSummary = useCallback(() => engineRef.current.getDwellSummary(), []);
  const resetDwell = useCallback(() => engineRef.current.resetDwell(), []);

  return {
    frontVideoRef,
    status,
    errorDetail,
    isLookingAtFace,
    isGazeCompliant,
    currentRegion,
    isCalibrated,
    isFaceDetected,
    setEventLogger,
    setDetectionEnabled,
    start,
    stop,
    calibrate,
    collectAverageSample,
    finishCalibration,
    getDwellSummary,
    resetDwell,
    setLogContext,
    flushGazeLog,
  };
}
