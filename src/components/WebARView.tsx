"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mesh,
  MathUtils,
  MeshBasicMaterial,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  VideoTexture,
  WebGLRenderer,
} from "three";
import { createChromaKeyMaterial } from "@/lib/chromaKeyMaterial";
import { DeviceOrientationControls } from "@/lib/deviceOrientationControls";
import { DualTaskProbe, type ProbeScope } from "@/components/DualTaskProbe";
import { highResUnixMs } from "@/lib/highResClock";
import { enqueue } from "@/lib/offlineQueue";
import { useDebugVisibility, useResearcherMode } from "@/lib/debugVisibilityContext";
import { PRESENTATION } from "@/config/presentationConfig";
import type { TrialIntegrityTracker } from "@/lib/trialIntegrity";
import type { PauseReason, PlaybackEventType } from "@/lib/types";

// Placement/sizing constants ported verbatim from Assets/Streaming/
// ArAvatarDisplay.cs's [SerializeField] defaults, so the composited look
// matches the paused Unity prototype.
const DISTANCE_FROM_CAMERA_METERS = 2;
const QUAD_SIZE_METERS = { width: 1.6, height: 0.9 }; // 16:9, matches Unity's quadSize
const FILL_SCREEN_MARGIN = 0.85;
const VERTICAL_OFFSET_METERS = 0.12;

// Real phone camera field of view isn't queryable via web APIs - no
// intrinsics are exposed by getUserMedia/MediaStreamTrack. This is a fixed
// approximation of a typical rear-camera vertical FOV, not a measured value,
// so the composited avatar's apparent size is only as accurate as this
// guess (same FOV convention as Unity's Camera.fieldOfView, so the
// fillScreen math itself is exact - only the FOV input differs from a real
// device-measured value).
const APPROXIMATE_CAMERA_VERTICAL_FOV_DEGREES = 60;

// Matches Unity's arPoseSampleIntervalSeconds=0.2f convention exactly
// (LoggingService's [Header("AR pose sampling")] default) - sampled on an
// interval rather than every rendered frame, same reasoning as Unity's own
// comment: pose changes continuously, but doesn't need per-frame density to
// be analytically useful.
const ORIENTATION_SAMPLE_INTERVAL_MS = 200;
// ~5 seconds of samples per network/queue write, batched for the same
// reason dual_task_logs/orientation_logs batch entries at the API level
// (Phase 2) - avoids a request per sample on mobile.
const ORIENTATION_FLUSH_BATCH_SIZE = 25;

// Aim gate (pre-Phase-5 review §2.4/§3.1): playback pauses when the phone
// is pointed away from the avatar, not just when the eyes leave the face.
// In portrait the horizontal half-FOV is only ~15 deg (60 deg vertical FOV x
// ~0.46 aspect), so at ~15 deg the avatar's centre reaches the screen edge;
// 12 deg keeps the face clearly on screen. Engineering value - tune in
// piloting. Debounced with the same 0.5 s the gaze engine uses
// (minComplianceStateDurationSeconds) so hand tremor doesn't flicker it.
const AIM_MAX_OFFSET_DEG = 12;
// Placement waits until the phone is held roughly upright (camera within
// 30 deg of horizontal) for 0.4 s. Placing on the first sensor reading put
// the speaker wherever the phone happened to point - e.g. at the floor if it
// was held flat - so participants (iPhone tester, 2026-10-12) were told to
// watch a speaker who was nowhere on screen.
const UPRIGHT_MAX_PITCH_DEG = 30;
const UPRIGHT_HOLD_MS = 400;

type AimHint = "left" | "right" | "up" | "down";
const AIM_HINT_TEXT: Record<AimHint, string> = {
  left: "← Turn the phone to the left",
  right: "Turn the phone to the right →",
  up: "↑ Tilt the phone up",
  down: "↓ Tilt the phone down",
};
const AIM_DEBOUNCE_MS = 500;
// Unity parity: AvatarVideoPlayback.MaybeRecoverStuckPlayback - if the gate
// says "playing" but the element isn't, retry at most once per second.
const STUCK_RECOVERY_INTERVAL_MS = 1000;

const PAUSE_MESSAGES: Record<PauseReason, string> = {
  page_hidden: "The video paused because you left this screen.",
  window_blur: "The video paused because another window or panel opened.",
  orientation: "Please turn your phone back to portrait (upright).",
  not_calibrated: "Calibration is required before the video can play.",
  aim_away: "Point your phone back at the speaker.",
  face_not_detected: "We can't see your face. Hold the phone a little higher, in front of you, with your face well lit.",
  gaze_away: "Look back at the speaker's face to continue.",
};

