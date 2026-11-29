import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

// Faithful port of Assets/EyeTracking/MediaPipeFaceLandmarkerGazeAdapter.cs's
// blendshape-combination formula. Unity's own adapter used this exact
// signal - 8 ARKit-standard eye-look blendshapes (up/down/in/out per eye) -
// via MediaPipe Face Landmarker running through Android's native SDK
// (FaceLandmarkerBridge.java). This uses the same underlying model via
// Google's official in-browser WASM build (@mediapipe/tasks-vision), which
// exposes identically-named blendshapes, so the combination math below is
// ported unchanged rather than re-derived.
//
// Wired into the real experiment flow via useGazeTracking (calibration +
// gaze-gated playback).

// Self-hosted and pinned (pre-Phase-5 review §2.3). The CDN "latest" model
// could change between participants, silently changing the gaze measure
// mid-study. The WASM is copied from node_modules/@mediapipe/tasks-vision/
// wasm at the installed version (re-copy after any upgrade - a wasm/JS
// mismatch breaks silently). The model is float16 version 1, byte-identical
// to "latest" as of 2026-10-04, so pilot data collected before pinning is
// comparable. The hash is recorded in sessions.device_info per participant.
const MEDIAPIPE_VERSION = "1.0.1";
const WASM_FILESET_URL = "/mediapipe/wasm";
const MODEL_ASSET_URL = "/mediapipe/face_landmarker.task";
export const FACE_MODEL_INFO = {
  tasksVisionVersion: MEDIAPIPE_VERSION,
  model: "face_landmarker/float16/1",
  sha256: "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
} as const;

// Matches Unity's detectionIntervalSeconds=0.2f exactly - deliberately
// throttled well below camera frame rate, same reasoning as Unity's own
// comment: detection doesn't need per-frame density to be useful, and this
// buys back real performance headroom for the ML inference cost.
const DETECTION_INTERVAL_MS = 200;

interface EyeBlendshapes {
  upLeft: number;
  downLeft: number;
  inLeft: number;
  outLeft: number;
  upRight: number;
  downRight: number;
  inRight: number;
  outRight: number;
}

const ZERO_BLENDSHAPES: EyeBlendshapes = {
  upLeft: 0,
  downLeft: 0,
  inLeft: 0,
  outLeft: 0,
  upRight: 0,
  downRight: 0,
  inRight: 0,
  outRight: 0,
};

export interface GazeSample {
  x: number;
  y: number;
  isTracking: boolean;
  confidence: number;
  faceFound: boolean;
  raw: EyeBlendshapes;
  lastDetectionDurationMs: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export class MediaPipeGazeAdapter {
  private faceLandmarker: FaceLandmarker | null = null;
  private lastDetectionMs = -Infinity;
  private latest: GazeSample = {
    x: 0.5,
    y: 0.5,
    isTracking: false,
    confidence: 0,
    faceFound: false,
    raw: ZERO_BLENDSHAPES,
    lastDetectionDurationMs: 0,
  };
  private initPromise: Promise<void> | null = null;

  async initialize(): Promise<void> {
    if (this.initPromise) {
      return this.initPromise;
    }
    this.initPromise = (async () => {
      const filesetResolver = await FilesetResolver.forVisionTasks(WASM_FILESET_URL);
      this.faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
        // CPU, not GPU: requesting GPU and having MediaPipe silently fall
        // back to CPU (confirmed live - "Created TensorFlow Lite XNNPACK
        // delegate for CPU") produces a console message Next's dev overlay
        // surfaces as if it were a crash, even though it's benign. GPU
        // delegate support for this model is also inconsistent across
        // mobile browsers/GPUs, and CPU already measured 57fps combined
        // render+detection with single-digit-ms detection time on a real
        // device at the 200ms throttle - there's no performance case for
        // chasing GPU here.
        baseOptions: { modelAssetPath: MODEL_ASSET_URL, delegate: "CPU" },
        outputFaceBlendshapes: true,
        runningMode: "VIDEO",
        numFaces: 1,
      });
    })();
    return this.initPromise;
  }

  get isReady(): boolean {
    return this.faceLandmarker !== null;
  }

  get current(): GazeSample {
    return this.latest;
  }

  // Call every animation frame - internally throttles actual inference to
  // DETECTION_INTERVAL_MS (returning the cached last result otherwise),
  // exactly mirroring Unity's Update()-runs-every-frame-but-
  // SendFrameToBridge-is-throttled pattern.
  detect(videoElement: HTMLVideoElement, nowMs: number): GazeSample {
    if (!this.faceLandmarker || nowMs - this.lastDetectionMs < DETECTION_INTERVAL_MS) {
      return this.latest;
    }
    this.lastDetectionMs = nowMs;

    const detectStart = performance.now();
    const result = this.faceLandmarker.detectForVideo(videoElement, nowMs);
    const lastDetectionDurationMs = performance.now() - detectStart;

    const categories = result.faceBlendshapes[0]?.categories;
    const faceFound = Boolean(categories && categories.length > 0);

    if (!faceFound) {
      this.latest = { ...this.latest, isTracking: false, confidence: 0, faceFound: false, lastDetectionDurationMs };
      return this.latest;
    }

    const score = (name: string) => categories!.find((c) => c.categoryName === name)?.score ?? 0;
    const raw: EyeBlendshapes = {
      upLeft: score("eyeLookUpLeft"),
      downLeft: score("eyeLookDownLeft"),
      inLeft: score("eyeLookInLeft"),
      outLeft: score("eyeLookOutLeft"),
      upRight: score("eyeLookUpRight"),
      downRight: score("eyeLookDownRight"),
      inRight: score("eyeLookInRight"),
      outRight: score("eyeLookOutRight"),
    };

    // Exact port of ApplyLatestKnownResult's combination formula:
    // eyeLookIn/Out is defined per-eye relative to that eye's own nasal/
    // temporal side (not "screen left/right"), so looking to one side
    // activates one eye's In and the other eye's Out together - summing
    // (inLeft+outRight) against (outLeft+inRight) gives one consistent
    // horizontal signal regardless of which literal direction is
    // "positive." Vertical is simpler: both eyes' up/down blendshapes agree.
    const verticalSignal = (raw.upLeft + raw.upRight - (raw.downLeft + raw.downRight)) * 0.5;
    const horizontalSignal = (raw.inLeft + raw.outRight - (raw.outLeft + raw.inRight)) * 0.5;
    const x = clamp01(0.5 + horizontalSignal * 0.5);
    const y = clamp01(0.5 + verticalSignal * 0.5);

    this.latest = { x, y, isTracking: true, confidence: 0.9, faceFound: true, raw, lastDetectionDurationMs };
    return this.latest;
  }

  dispose(): void {
    this.faceLandmarker?.close();
    this.faceLandmarker = null;
  }
}
