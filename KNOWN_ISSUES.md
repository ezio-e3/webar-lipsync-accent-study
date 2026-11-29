# Known issues

## Chroma-key: dark patch near left ear/hairline (unresolved)

**Symptom**: with chroma-key ON in `WebARView`, a small region on the
character's right cheek/ear (viewer's left) renders as an opaque black
patch instead of the correct skin/hair/shadow detail. Confirmed via
`Debug: chroma-key OFF` toggle that the plain (un-keyed) video shows no
defect there, and via the tap-to-inspect readout that the affected pixel
reads `RGBA(0,0,0,255)` - fully **opaque**, not a transparency/keying miss.

**Also present in the paused Unity prototype**, in the same region, as a
different-looking artifact: a visible green fringe running down the same
part of the cheek (see the three Unity screenshots shared 2026-09-24 in the
conversation with the diagnostic overlay on - most visible in the one
labeled with `Diagnostics`/`AR Debug Overlay` panels). So this is not
"Unity handles it perfectly and the web doesn't" - both platforms struggle
with this exact region of the source clip, just with different visible
failure modes (green tint vs. solid black).

### What's been ruled out
- **Shader math itself**: hand-traced the exact GLSL algorithm against the
  tapped pixel's raw value `(0,0,0)` and it produces exactly the observed
  output. The shader is doing the mathematically "correct" thing for a
  genuinely near-zero input - there's no bug in `chromaKeyMaterial.ts`'s
  logic per se.
- **Video content across the whole timeline**: simulated the full
  algorithm in Python against 66 frames sampled across the entire 32s clip
  (ffmpeg software decode) - never reproduced the defect. This means
  ffmpeg's software decode of this file does NOT produce the same
  near-zero values the browser's hardware decode produces at this exact
  spot - the two decodes disagree specifically in this shadow region.
- **Serialized Unity overrides**: `ArAvatarDisplay` is added purely via
  `BootstrapManager.cs`'s `AddComponent<ArAvatarDisplay>()` - never placed
  in a `.unity` scene or `.prefab` - so there's no Inspector-tuned
  threshold/smoothing/spillSuppression different from the C# field
  defaults already ported into `chromaKeyMaterial.ts`. The ported values
  are confirmed correct.
- Desktop Playwright (both headless and headed Chromium) could not be
  gotten to decode real video frames into a WebGL texture at all in this
  environment (always rendered solid black even with chroma-key OFF) - not
  usable as a ground-truth reproduction of the mobile bug.

### Fixes applied along the way (all kept - independently correct even
though none of them was THE fix for this specific issue)
1. `videoTexture.colorSpace = NoColorSpace` (was `SRGBColorSpace`, which
   caused WebGL to auto-linearize every texture sample in hardware).
2. `precision: "highp"` explicitly set on the `ShaderMaterial`.
3. A luminance guard (`minLuminance`/`minLuminanceSmoothing` uniforms) so
   very dark pixels can't be false-positive keyed regardless of borderline
   green-channel readings.
4. Premultiplied-alpha output (`color.rgb *= color.a`) to match
   `WebGLRenderer`'s default `premultipliedAlpha: true` drawing buffer.

### Current leading hypothesis
The browser's hardware video decoder crushes this specific dark/shadowed
region further toward pure black than either ffmpeg's software decode or
Unity's URP rendering pipeline does (Unity likely applies its own default
tonemapping/color grading pass that keeps enough residual color/luminance
in the shadow for the chroma-key shader to still detect - and imperfectly
despill - the green spill tint there, hence Unity's fringe). By the time a
pixel reaches `(0,0,0)` with zero color information left, no chroma-key
shader on any platform can distinguish "black shadow" from "black shadow
with green spill in it" - there's nothing left to key on.

### Mitigation attempted (2026-09-24, did not fully resolve)
Re-encoded the placeholder video (`public/videos/*.mp4`, all 4 files are
copies of the same source) with an `ffmpeg curves` shadow-lift
(`curves=all=0/0.12 0.35/0.38 1/1`), raising near-black source values
before they ever reach the browser's decoder, and bumped
`VIDEO_CACHE_NAME` in `src/lib/videoPreload.ts` to `v2` so
`AssetPreloader` doesn't keep serving the old cached file. Tested on
device: **the black patch is still present.** Meaning either the lift
wasn't strong enough, or the crushing is happening downstream of the
source file (in the browser's own decode/color pipeline), not upstream in
the file's own pixel values as hypothesized.

### Debug tooling left in place (intentionally, for whoever picks this up)
- `src/components/WebARView.tsx`: a "Debug: chroma-key ON/OFF" toggle
  button (swaps to a plain `MeshBasicMaterial` with zero shader math) and a
  tap-to-inspect readout (reads back the actual GPU-rendered RGBA at a
  tapped screen coordinate via `gl.readPixels`, with
  `preserveDrawingBuffer: true` on the renderer to support it). All marked
  `TEMPORARY diagnostic` in comments - safe and easy to strip out once this
  is resolved, but useful for continuing the investigation without
  rebuilding the harness from scratch.
- `src/app/debug-chroma/page.tsx`: an isolated (no camera/no device
  orientation) harness for testing the chroma-key material against a
  freeze-framed video and a plain CSS background, with `?bg=`, `?keyed=`,
  `?t=` query params. Was built for headless/headed Playwright testing,
  which turned out not to be viable in this environment (see above) - may
  still be useful for manual desktop-browser testing (a real, non-headless,
  non-automated desktop Chrome tab loading this page might succeed where
  Playwright's controlled Chromium didn't).

### Suggested next steps
1. Get an actual raw YUV frame dump from the phone itself, if possible
   (e.g., via `ImageCapture`/`ImageBitmap` from the camera-passthrough
   `<video>` element as a sanity check on decode behavior on that specific
   hardware, or an native-side dump if this ever gets wrapped in a WebView
   shell) - the goal is ground-truth pixel data from the ACTUAL failing
   decode pipeline, not a proxy (ffmpeg, desktop Chromium) that doesn't
   reproduce it.
2. Try forcing software video decode in Chrome via
   `chrome://flags/#disable-accelerated-video-decode` on the test device,
   to check whether this is specifically a hardware-decoder (MediaCodec)
   quirk on this phone vs. a universal browser behavior.
3. Consider whether this is worth chasing further at all once real
   per-condition video renders replace this placeholder clip - the
   underlying trigger (a shadow region sitting right at the edge of green-
   screen coverage) may simply not exist in properly-lit real footage.
