// How large the speaker appears on screen (exploration, 2026-10-12).
//
// Why: front-camera gaze tracking in a browser is accurate to roughly 2-5
// deg, but at the default framing the speaker's eyes and mouth are only
// ~2-3 deg apart on screen, too close to tell "looking at the lips" from
// "looking at the eyes" reliably. Zooming in on the face spreads them
// further apart.
//
// Limit: in portrait the screen is narrow, so the face can only grow ~1.5x
// before the cheeks reach the screen edges (measured on the real clips:
// face ~18% of the frame width, eyes at 24% and mouth at 41% of the frame
// height).
//
// faceZoom 1 = original head-and-shoulders framing. 1.5 chosen by the
// researcher (2026-10-12) after comparing 1 / 1.5 / 2 on device: face
// centred, ears just inside the screen, eyes-mouth ~1.4x further apart.
// Researchers can preview other values with ?researcher=1&faceZoom=2.
// 2026-10-14: reduced to 1.4, then 1.3, at the researcher's request after
// on-device testing (more of the head and shoulders in view).
export const PRESENTATION = {
  faceZoom: 1.3,
  // Point midway between the eyes and mouth, as a fraction of the video
  // frame height from the top. When zoomed, this point is centred on screen
  // and is what the "pointed at the speaker" (aim) check measures to.
  faceCenterY: 0.325,
  maxFaceZoom: 2,
} as const;

// The zoom to use for this session: the configured value, or a researcher
// override from the URL (clamped to a sane range).
export function resolveFaceZoom(): number {
  if (typeof window === "undefined") return PRESENTATION.faceZoom;
  const params = new URLSearchParams(window.location.search);
  const override = Number(params.get("faceZoom"));
  if (params.get("researcher") === "1" && Number.isFinite(override) && override >= 1) {
    return Math.min(override, PRESENTATION.maxFaceZoom);
  }
  return PRESENTATION.faceZoom;
}

// Whether the front-camera gaze signal can pause the video (final review,
// 2026-10-12; TECHNICAL_DECISIONS §27). false = gaze and face detection are
// recorded but never pause playback, so every participant - full mode
// (Android) or pointing mode (iPhone) - watches under the same playback
// rules: aim, visibility, focus and orientation. Browser gaze is too coarse
// (~2-5 deg) to justify interrupting the clip on it, and pausing only some
// participants made exposure and trial exclusions differ by device.
export const GAZE_PAUSES_PLAYBACK = false;

// Front camera (gaze tracking) switched off for everyone (researcher's
// decision, 2026-10-14; TECHNICAL_DECISIONS §28): every phone runs the same
// back-camera-only "pointing" mode, so all participants get an identical
// procedure (one camera prompt, no calibration). The full-mode code stays in
// place; set true to bring it back.
export const FRONT_CAMERA_ENABLED = false;
