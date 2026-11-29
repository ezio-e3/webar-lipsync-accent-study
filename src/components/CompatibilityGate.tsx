"use client";

import { useEffect, useState } from "react";
import { useResearcherMode } from "@/lib/debugVisibilityContext";
import { FRONT_CAMERA_ENABLED } from "@/config/presentationConfig";
import {
  checkDeviceOrientation,
  checkCameras,
  type TrackingMode,
  checkStorage,
  checkFaceTrackingModel,
  checkVideoPlayback,
  checkWebGL,
  type CheckResult,
} from "@/lib/compatibilityCheck";

type GateStatus = "unchecked" | "checking" | CheckResult["status"];

interface GateState {
  webgl: GateStatus;
  webglDetail?: string;
  videoPlayback: GateStatus;
  videoPlaybackDetail?: string;
  // "Camera": the back camera is required; front+back together selects full
  // mode, back only selects pointing mode (checkCameras). Earlier note:
  // just the rear camera alone - required because the front-camera gaze-
  // tracking feature must coexist with the rear-camera AR view. A device
  // that can only do one camera at a time is not usable for this
  // experiment, so this check enforces that up front rather than letting
  // someone get partway through a session before it becomes a problem.
  camera: GateStatus;
  cameraDetail?: string;
  deviceOrientation: GateStatus;
  deviceOrientationDetail?: string;
  faceTrackingModel: GateStatus;
  faceTrackingModelDetail?: string;
  storage: GateStatus;
  storageDetail?: string;
}

export interface CompatibilityGateProps {
  // mode: "full" if front and back cameras stream together (gaze + aim
  // tracking), "pointing" if only one camera at a time (aim tracking only).
  onAllPassed: (mode: TrackingMode) => void;
}

// Blocks progression into the AR view until camera, WebGL, video playback,
// and device-orientation sensors are all confirmed working. Camera and
// device-orientation checks are gated behind an explicit "Run check" button
// tap rather than run automatically on mount: iOS 13+ requires
// DeviceOrientationEvent.requestPermission() to be called from within a
// user-gesture handler, or it silently fails - a useEffect-driven check
// would work on Android and desktop but break specifically on iPhone.
const INITIAL_STATE: GateState = {
  webgl: "unchecked",
  videoPlayback: "unchecked",
  camera: "unchecked",
  deviceOrientation: "unchecked",
  faceTrackingModel: "unchecked",
  storage: "unchecked",
};

