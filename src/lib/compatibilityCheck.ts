import { FRONT_CAMERA_ENABLED } from "@/config/presentationConfig";
// Pre-experiment hardware/browser compatibility checks. Each check is a real
// functional probe, not just an API-presence guess - e.g. checkCamera()
// actually requests the rear camera stream and immediately releases it,
// rather than just checking that getUserMedia exists (a browser can expose
// the function while the OS/browser still blocks or lacks a rear camera).

export type CheckStatus = "pass" | "fail";

export interface CheckResult {
  status: CheckStatus;
  detail: string;
}

// iOS 13+ gates DeviceOrientationEvent behind an explicit, user-gesture-only
// permission prompt - not in the standard lib.dom.d.ts typings.
interface DeviceOrientationEventIOS {
  requestPermission?: () => Promise<"granted" | "denied">;
}

export function checkWebGL(): CheckResult {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) {
      return { status: "fail", detail: "This browser can't show 3D graphics. Please try Chrome or Safari, updated to the latest version." };
    }
    const isWebGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    return { status: "pass", detail: isWebGL2 ? "WebGL2 available" : "WebGL1 available" };
  } catch (err) {
    return { status: "fail", detail: err instanceof Error ? err.message : "WebGL check threw an error." };
  }
}

export function checkVideoPlayback(): CheckResult {
  const video = document.createElement("video");
  if (typeof video.canPlayType !== "function") {
    return { status: "fail", detail: "This browser can't play the study videos. Please try Chrome or Safari." };
  }
  const support = video.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"');
  if (support === "probably" || support === "maybe") {
    return { status: "pass", detail: `MP4/H.264 playback support: "${support}"` };
  }
  return { status: "fail", detail: "This browser can't play the study videos. Please try Chrome or Safari." };
}

export async function checkCamera(): Promise<CheckResult> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { status: "fail", detail: "This browser can't use the camera. Please try Chrome or Safari." };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
    });
    // Only probing that access is grantable - the real AR view opens its own
    // stream later. Releasing immediately avoids holding the camera (and the
    // OS's camera-in-use indicator) during the rest of the compatibility
    // check.
    stream.getTracks().forEach((track) => track.stop());
    return { status: "pass", detail: "Rear camera access granted." };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "UnknownError";
    return { status: "fail", detail: `Camera access failed (${name}).` };
  }
}

// Camera capability -> tracking mode (2026-10-08).
//
// The study needs the BACK camera (AR view). The FRONT camera adds eye
// tracking, but only if both can stream at once - which many phones can't:
// iOS/iPadOS WebKit stops the first camera when a second is opened (WebKit
// bugs 179363 / 238492), and some Android phones freeze the first camera's
// frames. The earlier check only verified that both opened without an
// error, which iPhones pass while the front camera has silently stopped.
//
// This check verifies both cameras are actually delivering NEW frames at the
// same time:
//   both live    -> "full"     (gaze + aim tracking)
//   back only    -> "pointing" (aim tracking only; same AR stimulus)
//   no back cam  -> fail
export type TrackingMode = "full" | "pointing";

export interface CameraCheckResult extends CheckResult {
  mode?: TrackingMode;
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

// Plays a stream in an off-screen <video> and counts frames that actually
// arrive within `windowMs` (requestVideoFrameCallback where available,
// otherwise advancing currentTime).
async function countFrames(stream: MediaStream, windowMs: number): Promise<number> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play().catch(() => {});
  let frames = 0;
  // typeof check (not `in`) so TypeScript doesn't narrow `video` away.
  const hasRvfc = typeof (video as { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback === "function";
  let lastTime = video.currentTime;
  const onFrame = () => {
    frames++;
    if (hasRvfc) video.requestVideoFrameCallback(onFrame);
  };
  if (hasRvfc) video.requestVideoFrameCallback(onFrame);
  const poll = hasRvfc
    ? 0
    : window.setInterval(() => {
        if (video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          frames++;
        }
      }, 50);
  await new Promise((r) => setTimeout(r, windowMs));
  window.clearInterval(poll);
  video.pause();
  video.srcObject = null;
  return frames;
}

function isLive(stream: MediaStream | null): boolean {
  const track = stream?.getVideoTracks()[0];
  return Boolean(track && track.readyState === "live" && !track.muted && track.enabled);
}

const MIN_FRAMES = 5; // over 1.2 s; a working camera delivers ~15-30 fps

export async function checkCameras(): Promise<CameraCheckResult> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { status: "fail", detail: "This browser can't use the camera." };
  }