export interface WebARViewProps {
  // Already-preloaded blob: URL from AssetPreloader (Phase 2) - this
  // component never fetches the stimulus video itself, only plays what's
  // already fully downloaded, per Phase 2's "no streaming during trials"
  // requirement.
  videoSrc: string;
  // Scopes dual-task-probe and orientation-log writes (both require a
  // trial_id per sql/schema.sql's foreign keys). Optional/null during
  // Calibration - Unity logs AR pose unconditionally from the moment
  // ARFoundationManager exists, even pre-trial (trialIndex=-1), but this
  // web port has no trial-less row to attach calibration-phase samples to,
  // and that data has limited analytical value anyway (the participant is
  // calibrating, not doing the actual task) - so orientation logging and
  // the dual-task probe both simply stay off until a real trialId exists.
  trialId?: string | null;
  // Mirrors AvatarVideoPlayback.UpdatePlaybackGate's exact condition
  // (isTrialRunning && IsLookingAtFace) - the video is prepared and shows
  // its first frame regardless, but only actually PLAYS when both are true.
  // allowPlayback is the caller's ExperimentState === "TrialRunning" check;
  // isLookingAtFace comes from useGazeTracking(), defaulting to true (both
  // fail open, same as Unity's own field defaults) so a page that hasn't
  // wired up gaze tracking yet (e.g. the ar-demo test harness) still plays
  // normally.
  allowPlayback?: boolean;
  isLookingAtFace?: boolean;
  // Further playback-gate inputs (all fail open, so harness pages without
  // them still play). isCalibrated mirrors Unity's HasCalibrated condition;
  // the rest come from useSessionIntegrity.
  isCalibrated?: boolean;
  isFaceDetected?: boolean;
  isPageVisible?: boolean;
  isFocused?: boolean;
  isPortrait?: boolean;
  // Per-trial accumulator for trial_summaries (pauses by reason, watched
  // time, recenters, probe outcomes).
  tracker?: TrialIntegrityTracker | null;
  // Fires once when the clip plays to its end - the trial can only be
  // completed after this (review §2.1: exposure must be the whole clip).
  onStimulusEnded?: () => void;
  // Overrides where DRT probe outcomes go (defaults to the trial when
  // trialId is set, otherwise no probe). Used by the practice and baseline
  // blocks.
  probeScope?: ProbeScope | null;
  // DRT-only mode (ISO 17488 baseline): the avatar stays paused on its
  // first frame with no speech, the same gate runs (aim, gaze, visibility,
  // ...), and the probe is active only while the gate is open. onComplete
  // fires once the gate has been open for activeMs in total.
  drtOnly?: { activeMs: number; onComplete: () => void } | null;
  onRecenter?: () => void;
  // Called (at most every 2 s) while the stimulus is actually playing -
  // watching involves no touches, so this keeps the session inactivity
  // limit from firing mid-video.
  onActivity?: () => void;
  // Face close-up factor (src/config/presentationConfig.ts). 1 = original
  // head-and-shoulders framing; >1 enlarges the speaker and centres the
  // face.
  faceZoom?: number;
  onError?: (message: string) => void;
  // Fires exactly once, the moment the avatar plane has actually been
  // placed (not just "the renderer/render-loop has started" - placement
  // itself waits for the first real device-orientation sample, which can
  // take a moment). Exact port of Unity's own reasoning
  // (ParticipantSetupController.cs: calibration used to start immediately
  // on submit and was changed to wait for AvatarVideoPlayback's VideoReady
  // event instead, "so the participant calibrates against an avatar that's
  // actually on screen rather than a still-loading one") - callers that
  // gate a timed sequence on the avatar being visible (CalibrationScreen)
  // should wait for this, not just component mount.
  onAvatarPlaced?: () => void;
}

