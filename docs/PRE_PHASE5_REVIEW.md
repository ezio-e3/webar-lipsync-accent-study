# Pre-Phase-5 review: WebAR experiment

Date: 2026-10-04. Scope: (1) parity with the Unity prototype, (2) robustness
and consistency of test conditions across people and devices, (3) attention
and flow validation plus a literature check of the dual-task probe,
(4) pre-session rules for notifications and environment.
Sources cited here are listed in [LITERATURE_REGISTER.md](LITERATURE_REGISTER.md).

Severity: **Critical** = threatens validity of the main result ·
**High** = weakens a claim of standardised conditions ·
**Medium** = data quality/robustness · **Low** = polish.

---

## 0. Fixed during this review

| Issue | Fix |
|---|---|
| Avatar invisible during calibration: `VideoTexture` only uploads on `requestVideoFrameCallback`, which is registered *after* the play/pause prime, so a paused video never uploads a frame | Force one upload of the paused frame, and mute the prime so autoplay policy can't reject it (`WebARView.tsx`). Confirmed on device |
| **State machine never told the trial count.** `totalTrials` stayed at 1, so after trial 1 every `startTrial()` was refused. The UI advanced anyway, but `experiment_state_log` had **no transitions for trials 2–8** | `configureTotalTrials(conditionOrder.length)` on registration (`experiment/page.tsx`) |
| **Calibration could falsely pass.** If the face wasn't tracked during one reference window, that baseline became `(0,0)`. Paired with a real baseline (~0.5,0.5), the "separation" was huge, so calibration PASSED. Unity fails this case explicitly | No-sample windows now return `null` → calibration fails (`useGazeTracking.ts`) |
| Phone testing broke whenever the Mac's IP changed | `allowedDevOrigins` derived from the current LAN IPs (`next.config.ts`) |

---

## 1. Unity parity: what Unity has that the web app doesn't

| # | Unity feature | Web status | Severity |
|---|---|---|---|
| 1.1 | **Per-trial gaze dwell summary**: Lips/Eyes/OtherFace/Away seconds and % per trial, written to a trial-summary CSV (`LoggingService.LogTrialGazeDwellSummary`) | Engine computes it (`getDwellSummary`) but **nothing logs it, and `resetDwell()` is never called per trial**. Lost entirely | **High** |
| 1.2 | **Continuous gaze sample log** (~30 Hz: x, y, confidence, isLookingAtFace, isGazeCompliant, region, calibrationApplied) | None. Only device orientation is logged | **High** |
| 1.3 | **Calibration result logging** (pass/fail, both baselines, separation, sample counts) | None. Calibration retries and quality are invisible in the data | **High** |
| 1.4 | Stuck-playback recovery: gate says "playing" but the player isn't → retry every 1 s (`MaybeRecoverStuckPlayback`) | Missing. A stalled `<video>` would silently freeze a trial | Medium |
| 1.5 | Playback gate also requires `HasCalibrated` | Enforced only by screen flow. Fine today, fragile if flow changes | Low |
| 1.6 | 6-frame stable-streak debounce on the playback gate | Deliberately dropped (the engine already debounces 0.5 s). OK, documented | — |
| 1.7 | Subsystem init status logging (`LogSystemStatus`) and the researcher gaze gauge (LIPS/EYES/CHIN overlay) | Missing. Low value for data, useful for piloting | Low |
| 1.8 | `GazeTelemetryTransmitter` (gaze direction + camera pose payload every frame) | Not needed: a WebRTC-streaming remnant. Covered by 1.2 + orientation logs | — |

Gaps **Unity also had** (not reasons to port, but still gaps): trial end not tied to
video end; quiz correct answer always option A; `TrialPaused` state never used.
All are covered below.

---

## 2. Critical review: are test conditions standardised and checked?

### 2.1 Stimulus exposure is not controlled (Critical)
- "Complete Exercise" is tappable **from the first second** of the trial. A
  participant can skip most of the clip, and nothing records how much they
  actually watched.
- No playback events are logged (play / pause + reason / waiting / stalled /
  ended), so total watched time and pause time per trial can't be reconstructed.
- **Fix:** show the button only after the `ended` event; log every playback
  event with `performance.now()` timestamps; store `watched_ms`,
  `paused_ms_by_reason` and `clip_duration_ms` per trial.