export function CompatibilityGate({ onAllPassed }: CompatibilityGateProps) {
  const [state, setState] = useState<GateState>(INITIAL_STATE);
  const [attemptCount, setAttemptCount] = useState(0);
  const [mode, setMode] = useState<TrackingMode>("full");

  // WebGL and video playback need no permission/gesture, but DO need
  // document/canvas APIs unavailable during Next.js's server-side prerender
  // pass - a lazy useState initializer runs during that pass too (unlike an
  // effect, which never runs server-side) and crashes the build with
  // "document is not defined". An effect is the correct tool here: this is
  // synchronizing component state with an external system (the browser's
  // actual capabilities) on mount, one of the two cases React's own
  // set-state-in-effect guidance calls out as legitimate - not derivable
  // during render at all in an SSR context, so there's no "just compute it
  // inline" alternative.
  useEffect(() => {
    const webgl = checkWebGL();
    const videoPlayback = checkVideoPlayback();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((prev) => ({
      ...prev,
      webgl: webgl.status,
      webglDetail: webgl.detail,
      videoPlayback: videoPlayback.status,
      videoPlaybackDetail: videoPlayback.detail,
    }));
  }, []);

  const allPassed =
    state.webgl === "pass" &&
    state.videoPlayback === "pass" &&
    state.camera === "pass" &&
    state.deviceOrientation === "pass" &&
    state.faceTrackingModel === "pass" &&
    state.storage === "pass";

  const runGestureGatedChecks = async () => {
    setAttemptCount((count) => count + 1);
    setState((prev) => ({
      ...prev,
      camera: "checking",
      deviceOrientation: "checking",
      faceTrackingModel: "checking",
      storage: "checking",
    }));

    // Order matters here, not just "sequential vs parallel": iOS Safari
    // requires DeviceOrientationEvent.requestPermission() to run within the
    // user-gesture "activation" context established by this onClick handler
    // - and that context can silently be dropped across intervening async
    // gaps, especially ones involving OTHER permission prompts (camera
    // dialogs). So checkDeviceOrientation() fires FIRST, immediately, before
    // any awaited camera/network work has a chance to consume that gesture
    // context. Camera and the model load run after, sequentially rather than
    // concurrently, since two simultaneous getUserMedia negotiations (or a
    // large model download competing with camera setup) give less reliable
    // pass/fail results than running them one at a time.
    const deviceOrientation = await checkDeviceOrientation();
    const camera = await checkCameras();
    // The face-tracking model is only used in full mode; on a one-camera
    // phone there's nothing to download or check.
    let faceTrackingModel: CheckResult =
      camera.mode === "pointing"
        ? { status: "pass" as const, detail: "Not needed in pointing mode." }
        : await checkFaceTrackingModel();
    let trackingMode = camera.mode;
    // Final review (2026-10-12): face tracking is exploratory, so a phone
    // that can't load the model runs like a one-camera phone instead of
    // being turned away (same rule as repeated calibration failure).
    if (camera.mode === "full" && faceTrackingModel.status === "fail") {
      trackingMode = "pointing";
      faceTrackingModel = { status: "pass", detail: `Continuing without face tracking: ${faceTrackingModel.detail}` };
    }
    if (trackingMode) setMode(trackingMode);
    const storage = await checkStorage();

    setState((prev) => ({
      ...prev,
      camera: camera.status,
      cameraDetail: camera.detail,
      deviceOrientation: deviceOrientation.status,
      deviceOrientationDetail: deviceOrientation.detail,
      faceTrackingModel: faceTrackingModel.status,
      faceTrackingModelDetail: faceTrackingModel.detail,
      storage: storage.status,
      storageDetail: storage.detail,
    }));
  };

  const isChecking = [state.camera, state.deviceOrientation, state.faceTrackingModel, state.storage].includes(
    "checking"
  );

  const gestureChecksFailed =
    attemptCount > 0 &&
    state.camera !== "checking" &&
    (state.camera === "fail" ||
      state.deviceOrientation === "fail" ||
      state.faceTrackingModel === "fail" ||
      state.storage === "fail");

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: 24 }}>
      <h2>Checking your phone</h2>
      <p>
        First we check that your phone can run the study: the {FRONT_CAMERA_ENABLED ? "cameras" : "camera"}, the motion
        sensor, video and 3D graphics, and enough storage. It takes a few seconds. When asked, please tap <strong>Allow</strong>.
      </p>

      <ul style={{ listStyle: "none", padding: 0 }}>
        <CheckRow label="3D graphics" status={state.webgl} detail={state.webglDetail} />
        <CheckRow label="Video playback" status={state.videoPlayback} detail={state.videoPlaybackDetail} />
        <CheckRow label={FRONT_CAMERA_ENABLED ? "Cameras" : "Camera"} status={state.camera} detail={state.cameraDetail} />
        <CheckRow
          label="Motion sensors"
          status={state.deviceOrientation}
          detail={state.deviceOrientationDetail}
        />
        {FRONT_CAMERA_ENABLED && (
          <CheckRow
            label="Face tracking"
            status={state.faceTrackingModel}
            detail={state.faceTrackingModelDetail}
          />
        )}
        <CheckRow label="Storage for the videos" status={state.storage} detail={state.storageDetail} />
      </ul>

      {/* Confirmed live: the previous version auto-called onAllPassed() the
          instant allPassed flipped true, which unmounts this component in
          the SAME render pass - the participant/researcher never actually
          saw the green checkmarks before the screen changed out from under
          them. An explicit Continue button (matching Unity's own pattern of
          showing a result banner and waiting for acknowledgement/a timed
          display rather than instantly cutting away) fixes that. */}
      {allPassed ? (
        <button type="button" onClick={() => onAllPassed(mode)} style={{ marginTop: 12 }}>
          All checks passed - Continue
        </button>
      ) : isChecking ? (
        // While checks run there is no button at all - a "try again" here
        // read as a failure (tester feedback, 2026-10-12).
        <p role="status" style={{ color: "#aaa" }}>
          Checking, please wait...
        </p>
      ) : (
        state.webgl === "pass" &&
        state.videoPlayback === "pass" &&
        (attemptCount === 0 || gestureChecksFailed) && (
          <button type="button" onClick={runGestureGatedChecks} style={{ width: "100%" }}>
            {attemptCount === 0 ? "Start the check" : "Try the check again"}
          </button>
        )
      )}

      {/* Escalating guidance rather than a single static message - a
          permission prompt dismissed once often gets dismissed the same way
          again without a nudge, so each retry surfaces more specific
          instructions than the last, capping out at "you need to go reset
          this in your browser's site settings" once tapping the prompt
          clearly isn't the issue. */}
      {gestureChecksFailed && (
        <p style={{ fontSize: 13, color: "#ff6b6b", marginTop: 12 }}>
          {attemptCount === 1 &&
            "Camera or motion access failed. If you saw a permission prompt, make sure you tapped \"Allow\", then tap \"Try the check again\"."}
          {attemptCount === 2 &&
            "Still failing. Check whether a permission prompt appeared at all - some browsers only ask once per site. Look for a camera/lock icon in the address bar and confirm camera and motion sensors are allowed there, then tap \"Try the check again\"."}
          {attemptCount >= 3 &&
            "Permission was likely denied earlier and won't re-prompt automatically. You'll need to reset it manually: on iPhone, Settings app -> Safari (or Chrome) -> reset this website's permissions; on Android, tap the lock/site-info icon in the address bar -> Permissions -> allow Camera and Motion sensors. Then reload this page."}
        </p>
      )}
    </div>
  );
}

function CheckRow({ label, status, detail }: { label: string; status: GateStatus; detail?: string }) {
  const icon = status === "pass" ? "✅" : status === "fail" ? "❌" : status === "checking" ? "⏳" : "⬜";
  // Participants only need the detail when something failed (it says what
  // to do); pass details ("WebGL2 available") were jargon. All details are
  // still logged with the device check, and researchers see them.
  const isResearcherMode = useResearcherMode();
  const showDetail = detail && (status === "fail" || isResearcherMode);
  return (
    <li style={{ marginBottom: 8 }}>
      {icon} <strong>{label}</strong>
      {showDetail && <div style={{ fontSize: 12, color: "#888", marginLeft: 24 }}>{detail}</div>}
    </li>
  );
}