// The WebAR playback surface: rear camera passthrough + a single
// chroma-keyed video plane, rotation-anchored via device orientation
// sensors (see deviceOrientationControls.ts for why this project uses one
// non-WebXR approach on every platform). Deliberately does NOT build a 3D
// avatar, rig, or lip-sync of any kind - the plane is strictly a playback
// surface for the pre-rendered stimulus clip, exactly as AvatarVideoPlayback
// + ArAvatarDisplay did in the Unity blueprint.
export function WebARView({
  videoSrc,
  trialId,
  allowPlayback = true,
  isLookingAtFace = true,
  isCalibrated = true,
  isFaceDetected = true,
  isPageVisible = true,
  isFocused = true,
  isPortrait = true,
  tracker = null,
  onStimulusEnded,
  probeScope,
  drtOnly = null,
  onRecenter,
  onActivity,
  faceZoom = 1,
  onError,
  onAvatarPlaced,
}: WebARViewProps) {
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [isStimulusPlaying, setIsStimulusPlaying] = useState(false);
  const [chromaKeyEnabled, setChromaKeyEnabled] = useState(true);
  const isDebugVisible = useDebugVisibility();
  const isResearcherMode = useResearcherMode();
  // Null while playing (or before the trial allows playback); otherwise the
  // first failing gate condition, shown to the participant as an overlay.
  const [pauseReason, setPauseReason] = useState<PauseReason | null>(null);
  // Until the phone is held upright the speaker isn't placed yet; then, if
  // the participant points away, which way to turn to find the speaker.
  const [isWaitingForUpright, setIsWaitingForUpright] = useState(true);
  const [aimHint, setAimHint] = useState<AimHint | null>(null);
  // DRT-only mode: whether the gate is currently open (probe active) and
  // whether the required active time has been reached.
  const [isDrtGateOpen, setIsDrtGateOpen] = useState(false);
  const [isDrtDone, setIsDrtDone] = useState(false);
  const drtOnlyRef = useRef(drtOnly);
  useEffect(() => {
    drtOnlyRef.current = drtOnly;
  }, [drtOnly]);
  // Read from inside the render loop via refs, not the prop closure
  // variables directly - the setup effect below only re-runs on
  // [videoSrc, trialId, onError], so it would otherwise see stale values
  // for props that change on every gaze-tracking tick.
  const allowPlaybackRef = useRef(allowPlayback);
  const isLookingAtFaceRef = useRef(isLookingAtFace);
  const onAvatarPlacedRef = useRef(onAvatarPlaced);
  const gateInputsRef = useRef({ isCalibrated, isFaceDetected, isPageVisible, isFocused, isPortrait });
  const trackerRef = useRef(tracker);
  const onStimulusEndedRef = useRef(onStimulusEnded);
  useEffect(() => {
    gateInputsRef.current = { isCalibrated, isFaceDetected, isPageVisible, isFocused, isPortrait };
  }, [isCalibrated, isFaceDetected, isPageVisible, isFocused, isPortrait]);
  useEffect(() => {
    trackerRef.current = tracker;
    onStimulusEndedRef.current = onStimulusEnded;
  }, [tracker, onStimulusEnded]);
  useEffect(() => {
    allowPlaybackRef.current = allowPlayback;
  }, [allowPlayback]);
  useEffect(() => {
    isLookingAtFaceRef.current = isLookingAtFace;
  }, [isLookingAtFace]);
  useEffect(() => {
    onAvatarPlacedRef.current = onAvatarPlaced;
  }, [onAvatarPlaced]);
  // TEMPORARY diagnostic - tap-to-inspect readout of the actual rendered
  // pixel at a tapped screen location, read back directly from the GPU via
  // gl.readPixels. Ground truth from the real device's rendering pipeline,
  // since neither headless nor headed desktop Chromium could be gotten to
  // decode real video frames into a WebGL texture during debugging (a
  // limitation of that test environment, not informative about the actual
  // device this bug is on).
  const [tapInfo, setTapInfo] = useState<string | null>(null);
  // TEMPORARY diagnostic - see the plainMaterial comment below.
  const debugMaterialsRef = useRef<{
    chromaKeyMaterial: ShaderMaterial;
    plainMaterial: MeshBasicMaterial;
    plane: Mesh;
  } | null>(null);
  const recenterRef = useRef<() => void>(() => {});
  const onRecenterRef = useRef(onRecenter);
  const onActivityRef = useRef(onActivity);
  useEffect(() => {
    onActivityRef.current = onActivity;
  }, [onActivity]);
  useEffect(() => {
    onRecenterRef.current = onRecenter;
  }, [onRecenter]);

  useEffect(() => {
    let cancelled = false;
    let cameraStream: MediaStream | null = null;
    let stimulusVideo: HTMLVideoElement | null = null;
    let renderer: WebGLRenderer | null = null;
    let animationFrameId = 0;
    let cleanupInner: (() => void) | undefined;

    // Playback event log (review §2.1). Low volume (a handful per trial),
    // so each event is its own queued write.
    function logPlayback(eventType: PlaybackEventType, reason?: PauseReason) {
      if (!trialId) return;
      enqueue("/api/playback-events", {
        trial_id: trialId,
        entries: [
          {
            idempotency_key: crypto.randomUUID(),
            event_type: eventType,
            reason,
            video_time_s: stimulusVideo?.currentTime,
            unix_time_ms: Math.round(highResUnixMs()),
            monotonic_ms: performance.now(),
          },
        ],
      });
    }

    async function setup() {
      if (!cameraVideoRef.current || !canvasRef.current) {
        return;
      }

      try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch (err) {
        onError?.(err instanceof Error ? err.message : "Failed to access the rear camera.");
        return;
      }

      if (cancelled) {
        cameraStream.getTracks().forEach((track) => track.stop());
        return;
      }

      const cameraVideo = cameraVideoRef.current;
      cameraVideo.srcObject = cameraStream;
      await cameraVideo.play().catch(() => {});

      // The OS can take the rear camera away mid-trial (incoming call,
      // another app). Re-acquire it automatically a few times; only surface
      // an error if that keeps failing. The playback gate is unaffected
      // (it doesn't depend on the camera feed), but the AR background would
      // otherwise go black.
      let rearRestarts = 0;
      const watchRearTrack = (stream: MediaStream) => {
        stream.getVideoTracks()[0]?.addEventListener("ended", async () => {
          if (cancelled || cameraStream !== stream) return;
          if (++rearRestarts > 3) {
            onError?.("The back camera stopped and couldn't be restarted.");
            return;
          }
          try {
            const next = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: "environment" } },
              audio: false,
            });
            if (cancelled) {
              next.getTracks().forEach((t) => t.stop());
              return;
            }
            cameraStream = next;
            cameraVideo.srcObject = next;
            await cameraVideo.play().catch(() => {});
            watchRearTrack(next);
          } catch {
            onError?.("The back camera stopped and couldn't be restarted.");
          }
        });
      };
      watchRearTrack(cameraStream);

      // A second, off-DOM <video> purely as the VideoTexture source for the
      // stimulus clip - distinct from cameraVideoRef, which is the visible
      // camera-passthrough layer underneath the canvas.
      stimulusVideo = document.createElement("video");
      stimulusVideo.src = videoSrc;
      stimulusVideo.playsInline = true;
      stimulusVideo.loop = false;

      // Play() immediately followed by Pause() - exact port of
      // AvatarVideoPlayback.HandlePrepareCompleted's trick. A VideoTexture
      // sourced from a video that has never played renders nothing at all
      // (Prepare()/load() alone decodes the stream but never presents a
      // frame) - this forces frame 0 to render and freezes there, giving a
      // real paused avatar to calibrate against, exactly like Unity's
      // "avatar was invisible for the entire registration-through-
      // calibration stretch" bug this originally fixed. Real playback is
      // controlled entirely by updatePlaybackGate() in the render loop
      // below (allowPlayback && isLookingAtFace), not by this call.
      // Muted for the prime only: by the time calibration mounts this, the
      // participant's last tap is many seconds old (preload + MediaPipe
      // model load in between), and unmuted play() without a recent gesture
      // can be rejected by autoplay policy - muted play() never is. Sound is
      // restored right after, before any real playback.
      stimulusVideo.muted = true;
      await stimulusVideo.play().catch(() => {});
      stimulusVideo.pause();
      stimulusVideo.muted = false;

      // Listeners attached AFTER the prime, so the prime's own play/pause
      // isn't mistaken for real playback (probe activation, event log).
      // Gates the dual-task probe to actual video playback.
      const video = stimulusVideo;
      video.addEventListener("play", () => setIsStimulusPlaying(true));
      video.addEventListener("pause", () => setIsStimulusPlaying(false));
      video.addEventListener("ended", () => {
        setIsStimulusPlaying(false);
        setPauseReason(null);
        logPlayback("ended");
        trackerRef.current?.recordEnded();
        onStimulusEndedRef.current?.();
      });
      video.addEventListener("timeupdate", () => trackerRef.current?.recordVideoTime(video.currentTime));
      video.addEventListener("waiting", () => logPlayback("waiting"));
      video.addEventListener("stalled", () => logPlayback("stalled"));
      trackerRef.current?.setClipDuration(video.duration);

      if (cancelled) {
        return;
      }

      const canvas = canvasRef.current;
      // preserveDrawingBuffer:true is TEMPORARY, for the tap-to-inspect
      // readout below (gl.readPixels needs the buffer to still hold last
      // frame's content when called from a click handler, not just during
      // the render call itself). Remove alongside the rest of this debug
      // block once resolved - it has a minor performance cost.
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
      // Capped at 2x. Tested 3x (2026-10-14): no visible gain, because the
      // 720p source is the limit, and it costs GPU load/heat over a session.
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = SRGBColorSpace;

      const scene = new Scene();
      const camera = new PerspectiveCamera(
        APPROXIMATE_CAMERA_VERTICAL_FOV_DEGREES,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
      );

      // NoColorSpace, NOT SRGBColorSpace, and this is deliberate, not an
      // oversight: marking a texture SRGBColorSpace makes WebGL decode it
      // (sRGB -> linear) in hardware at the point of sampling - invisibly to
      // ANY shader that reads it, including this custom one, not just
      // three.js's built-in materials. That silently altered the pixel
      // values the chroma-key math runs on, and the effect was worst
      // exactly where it showed up in testing: shadowed/dark skin regions,
      // where sRGB's gamma curve compresses tones the most, so linearizing
      // shifts the R/G/B balance the most - enough to push some shadowed
      // face pixels over the green-dominance threshold and key them out as
      // background. NoColorSpace keeps the raw, non-linearized texel
      // values reaching the shader, matching what Unity's own
      // ChromaKeyUnlit.shader operates on (a plain SAMPLE_TEXTURE2D with no
      // explicit sRGB decode) - so the ported threshold/smoothing/
      // spillSuppression constants stay a valid comparison.
      const videoTexture = new VideoTexture(stimulusVideo);
      videoTexture.colorSpace = NoColorSpace;
      // Root cause of "avatar invisible during calibration, appears once the
      // trial starts": VideoTexture only uploads a frame when
      // requestVideoFrameCallback fires, i.e. when the video PRESENTS a new
      // frame. Its callback is registered here, after the Play()/Pause()
      // prime above has already frozen the video on frame 0 - so a paused
      // video never presents another frame, the texture is never uploaded,
      // and the plane stays empty until real playback starts. Forcing one
      // upload of the current (paused) frame is what actually makes Unity's
      // "paused avatar to calibrate against" behaviour work here.
      const uploadPausedFrame = () => {
        videoTexture.needsUpdate = true;
      };
      if (stimulusVideo.readyState >= stimulusVideo.HAVE_CURRENT_DATA) {
        uploadPausedFrame();
      } else {
        stimulusVideo.addEventListener("loadeddata", uploadPausedFrame, { once: true });
      }
      const chromaKeyMaterial = createChromaKeyMaterial(videoTexture);
      // TEMPORARY diagnostic material - plain, un-keyed video, no shader
      // math at all. Toggling to this via the on-screen "Debug" button
      // isolates whether a rendering defect lives in the chroma-key shader
      // specifically or somewhere earlier in the video/texture pipeline
      // (decode, color space, GPU upload) that would affect either material
      // equally. Remove once the phone-specific rendering issue is
      // resolved - not meant to ship in the real experiment build.
      const plainMaterial = new MeshBasicMaterial({ map: videoTexture });
      const geometry = new PlaneGeometry(1, 1);
      const plane = new Mesh(geometry, chromaKeyMaterial);
      scene.add(plane);
      debugMaterialsRef.current = { chromaKeyMaterial, plainMaterial, plane };

      const controls = new DeviceOrientationControls(camera);
      controls.connect();

      // Position/orient the plane ONCE, not every frame. Camera POSITION
      // never changes in this rotation-only model (see
      // deviceOrientationControls.ts's module comment for why) - unlike
      // Unity's per-frame billboard, which re-faces a camera that genuinely
      // translates through real world space via ARFoundation's SLAM, here
      // the vector from a fixed-position plane to a fixed-position camera
      // never changes, so a one-time orientation stays correct indefinitely.
      // Original framing: Unity's fixed 0.12 m drop. Close-up: drop the plane
      // so the face centre (PRESENTATION.faceCenterY of the frame) lands on
      // the view centre instead.
      function verticalOffsetMeters(): number {
        if (faceZoom <= 1) return VERTICAL_OFFSET_METERS;
        const planeHeight = QUAD_SIZE_METERS.height * computeCoverScale() * faceZoom;
        return (0.5 - PRESENTATION.faceCenterY) * planeHeight;
      }

      function placePlane() {
        const forward = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        const position = camera.position
          .clone()
          .add(forward.multiplyScalar(DISTANCE_FROM_CAMERA_METERS))
          .sub(up.multiplyScalar(verticalOffsetMeters()));
        plane.position.copy(position);
        plane.quaternion.copy(camera.quaternion);
      }

      // fillScreen sizing - ported verbatim from ArAvatarDisplay.
      // ApplyFillScreenSize's formula. Unity's Camera.fieldOfView and
      // Three's PerspectiveCamera.fov use the same convention (vertical FOV
      // in degrees), so this is a direct, unmodified translation.
      function computeCoverScale(): number {
        const fovRadians = MathUtils.degToRad(camera.fov);
        const frustumHeight = 2 * DISTANCE_FROM_CAMERA_METERS * Math.tan(fovRadians / 2);
        const frustumWidth = frustumHeight * camera.aspect;

        const scaleToMatchHeight = frustumHeight / QUAD_SIZE_METERS.height;
        const scaleToMatchWidth = frustumWidth / QUAD_SIZE_METERS.width;
        return Math.max(scaleToMatchHeight, scaleToMatchWidth) * FILL_SCREEN_MARGIN;
      }

      function applyFillScreenSize() {
        const scale = computeCoverScale() * faceZoom;
        plane.scale.set(QUAD_SIZE_METERS.width * scale, QUAD_SIZE_METERS.height * scale, 1);
      }

      recenterRef.current = () => {
        trackerRef.current?.recordRecenter();
        onRecenterRef.current?.();
        controls.recenter();
        controls.update();
        placePlane();
      };

      // Gated on controls.hasSample, not just "first render-loop frame" -
      // confirmed live as the root cause of "the AR avatar doesn't show
      // until I press Recenter": the first real 'deviceorientation' event
      // takes a moment to arrive after connect() (it's an async browser
      // event), so a naive "place on the first animate() call" placed the
      // avatar using the camera's default identity rotation - some
      // arbitrary direction unrelated to which way the phone was actually
      // pointed - and only Recenter (called later, once a sample existed)
      // ever placed it correctly. Retrying every frame until a sample
      // exists is cheap and bounded (typically well under a second).
      let hasPlaced = false;

      function handleResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer?.setSize(window.innerWidth, window.innerHeight);
        applyFillScreenSize();
      }
      window.addEventListener("resize", handleResize);

      // Angle between camera-forward and the direction to the video plane's
      // center (the "lip region" reference point per this phase's design -
      // see sql/schema.sql's angular_offset_deg comment for why this is a
      // device-AIM measure, not true eye gaze). 0 = pointed exactly at the
      // video; larger values = aimed further away.
      const cameraForwardScratch = new Vector3();
      const toPlaneScratch = new Vector3();
      // What "pointed at the speaker" measures to: the plane centre in the
      // original framing (unchanged behaviour), the face centre when zoomed.
      const aimTargetScratch = new Vector3();
      const planeUpScratch = new Vector3();
      function aimTarget(): Vector3 {
        aimTargetScratch.copy(plane.position);
        if (faceZoom > 1) {
          planeUpScratch.set(0, 1, 0).applyQuaternion(plane.quaternion);
          aimTargetScratch.add(planeUpScratch.multiplyScalar((0.5 - PRESENTATION.faceCenterY) * plane.scale.y));
        }
        return aimTargetScratch;
      }

      function computeAngularOffsetDeg(): number {
        cameraForwardScratch.set(0, 0, -1).applyQuaternion(camera.quaternion);
        toPlaneScratch.copy(aimTarget()).sub(camera.position).normalize();
        const dot = MathUtils.clamp(cameraForwardScratch.dot(toPlaneScratch), -1, 1);
        return MathUtils.radToDeg(Math.acos(dot));
      }

      const orientationBatch: Array<{
        idempotency_key: string;
        unix_time_ms: number;
        monotonic_ms: number;
        pos_x: number;
        pos_y: number;
        pos_z: number;
        rot_x: number;
        rot_y: number;
        rot_z: number;
        rot_w: number;
        tracking_state: string;
        angular_offset_deg: number;
      }> = [];

      function flushOrientationBatch() {
        if (orientationBatch.length === 0 || !trialId) return;
        const entries = orientationBatch.splice(0, orientationBatch.length);
        enqueue("/api/orientation-logs", { trial_id: trialId, entries });
      }

      let lastOrientationSampleMs = 0;
      function maybeSampleOrientation() {
        if (!trialId) {
          return;
        }
        const nowMs = highResUnixMs();
        if (nowMs - lastOrientationSampleMs < ORIENTATION_SAMPLE_INTERVAL_MS) {
          return;
        }
        lastOrientationSampleMs = nowMs;

        orientationBatch.push({
          idempotency_key: crypto.randomUUID(),
          unix_time_ms: Math.round(nowMs),
          monotonic_ms: performance.now(),
          pos_x: camera.position.x,
          pos_y: camera.position.y,
          pos_z: camera.position.z,
          rot_x: camera.quaternion.x,
          rot_y: camera.quaternion.y,
          rot_z: camera.quaternion.z,
          rot_w: camera.quaternion.w,
          // No real AR/SLAM session exists in this device-orientation-only
          // model (see deviceOrientationControls.ts) - this string is
          // deliberately NOT "Tracking"/"Limited" (Unity's ARSession-based
          // values), which would misleadingly imply 6DoF world tracking.
          tracking_state: "DeviceOrientation",
          angular_offset_deg: computeAngularOffsetDeg(),
        });

        if (orientationBatch.length >= ORIENTATION_FLUSH_BATCH_SIZE) {
          flushOrientationBatch();
        }
      }

      // Port of AvatarVideoPlayback.UpdatePlaybackGate (isTrialRunning &&
      // HasCalibrated && IsLookingAtFace), extended with the phone-aim and
      // session-integrity conditions from the pre-Phase-5 review §3.1. The
      // first failing condition is the logged pause reason (order =
      // PAUSE_REASONS). Unity's extra 6-frame streak is not ported - the gaze
      // engine and the aim gate are already debounced.
      let wasPlaying = false;
      let hasEverPlayed = false;
      let currentReason: PauseReason | null = null;
      let isAimed = true;
      let pendingAimed = true;
      let pendingAimedSinceMs = 0;
      let lastStuckRecoveryMs = -Infinity;
      let lastActivityReportMs = -Infinity;
      let lastFrameMs: number | null = null;

      let currentHint: AimHint | null = null;
      let lastHintMs = -Infinity;
      const toPlaneLocal = new Vector3();
      // Which way to turn to bring the speaker back: the plane's direction in
      // camera space, reduced to its dominant axis.
      function computeAimHint(): AimHint {
        toPlaneLocal.copy(aimTarget()).sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
        const horizontal = Math.atan2(toPlaneLocal.x, -toPlaneLocal.z);
        const vertical = Math.atan2(toPlaneLocal.y, Math.hypot(toPlaneLocal.x, toPlaneLocal.z));
        if (Math.abs(horizontal) >= Math.abs(vertical)) return horizontal > 0 ? "right" : "left";
        return vertical > 0 ? "up" : "down";
      }

      function updateAimGate(nowMs: number) {
        if (!hasPlaced) return;
        const rawAimed = computeAngularOffsetDeg() <= AIM_MAX_OFFSET_DEG;
        if (rawAimed !== pendingAimed) {
          pendingAimed = rawAimed;
          pendingAimedSinceMs = nowMs;
        }
        if (pendingAimed !== isAimed && nowMs - pendingAimedSinceMs >= AIM_DEBOUNCE_MS) {
          isAimed = pendingAimed;
        }
        // Direction hint, refreshed at most 4x a second (React state).
        if (nowMs - lastHintMs >= 250) {
          lastHintMs = nowMs;
          const hint = isAimed ? null : computeAimHint();
          if (hint !== currentHint) {
            currentHint = hint;
            setAimHint(hint);
          }
        }
      }

      let uprightSinceMs: number | null = null;
      const forwardScratch = new Vector3();
      function isHeldUpright(): boolean {
        forwardScratch.set(0, 0, -1).applyQuaternion(camera.quaternion);
        const pitchDeg = MathUtils.radToDeg(Math.asin(MathUtils.clamp(forwardScratch.y, -1, 1)));
        return Math.abs(pitchDeg) <= UPRIGHT_MAX_PITCH_DEG;
      }

      function firstFailingCondition(): PauseReason | null {
        const g = gateInputsRef.current;
        if (!g.isPageVisible) return "page_hidden";
        if (!g.isFocused) return "window_blur";
        if (!g.isPortrait) return "orientation";
        if (!g.isCalibrated) return "not_calibrated";
        if (!isAimed) return "aim_away";
        if (!g.isFaceDetected) return "face_not_detected";
        if (!isLookingAtFaceRef.current) return "gaze_away";
        return null;
      }

      let drtActiveMs = 0;
      let drtLastMs: number | null = null;
      let drtGateOpen = false;
      let drtCompleted = false;
      function updateDrtOnlyGate(nowMs: number) {
        const config = drtOnlyRef.current;
        // No probes (and no baseline time) until the speaker is on screen.
        if (!config || drtCompleted || !hasPlaced) return;
        const reason = firstFailingCondition();
        if (reason !== currentReason) {
          currentReason = reason;
          setPauseReason(reason);
        }
        const open = reason === null;
        if (open !== drtGateOpen) {
          drtGateOpen = open;
          setIsDrtGateOpen(open);
        }
        if (open && drtLastMs !== null) drtActiveMs += nowMs - drtLastMs;
        drtLastMs = nowMs;
        if (drtActiveMs >= config.activeMs) {
          drtCompleted = true;
          setIsDrtDone(true);
          setPauseReason(null);
          config.onComplete();
        }
      }

      function updatePlaybackGate(nowMs: number) {
        if (drtOnlyRef.current) {
          updateDrtOnlyGate(nowMs);
          return;
        }
        // Nothing plays until the speaker has actually been placed in view.
        if (!stimulusVideo || !allowPlaybackRef.current || stimulusVideo.ended || !hasPlaced) return;
        const reason = firstFailingCondition();
        const shouldPlay = reason === null;
        if (shouldPlay && lastFrameMs !== null) trackerRef.current?.recordPlayingFrame(nowMs - lastFrameMs);
        lastFrameMs = nowMs;
        if (shouldPlay && nowMs - lastActivityReportMs >= 2000) {
          lastActivityReportMs = nowMs;
          onActivityRef.current?.();
        }

        if (reason !== currentReason) {
          currentReason = reason;
          setPauseReason(reason);
          // Pause time only counts once the clip has started - the wait for
          // the participant to first aim/look at the speaker isn't an
          // interruption of exposure.
          if (hasEverPlayed && reason !== null) {
            trackerRef.current?.startPause(reason, nowMs);
            logPlayback("pause", reason);
          }
        }

        if (shouldPlay !== wasPlaying) {
          wasPlaying = shouldPlay;
          if (shouldPlay) {
            trackerRef.current?.endPause(nowMs);
            hasEverPlayed = true;
            logPlayback("play");
            stimulusVideo.play().catch(() => {});
          } else {
            stimulusVideo.pause();
          }
        } else if (shouldPlay && stimulusVideo.paused && nowMs - lastStuckRecoveryMs >= STUCK_RECOVERY_INTERVAL_MS) {
          lastStuckRecoveryMs = nowMs;
          logPlayback("stuck_recovery");
          stimulusVideo.play().catch(() => {});
        }
      }

      function animate() {
        controls.update();
        if (!hasPlaced && controls.hasSample) {
          if (!isHeldUpright()) {
            uprightSinceMs = null;
          } else {
            uprightSinceMs ??= performance.now();
            if (performance.now() - uprightSinceMs >= UPRIGHT_HOLD_MS) {
              placePlane();
              applyFillScreenSize();
              hasPlaced = true;
              setIsWaitingForUpright(false);
              onAvatarPlacedRef.current?.();
            }
          }
        }
        maybeSampleOrientation();
        const nowMs = performance.now();
        updateAimGate(nowMs);
        updatePlaybackGate(nowMs);
        renderer?.render(scene, camera);
        animationFrameId = requestAnimationFrame(animate);
      }
      animate();

      setIsReady(true);

      // TEMPORARY diagnostic - tap the AR view to read back the actual
      // GPU-rendered RGBA at that point, plus what the shader's own math
      // would derive from it (greenDominance, luminance, alpha). Remove
      // alongside the rest of this debug block once resolved.
      const gl = renderer.getContext();
      const handleTap = (event: PointerEvent) => {
        if (!renderer) return;
        const rect = canvas.getBoundingClientRect();
        const xCss = event.clientX - rect.left;
        const yCssTopLeft = event.clientY - rect.top;
        const xBuf = Math.floor((xCss / rect.width) * canvas.width);
        const yBufTopLeft = Math.floor((yCssTopLeft / rect.height) * canvas.height);
        const yBufGl = canvas.height - 1 - yBufTopLeft; // readPixels origin is bottom-left

        const pixel = new Uint8Array(4);
        gl.readPixels(xBuf, yBufGl, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const [r, g, b, a] = pixel;
        const rf = r / 255;
        const gf = g / 255;
        const bf = b / 255;
        const greenDominance = gf - Math.max(rf, bf);
        const luminance = Math.max(rf, gf, bf);
        setTapInfo(
          `tap(${xCss.toFixed(0)},${yCssTopLeft.toFixed(0)}) buf(${xBuf},${yBufGl}) -> ` +
            `RGBA(${r},${g},${b},${a}) greenDom=${greenDominance.toFixed(3)} lum=${luminance.toFixed(3)}`
        );
      };
      canvas.addEventListener("pointerdown", handleTap);

      cleanupInner = () => {
        window.removeEventListener("resize", handleResize);
        canvas.removeEventListener("pointerdown", handleTap);
        cancelAnimationFrame(animationFrameId);
        flushOrientationBatch();
        controls.disconnect();
        geometry.dispose();
        chromaKeyMaterial.dispose();
        plainMaterial.dispose();
        videoTexture.dispose();
        renderer?.dispose();
        debugMaterialsRef.current = null;
      };
    }

    setup();

    return () => {
      cancelled = true;
      cleanupInner?.();
      cameraStream?.getTracks().forEach((track) => track.stop());
      stimulusVideo?.pause();
    };
  }, [videoSrc, trialId, onError, faceZoom]);

  useEffect(() => {
    const materials = debugMaterialsRef.current;
    if (!materials) return;
    materials.plane.material = chromaKeyEnabled ? materials.chromaKeyMaterial : materials.plainMaterial;
  }, [chromaKeyEnabled]);

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#000" }}>
      <video
        ref={cameraVideoRef}
        playsInline
        muted
        autoPlay
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
        }}
      />
      <canvas
        ref={canvasRef}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      />
      {!isReady && (
        <div
          role="status"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ddd",
            fontSize: 16,
          }}
        >
          Starting the camera...
        </div>
      )}
      {(() => {
        const scope: ProbeScope | null = probeScope ?? (trialId ? { block: "trial", trialId } : null);
        if (!scope) return null;
        const active = drtOnly ? isDrtGateOpen && !isDrtDone : isStimulusPlaying;
        return <DualTaskProbe scope={scope} active={active} tracker={tracker} />;
      })()}
      {isReady && isWaitingForUpright && (
        <div
          role="status"
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            top: "35%",
            background: "rgba(13,13,20,0.9)",
            color: "#fff",
            padding: 20,
            borderRadius: 8,
            textAlign: "center",
            zIndex: 20,
          }}
        >
          <p style={{ margin: 0, fontSize: 18, fontWeight: "bold" }}>Hold your phone upright in front of you</p>
          <p style={{ margin: "8px 0 0", fontSize: 15 }}>
            At about eye level, like taking a photo of someone across the room. The speaker will appear on your screen.
          </p>
        </div>
      )}
      {/* Outside playback (calibration) there's no pause reason, but the
          participant still needs telling which way the speaker went. */}
      {!pauseReason && aimHint && !allowPlayback && !drtOnly && !isWaitingForUpright && (
        <div
          role="status"
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            top: "calc(16px + env(safe-area-inset-top))",
            background: "rgba(13,13,20,0.9)",
            color: "#fff2a6",
            padding: 16,
            borderRadius: 8,
            textAlign: "center",
            zIndex: 20,
          }}
        >
          <p style={{ margin: 0, fontSize: 18, fontWeight: "bold" }}>Point your phone back at the speaker.</p>
          <p style={{ margin: "8px 0 0", fontSize: 20 }}>{AIM_HINT_TEXT[aimHint]}</p>
        </div>
      )}
      {pauseReason && (
        <div
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            top: "calc(16px + env(safe-area-inset-top))",
            background: "rgba(13,13,20,0.9)",
            color: "#fff2a6",
            padding: 16,
            borderRadius: 8,
            textAlign: "center",
            zIndex: 20,
          }}
        >
          <p style={{ margin: 0, fontSize: 18, fontWeight: "bold" }}>{PAUSE_MESSAGES[pauseReason]}</p>
          {pauseReason === "aim_away" && (
            <>
              {aimHint && <p style={{ margin: "8px 0 0", fontSize: 20 }}>{AIM_HINT_TEXT[aimHint]}</p>}
              <p style={{ margin: "8px 0 0", fontSize: 14, color: "#d9cc80" }}>
                Can&apos;t find them? Hold the phone upright in front of you and tap &ldquo;Bring the speaker back&rdquo;
                below.
              </p>
            </>
          )}
        </div>
      )}
      {isReady && (
        <>
          {/* Recenter re-places the avatar - a change in viewing conditions -
              so participants only get it during calibration or while playback is
              paused (it's how they recover from aim_away), never mid-playback. Every press is
              counted in the trial summary and logged as a session event. */}
          {/* Participant-facing control, NOT gated behind researcher mode -
              matches Unity's DebugOverlayMarker convention (participant-
              facing UI is always visible; only diagnostic tooling below is
              gated). Safe-area aware so it doesn't clip under a gesture-nav
              bar. */}
          {!isWaitingForUpright && ((!allowPlayback && !drtOnly) || pauseReason !== null || isResearcherMode) && (
          <button
            type="button"
            onClick={() => recenterRef.current()}
            style={{
              position: "absolute",
              bottom: "calc(24px + env(safe-area-inset-bottom))",
              left: "50%",
              transform: "translateX(-50%)",
              whiteSpace: "nowrap",
              zIndex: 21,
            }}
          >
            Bring the speaker back in front of me
          </button>
          )}
          {isDebugVisible && (
            <>
              {/* TEMPORARY diagnostic control - see plainMaterial's comment
                  above. Remove once the rendering defect is isolated/fixed. */}
              <button
                type="button"
                onClick={() => setChromaKeyEnabled((prev) => !prev)}
                style={{
                  position: "absolute",
                  bottom: "calc(80px + env(safe-area-inset-bottom))",
                  right: "calc(8px + env(safe-area-inset-right))",
                }}
              >
                Debug: chroma-key {chromaKeyEnabled ? "ON" : "OFF"}
              </button>
              {/* TEMPORARY diagnostic readout - tap the AR view to populate. */}
              {tapInfo && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(8px + env(safe-area-inset-top))",
                    left: 8,
                    right: 8,
                    background: "rgba(0,0,0,0.75)",
                    color: "#0f0",
                    fontFamily: "monospace",
                    fontSize: 12,
                    padding: 8,
                    borderRadius: 4,
                    wordBreak: "break-all",
                  }}
                >
                  {tapInfo}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