### 2.2 Content confound (Critical, but placeholder-dependent)
- All 4 condition cells currently use **topic T1**, and the 4 placeholder MP4s
  are byte-identical (same 32.9 s file). Every participant would see the same
  content 8 times and answer the **same 5 quiz questions** 8 times, so
  comprehension would hit a ceiling and learning effects would swamp the
  manipulation.
- Quiz correct answer is **always option 1**: a position bias that is
  guessable after one trial.
- **Fix when real stimuli exist:** ≥4 topics with matched length, difficulty and
  word rate; counterbalance topic × condition (a second Latin square), so each
  topic appears in each condition across participants; one question set per
  topic; shuffle option order per presentation and log the shown order.
- **Design question for you:** the 2nd repetition of the same clip is meant to
  measure adaptation. Comprehension on repetition 2 is then partly memory.
  Consider analysing comprehension on repetition 1 only and using the probe RT
  and TLX across both.

### 2.3 Face-tracking model is not pinned (High)
- Model URL is `.../face_landmarker/float16/latest/...` on Google storage, and
  WASM comes from jsDelivr. "latest" can change **between participants**,
  silently changing the gaze measure, and it adds a network dependency
  mid-session.
- **Fix:** self-host the exact `.task` model file and WASM under `/public`,
  record a hash of the model in `sessions.device_info`, and preload them with
  the videos.

### 2.4 "Looking at the avatar" ignores where the phone points (High)
- The gate uses eye blendshapes only (eye-in-head direction). A participant
  can turn the phone so the avatar is **off-screen** while their eyes still
  look "at the face" of the phone, and the video keeps playing.
- The angle between camera-forward and the avatar (`angular_offset_deg`) is
  already computed every frame, but is only logged, never used.
- **Fix:** see §3.1 (aim gate).

### 2.5 Audio is uncontrolled (High for a lip-sync study)
- No volume check, no headphone requirement, no output-device check.
- **Bluetooth headphones/speakers commonly add ~100–300 ms audio latency.**
  That is the same order as the A/V-sync detection thresholds (ITU-R BT.1359:
  +45/−125 ms) and the AV-speech integration window (van Wassenhove et al.,
  2007). A "HighFidelity" clip on a Bluetooth headset can therefore *be* a
  degraded clip, which contaminates the manipulated variable itself.
- **Fix:** require **wired headphones**, plus a headphone screen (Woods et al.,
  2017, 6 trials with pass at 5/6; or Milne et al., 2021). Add a volume-setting
  clip before trial 1 ("set to comfortable, don't change it"), self-reported
  headphone type, and a self-reported mid-session volume change.

### 2.6 Session integrity is not monitored (High)
None of these exist today: page-visibility / blur logging, Screen Wake Lock
(the screen can dim or lock mid-trial), fullscreen (Android), portrait lock,
pause on orientation change, or recovery after reload. A reload mid-session
currently starts over, and the reused participant ID will be rejected as a
duplicate. See §3.

### 2.7 Probe-onset timestamp is early (Medium)
`probe_onset` is stamped when React state is *set*, before the probe is
painted. That is 1–2 frames (17–33 ms) of variable error that inflates RT.
Frame-aligned onset is standard practice (Bridges et al., 2020). **Fix:** stamp
onset in the `requestAnimationFrame` after the probe mounts.

### 2.8 Device variability (Medium)
- Logged device info is UA + screen size only. Add: CSS viewport, DPR,
  camera resolutions actually granted, measured render fps, gaze detection
  ms, browser/OS parsed, model hash, and battery level where available. Use
  them as covariates/random effects (Anwyl-Irvine et al., 2021).
- The avatar fills a constant *fraction* of the screen (`fillScreen` math),
  so relative size is consistent. Physical size still varies with screen size,
  so tell participants to hold the phone at a fixed distance (arm's length,
  portrait) and log screen size.
- `device_checks_passed` is never set to true. Set it when the gate passes.

### 2.9 Leftover debug surfaces (Medium, before any real participant)
Researcher "R" toggle visible to participants, tap-to-inspect pixel readout,
`preserveDrawingBuffer: true`, chroma-key debug material, and a Recenter
button participants can press mid-trial (re-placing the avatar mid-trial is a
condition change). **Fix:** hide behind a researcher URL flag, and log any
Recenter press with a timestamp.