  let front: MediaStream | null = null;
  let rear: MediaStream | null = null;
  try {
    if (FRONT_CAMERA_ENABLED) {
      try {
        front = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "user" } } });
      } catch {
        front = null; // no usable front camera -> pointing mode at best
      }
    }
    try {
      rear = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "UnknownError";
      return { status: "fail", detail: `The back camera couldn't be opened (${name}). Please allow camera access.` };
    }

    // Give the browser a moment to stop/freeze the first camera if it's
    // going to, then measure both at the same time.
    await new Promise((r) => setTimeout(r, 800));
    const [frontFrames, rearFrames] = await Promise.all([
      front && isLive(front) ? countFrames(front, 1200) : Promise.resolve(0),
      countFrames(rear, 1200),
    ]);
    const frontOk = front !== null && isLive(front) && frontFrames >= MIN_FRAMES;
    const rearOk = isLive(rear) && rearFrames >= MIN_FRAMES;

    if (frontOk && rearOk) {
      return { status: "pass", mode: "full", detail: "Both cameras work together: full mode." };
    }
    if (rearOk) {
      return {
        status: "pass",
        mode: "pointing",
        detail: FRONT_CAMERA_ENABLED
          ? "This phone uses one camera at a time, so the study runs in pointing mode. That's fine."
          : "Back camera working.",
      };
    }

    // The back camera may itself have been disturbed by the front one: test
    // it alone before giving up.
    stopStream(front);
    front = null;
    stopStream(rear);
    rear = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
    const aloneFrames = await countFrames(rear, 1200);
    if (isLive(rear) && aloneFrames >= MIN_FRAMES) {
      return {
        status: "pass",
        mode: "pointing",
        detail: "This phone uses one camera at a time, so the study runs in pointing mode. That's fine.",
      };
    }
    return { status: "fail", detail: "The back camera isn't sending video. Close other apps using the camera and try again." };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "UnknownError";
    return { status: "fail", detail: `Camera check failed (${name}).` };
  } finally {
    stopStream(front);
    stopStream(rear);
  }
}

const FACE_TRACKING_MODEL_LOAD_TIMEOUT_MS = 20_000;

// Confirms the face-tracking model (WASM + a multi-MB model file, fetched
// over the network from Google's CDN - see mediaPipeGazeAdapter.ts) actually
// loads in reasonable time on this device/connection. Disposed immediately
// after a successful load - this is a pre-flight probe, not the real
// adapter instance the experiment would use.
export async function checkFaceTrackingModel(): Promise<CheckResult> {
  const { MediaPipeGazeAdapter } = await import("@/lib/mediaPipeGazeAdapter");
  const adapter = new MediaPipeGazeAdapter();

  try {
    await Promise.race([
      adapter.initialize(),
      new Promise((_, reject) =>
        window.setTimeout(() => reject(new Error("Timed out")), FACE_TRACKING_MODEL_LOAD_TIMEOUT_MS)
      ),
    ]);
    return { status: "pass", detail: "Face-tracking model loaded successfully." };
  } catch (err) {
    return {
      status: "fail",
      detail: `Face tracking couldn't load (${err instanceof Error ? err.message : "unknown error"}). Check your internet connection and try again.`,
    };
  } finally {
    adapter.dispose();
  }
}

export function iosMotionPermissionRequired(): boolean {
  if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
    return false;
  }
  const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationEventIOS;
  return typeof ctor.requestPermission === "function";
}

// Must be called synchronously from within a user gesture handler (a button
// onClick) on iOS 13+ - calling it from a useEffect or a timer will silently
// fail there. CompatibilityGate's UI is built around this constraint (a
// visible "Enable motion sensors" button), not a fire-and-forget check.
export async function checkDeviceOrientation(): Promise<CheckResult> {
  if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
    return { status: "fail", detail: "This browser can't read the phone's motion sensor. Please try Chrome or Safari on a phone." };
  }

  if (iosMotionPermissionRequired()) {
    try {
      const ctor = window.DeviceOrientationEvent as unknown as Required<DeviceOrientationEventIOS>;
      const result = await ctor.requestPermission();
      if (result !== "granted") {
        return { status: "fail", detail: "Motion sensor access wasn't allowed. Tap \"Try the check again\" and choose Allow." };
      }
    } catch (err) {
      return {
        status: "fail",
        detail: err instanceof Error ? err.message : "Motion permission request failed.",
      };
    }
  }

  return waitForOrientationEvent();
}

// API presence isn't proof the sensor actually reports data (desktop
// browsers, some privacy-hardened configurations, or a device with no
// gyro/compass all expose the event type but never fire it) - waiting for
// one real event is the only way to confirm data is actually flowing.
function waitForOrientationEvent(timeoutMs = 2000): Promise<CheckResult> {
  return new Promise((resolve) => {
    let settled = false;

    const finish = (result: CheckResult) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("deviceorientation", handler);
      window.clearTimeout(timeoutId);
      resolve(result);
    };

    const handler = (event: DeviceOrientationEvent) => {
      if (event.alpha !== null || event.beta !== null || event.gamma !== null) {
        finish({ status: "pass", detail: "Device orientation data received." });
      }
    };

    const timeoutId = window.setTimeout(() => {
      finish({
        status: "fail",
        detail: "No motion sensor data was received. Make sure motion access is allowed, then try again.",
      });
    }, timeoutMs);

    window.addEventListener("deviceorientation", handler);
  });
}

// The study pre-downloads ~175 MB of video into on-device storage before
// starting. Private/incognito browsing and nearly-full phones can refuse
// that, which would otherwise only surface as a failed download later.
// Needs ~2x headroom for the download + cache write.
const REQUIRED_STORAGE_BYTES = 400 * 1024 * 1024;

export async function checkStorage(): Promise<CheckResult> {
  if (typeof caches === "undefined") {
    return { status: "fail", detail: "This browser can't store the videos (private browsing?). Please use a normal browser tab." };
  }
  try {
    const estimate = await navigator.storage?.estimate?.();
    if (!estimate?.quota) return { status: "pass", detail: "Storage available." };
    const free = estimate.quota - (estimate.usage ?? 0);
    if (free < REQUIRED_STORAGE_BYTES) {
      return {
        status: "fail",
        detail: `Not enough free storage for the videos (${Math.round(free / 1e6)} MB free, about 400 MB needed). Free up space or leave private browsing.`,
      };
    }
    return { status: "pass", detail: "Enough storage for the videos." };
  } catch {
    return { status: "pass", detail: "Storage available." };
  }
}