### 2.10 Smaller items
- Manipulation check has a `confidence_rating` column that is never asked.
- Accent familiarity is asked **once**, but there are two accents. Ask per
  accent, naming each one.
- No post-trial "were you interrupted?" item (see §4).
- Gaze detection runs at 5 Hz. Fine for dwell; report it as the sampling rate.

---

## 3. Attention / flow validation and probe vetting

### 3.1 Proposed playback gate (Unity's gate + aim + session integrity)
Video plays only while **all** of these hold:

| Condition | Source | Pause reason logged |
|---|---|---|
| Trial running and calibrated | state machine | — |
| Eyes on avatar face (debounced 0.5 s) | gaze engine (existing) | `gaze_away` |
| **Phone aimed at avatar**: `angular_offset_deg` < threshold (proposed ~15°, i.e. avatar centre well inside the view), debounced | orientation (existing value, new use) | `aim_away` |
| Page visible and focused | Page Visibility API + `blur`/`focus` | `page_hidden`, `window_blur` |
| Portrait orientation | `screen.orientation` | `orientation_change` |
| Video not stalled | `waiting`/`stalled` events | `buffering` |

Each pause is logged with start and end timestamps and its reason. On return,
an overlay ("Point your phone back at the speaker and look at their face")
shows until the gate reopens, and playback resumes from the exact paused frame
(Unity's rationale for local playback).

**Per-trial integrity summary** (one row per trial): watched_ms, clip_ms,
pause count and total ms per reason, hidden/blur count and ms, dwell
Lips/Eyes/OtherFace/Away, probes presented/hit/missed/false alarm, recenter
presses, interrupted self-report.

**Exclusion rules: decide and pre-register before data collection** (Gorilla
guidance: objective criteria, set after piloting). Suggested starting point:
exclude a trial if page hidden > 0 s during playback, or Away + aim_away > 20%
of watched time, or probe hit rate < 50%; exclude a participant if > 2 trials
are excluded or the headphone screen fails.

### 3.2 Dual-task probe vs. the standard (ISO 17488 DRT)

| Parameter | ISO 17488 / literature | Current probe | Proposed |
|---|---|---|---|
| Inter-stimulus interval | uniform random 3–5 s | 8–15 s | **3–5 s** |
| Probes per 33 s clip | ~8 | **~2–3** (too few for a stable mean RT) | ~7–8 |
| Stimulus duration | 1 s or until response | stays up for 2 s window | **1 s or until response** |
| Valid response | 100–2500 ms after onset; <100 or >2500 = miss | 0–2000 ms | **100–2500 ms**; log too-fast as invalid |
| Response method | separate button (finger micro-switch), *not* touching the light | must tap **on** the dot | **Tap a fixed response zone** (or anywhere on screen), so RT measures detection, not visual search + aiming |
| Position | fixed, peripheral | **random, anywhere, including over the avatar's face** (occludes the lips, which is the manipulated stimulus) | **Fixed** peripheral location that never overlaps the avatar |
| Colour | red light | yellow with glow | **red**, with a thin dark outline for consistent contrast over varied camera backgrounds (note as a deviation) |
| Size | small LED (exact visual angle: verify against the full ISO text) | 44 px (picked as a touch target) | Size is no longer constrained by touch once the response zone is separate. Fixed CSS size (e.g. 24–32 px), verify against ISO |
| False alarms | responses with no stimulus are recorded | not logged (schema supports `FalseAlarm`) | **log** |
| Metrics | hit rate, mean RT | RT + Miss | hit rate, mean/median RT, FA count per trial |

**Limitation to report:** a visual DRT also loads visual attention
(Stojmenova & Sodnik, 2018), and the primary task (lip-reading) is visual. A
tactile DRT avoids this, but `navigator.vibrate` doesn't exist on iOS Safari,
and an auditory probe would compete with the speech (Brünken et al., 2004).
A peripheral visual DRT is the defensible choice. State it explicitly.

---

## 4. Notifications and pre-session rules

A web page cannot silence notifications or detect a banner that overlays it.
The controls are: **instruct + attest, detect what's detectable, ask
afterwards.**

**Pre-session checklist** (each item must be ticked; ticks are logged with
timestamps in `sessions`):
1. Do Not Disturb / Focus is ON (with short iOS and Android how-to). Optionally
   airplane mode with Wi-Fi on, which also blocks calls.
2. All other apps closed; don't switch apps or lock the screen until the end.
3. Battery ≥ 30% or charging (auto-checked via Battery Status API on Android
   Chrome; self-report on iOS).
4. Wired headphones connected (then the headphone screen, §2.5).
5. Quiet room, seated, the same position throughout.
6. Face evenly lit from the front (needed for face tracking).
7. Phone held in portrait at about arm's length; don't press Recenter unless asked.
8. Session takes about N minutes, and you can withdraw at any time.

**Detected automatically:** visibility/blur, orientation change, wake-lock
release, and audio/video interruption (an incoming call pauses media, so it
shows up as an unexplained pause).

**Asked after each trial** (added to the manipulation-check screen): "Were you
interrupted or distracted during that clip?" (No / Briefly / Yes) and "Did
you change the volume?" (Y/N).

---

## 5. What we adopt from other online setups

| Practice | From | Adopt |
|---|---|---|
| Log blur/focus/fullscreen exits as data-quality signals | jsPsych | Yes (§3.1) |
| Device/browser restriction + recording; objective exclusion criteria set in advance | Gorilla | Yes: extend `CompatibilityGate` and log (§2.8, §3.1) |
| Frame-aligned stimulus onset; validate timing on target devices | PsychoPy/PsychoJS, Bridges et al. 2020 | Yes (§2.7), plus a one-off timing validation on 2–3 target phones |
| Within-subject RT contrasts, device as random effect | Anwyl-Irvine et al. 2021 | Yes: matches the GLMM plan |
| Headphone screening | Woods et al. 2017 / Milne et al. 2021 | Yes (§2.5) |
| Self-reported interruptions / attention items | common online practice | Yes (§4) |

---

## 6. Implementation status (2026-10-04)

Implemented: §1.1–1.5 (gaze samples, per-trial dwell with per-trial reset,
calibration attempts, stuck recovery, calibrated gate), §2.1 (Complete
button only after the clip ends; playback event log), §2.3 (pinned,
self-hosted model + hash in device_info), §2.4/§3.1 (aim gate, visibility,
blur, orientation pauses with reasons, overlay, per-trial integrity summary
with exclusion flags), §2.5 (headphone type with wired requested and
Bluetooth accepted and logged, volume step, Woods screen), §2.6 (wake lock,
fullscreen and portrait lock where supported), §2.7 (frame-aligned onset),
§2.8 (device info, device_checks_passed), §2.9 (researcher tools behind
`?researcher=1`; Recenter only while paused and logged), §3.2 (ISO 17488
DRT), §4 (checklist + post-trial interruption/volume items), quiz option
shuffling.

Not done: §2.2 topic counterbalancing (waits for the real stimuli),
per-accent familiarity and the manipulation-check confidence rating
(§2.10), the researcher gaze gauge (§1.7), and the `TrialPaused` state
(pauses are logged as playback events instead).

## 6a. Original proposed order

1. **Exposure control + playback event log** (§2.1): button after `ended`; play/pause/stall events.
2. **Unity-parity logging** (§1.1–1.3): gaze samples, per-trial dwell (with reset), calibration results.
3. **Playback gate + integrity** (§3.1): aim gate, visibility/blur, orientation, wake lock, overlay, per-trial integrity summary.
4. **DRT-conformant probe** (§3.2) + frame-aligned onset (§2.7) + false alarms.
5. **Pre-session checklist + headphone screen + volume clip** (§4, §2.5), post-trial interruption items, per-accent familiarity, confidence rating.
6. **Pin and self-host MediaPipe** (§2.3); richer `device_info`; set `device_checks_passed`.
7. **Hide debug surfaces** behind a researcher flag (§2.9); stuck-playback recovery (§1.4).
8. Stimulus/topic counterbalancing + per-topic shuffled quizzes once the real videos exist (§2.2).

Schema additions needed: `playback_events`, `gaze_samples`,
`trial_integrity_summaries` (or columns on `trials`), `calibration_attempts`,
`session_interaction_events`, plus checklist/attestation and extra
`device_info` fields on `sessions`.
