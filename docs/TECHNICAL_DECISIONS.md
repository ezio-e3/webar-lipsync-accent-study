# Technical decisions log

A record of every significant technical and methodological decision in the
WebAR experiment: **what** was decided, **why**, **what else was considered**,
and **which literature or standard it rests on**. Written as source material
for the thesis methods chapter. Full citations are in
[LITERATURE_REGISTER.md](LITERATURE_REGISTER.md); the audit that triggered
the pre-Phase-5 changes is [PRE_PHASE5_REVIEW.md](PRE_PHASE5_REVIEW.md).

Each decision is labelled **[Lit]** (taken from literature or a standard),
**[Eng]** (an engineering choice, which the thesis should report as a design
parameter, not a literature value), or **[Unity]** (ported from the paused
native Unity prototype). Many are a mix.

Last updated: 2026-10-14 (§28 front camera removed; §29 why the study does not need to track lip-looking).

> **Writing the thesis? Start with [METHODOLOGY_BRIEF.md](METHODOLOGY_BRIEF.md)**: it describes the study as it actually runs during data collection. Some earlier sections below (e.g. §5 gaze tracking and calibration, gaze rows in §6) describe features later removed.
>
> **Key argument for the viva: see [§29](#29-why-the-study-does-not-need-to-prove-participants-looked-at-the-lips-2026-10-14-lit).**
> Visual speech is used without looking directly at the mouth (Paré et al.,
> 2003), so the study tests whether lip-sync quality *changes listening
> outcomes*, not where participants looked.

---

## Contents
1. [Platform and architecture](#1-platform-and-architecture)
2. [Experimental design](#2-experimental-design)
3. [Stimulus delivery](#3-stimulus-delivery)
4. [Timing and clocks](#4-timing-and-clocks)
5. [Gaze tracking and calibration](#5-gaze-tracking-and-calibration)
6. [Playback gate: keeping exposure standardised](#6-playback-gate-keeping-exposure-standardised)
7. [Dual-task probe (Detection Response Task)](#7-dual-task-probe-detection-response-task)
8. [Audio conditions](#8-audio-conditions)
9. [Session integrity, notifications and pre-session rules](#9-session-integrity-notifications-and-pre-session-rules)
10. [Exclusion criteria](#10-exclusion-criteria)
11. [Questionnaires and outcome measures](#11-questionnaires-and-outcome-measures)
12. [Data logging and storage](#12-data-logging-and-storage)
13. [Unity features deliberately not ported](#13-unity-features-deliberately-not-ported)
14. [Known limitations (for the limitations section)](#14-known-limitations)
15. [Open items before final data collection](#15-open-items-before-final-data-collection)
16. [Phase 5: participant flow and questionnaire redesign](#16-phase-5-participant-flow-and-questionnaire-redesign)
17. [Pre-pilot robustness and participant-experience review](#17-pre-pilot-robustness-and-participant-experience-review-2026-10-07)
18. [Real stimuli](#18-real-stimuli-2026-10-08)
19. [Session pacing](#19-session-pacing-breaks-and-inactivity-2026-10-08-lit--eng)
20. [Comprehension questions](#20-comprehension-questions-2026-10-08-lit--eng)
21. [Timing review](#21-timing-review-2026-10-08)
22. [Pointing mode for one-camera phones](#22-pointing-mode-for-one-camera-phones-2026-10-08-eng)
23. [iPhone tester feedback](#23-iphone-tester-feedback-2026-10-12-eng--lit)
24. [Face close-up exploration](#24-face-close-up-exploration-2026-10-12-not-yet-adopted)
25. [Consent screen and device-check polish](#25-consent-screen-and-device-check-polish-2026-10-12)
26. [iPhone gaze and the lips-vs-eyes question](#26-iphone-gaze-and-the-lips-vs-eyes-question-decision-2026-10-12-lit)
27. [Final review: same rules for every participant](#27-final-review-same-rules-for-every-participant-2026-10-12-eng--lit)
28. [Front camera removed; face zoom 1.4; image quality; "zoom in" idea](#28-front-camera-removed-face-zoom-14-image-quality-zoom-in-idea-2026-10-14-eng--lit)
29. [★ Why the study does not need to prove participants looked at the lips](#29-why-the-study-does-not-need-to-prove-participants-looked-at-the-lips-2026-10-14-lit)
30. [Face zoom 1.3, English level wording, elbows on a table](#30-face-zoom-13-english-level-wording-elbows-on-a-table-2026-10-14-eng--lit)

---

## 1. Platform and architecture

### D1.1 Pivot from native Unity AR to mobile-browser WebAR
- **Decision:** Pause the native Unity/ARFoundation app and port the
  experiment to a browser-based WebAR app (Next.js, deployed on Vercel).
- **Why:** Hardware limits and rendering bottlenecks in the native build,
  plus the viva deadline. The browser also removes app installation, which
  widens recruitment to participants' own phones.
- **How:** The Unity app was treated as the *functional blueprint*. Its
  state machine, calibration algorithm, logging fields and UI flow were
  ported, not re-designed (see §13 for what was deliberately left out).
- **Cost:** Less control over the device than a native app (no
  notification control, browser-dependent timing). This drives most of
  §6 and §8–10.

### D1.2 Rotation-only AR on every platform, no WebXR **[Eng]**
- **Decision:** Rear-camera passthrough plus a video plane anchored using
  the device-orientation sensors (3 degrees of freedom), on all phones.
- **Why:** iOS Safari has no WebXR. Using full 6-DoF SLAM on Android but
  3-DoF on iPhone would make AR quality depend on the device, which is a
  confound in a controlled comparison. One identical approach everywhere
  keeps the AR condition constant.
- **Consequence:** The avatar stays fixed in *direction*, not in
  *position*; walking around it isn't supported (and isn't part of the
  task). Gyro drift is possible over long periods, hence a Recenter control
  (§6).

### D1.3 Server-side data access only **[Eng]**
- All database reads and writes go through server API routes using a
  server-only key. Row-Level Security is enabled on every table with *no*
  policies, so the browser's public key can't read or write any row even if
  leaked.

---

## 2. Experimental design

### D2.1 2 × 2 within-subjects design **[Lit + Eng]**
- **Factors:** accent (Familiar / Unfamiliar) × lip-sync (HighFidelity /
  Degraded). This replaced the Unity prototype's single-factor, 3-level
  fidelity design.
- **Trials:** 8 per participant (2 per condition cell). The real stimulus
  set will be 8 distinct videos supplied at wrap-up, configured per slot in
  `src/config/stimulusConfig.json` with no code changes.
- **Accent familiarity as a factor:** foreign-accent adaptation happens
  within minutes of exposure (Clarke & Garrett, 2004), so familiarity is
  both manipulated and measured (setup questionnaire).

### D2.2 Counterbalancing: balanced Latin square **[Lit]**
- **Decision:** Condition order follows a Williams (1949) balanced Latin
  square of order 4. Every condition follows every other exactly once, which
  controls first-order carry-over, not just position.
- **Assignment:** deterministic by enrolment order (participant 1 → row 0,
  2 → row 1, …), not random, so a small pilot sample can't clump by chance.
  The second block reverses the first block's order.
- **Open:** once the real videos exist, topic should also be counterbalanced
  against condition so no topic is always paired with one cell (§15).

---

## 3. Stimulus delivery

### D3.1 Pre-rendered video on a chroma-keyed plane, not a real-time 3D avatar **[Unity]**
- The speaker is a pre-rendered (Unreal Engine) green-screen video. A GLSL
  shader removes the green and the result is shown on a plane in AR.
- **Why:** Identical stimulus for every participant (no real-time rendering
  variation between devices), and the lip-sync manipulation is baked into
  the video, so it can't be altered by device performance.
- Chroma-key algorithm ported unchanged from Unity's `ChromaKeyUnlit.shader`
  (green-channel dominance rather than distance to a key colour; tighter
  matte across lighting).
- Texture read without sRGB decoding (`NoColorSpace`) so the shader sees the
  same raw values as Unity's. Linearising shifted shadowed skin tones over
  the green threshold.

### D3.2 Local playback, not streaming **[Unity]**
- Unity moved from live Pixel Streaming to local playback because a live
  stream keeps advancing while "paused", so resuming skipped content. Local
  playback means a pause is a true pause: resuming continues from the exact
  frame (essential for §6).

### D3.3 Full preload before the experiment starts **[Eng]**
- Every trial video is fully downloaded into the browser cache and played
  from memory. The experiment is blocked until all are 100% ready.
- **Why:** No buffering during trials; an unstable connection can't alter
  exposure. Cache version is bumped whenever file contents change.

### D3.4 Avatar sizing and placement **[Unity]**
- Ported from `ArAvatarDisplay`: 2 m in front of the camera, 16:9 plane,
  scaled to fill 85% of the view, 0.12 m vertical offset.
- The camera field of view isn't available to web pages, so a fixed 60°
  vertical FOV is assumed. The avatar fills a *constant fraction* of the
  screen on every phone. Its *physical* size still varies with screen size,
  so screen size is logged and participants hold the phone at arm's length.

### D3.5 First frame shown before playback **[Unity]**
- The video is primed (muted play → pause) and its first frame explicitly
  uploaded to the GPU, so the avatar is visible, frozen, during calibration.
  This mirrors Unity's fix ("calibrate against an avatar that's actually on
  screen"). Without the explicit upload the avatar was invisible until
  playback, a three.js `VideoTexture` behaviour found and fixed on
  2026-10-04.

---

## 4. Timing and clocks

### D4.1 One monotonic clock for everything **[Lit + Unity]**
- All timestamps = `performance.timeOrigin + performance.now()`: sub-
  millisecond, monotonic (never jumps with NTP/clock changes), and
  epoch-anchored. Mirrors Unity's `ExperimentClock` dual stamping (monotonic
  + Unix ms). Every table stores both.
- Reaction times are never computed from server time or `Date.now()`.

### D4.2 Frame-aligned stimulus onset **[Lit]**
- The probe dot is made visible inside a `requestAnimationFrame` callback,
  and its onset is stamped in that same callback, i.e. on the frame it is
  actually drawn, not when the UI framework is told to show it.
- **Why:** Browser RT precision is good only with frame-aligned onsets
  (Bridges et al., 2020, timing mega-study). The earlier version stamped
  onset 1–2 frames (17–33 ms, variable) too early.

### D4.3 Response time from the input event **[Eng]**
- Response time = the touch event's own `timeStamp` (when the browser
  received the touch), not the time the handler ran, which removes handler
  scheduling delay.

### D4.4 What the timing data can and can't support **[Lit]**
- Online RTs carry a roughly constant device-dependent lag and variance
  (Anwyl-Irvine et al., 2021). The analysis therefore compares conditions
  **within participant**, and the device enters the GLMM as a random effect
  (device details logged per session). Absolute RT values are not compared
  across devices.

---

## 5. Gaze tracking and calibration

### D5.1 Front-camera face tracking alongside the rear-camera AR view **[Unity + Eng]**
- Google MediaPipe Face Landmarker (in-browser) on the front camera, while
  the rear camera drives AR. Gaze signal = Unity's exact formula over 8 eye
  blendshapes (look up/down/in/out per eye).
- Detection throttled to **5 Hz** (Unity's `detectionIntervalSeconds = 0.2`)
  to leave headroom for AR rendering. Report this as the gaze sampling rate.
- **Device requirement:** simultaneous front + rear camera access is checked
  in the compatibility gate; phones that can't do it are excluded up front.
- **What it measures:** eye-in-head direction, i.e. "is the participant
  looking at the face on screen", not true point-of-regard eye tracking.
  It's a compliance measure, not a research-grade eye tracker (§14).

### D5.2 Model pinned and self-hosted **[Eng]**
- The model file (`face_landmarker/float16/1`) and runtime are served from
  the app itself, not a CDN. The SHA-256 hash is stored with every session.
- **Why:** The previous URL pointed at "latest", so the gaze measure could
  silently change between participants. The pinned file is byte-identical to
  what pilot testing used.

### D5.3 Two-point calibration **[Unity]**
- Look at the MOUTH, then at the EYES. Each step: 7.5 s settle, then 3 s
  averaged sampling. Pass if the two points are ≥ 0.05 apart (normalised
  units). Thresholds derived from the separation: on-face radius 4× (capped
  at 0.45), toward-eyes 0.5×, toward-chin 2× (capped at 0.5).
- State changes are debounced 0.5 s. This is *motivated by* the eye-tracking
  convention that fixations are sustained dwell, but **0.5 s is a tuned
  value, not a literature value**. All of these are pilot-tuned Unity
  parameters.
- **Fix:** if the face was never detected in a calibration window, the
  attempt now fails, as in Unity. A web-port bug previously let it pass
  with a fake (0,0) baseline.
- Every attempt is logged (pass/fail, both baselines, separation).

### D5.4 Gaze regions and dwell **[Unity]**
- Each sample is classified Lips / Eyes / OtherFace / Away. Per-trial dwell
  seconds in each region are stored in `trial_summaries`. Unlike Unity,
  dwell is reset at the start of each trial, so it no longer includes the
  previous trial's questionnaire time.

---

## 6. Playback gate: keeping exposure standardised

### D6.1 The video only plays while every condition holds **[Unity + Eng]**
Unity's gate (`trial running ∧ calibrated ∧ looking at face`) was extended:

| Order | Condition | Pause reason logged | Source |
|---|---|---|---|
| 1 | Page visible (no app switch / screen lock) | `page_hidden` | Page Visibility API |
| 2 | Window focused (no panel/shade over it) | `window_blur` | blur/focus events |
| 3 | Phone in portrait | `orientation` | orientation media query |
| 4 | Calibration passed | `not_calibrated` | Unity |
| 5 | Phone aimed at the avatar | `aim_away` | new |
| 6 | Eyes on the avatar's face | `gaze_away` | Unity |

The first failing condition is the logged reason. The participant sees a
message (e.g. "Point your phone back at the speaker") and playback resumes
from the exact paused frame once all conditions hold.

### D6.2 Aim gate threshold: 12°, 0.5 s debounce **[Eng]**
- In portrait, the horizontal half-field-of-view is only ~15° (60° vertical
  × ~0.46 aspect ratio), so at 15° the avatar's centre reaches the screen
  edge. 12° keeps the face clearly on screen. The debounce matches the gaze
  engine's 0.5 s so hand tremor doesn't toggle playback.
- **Why it was needed:** eye blendshapes alone can say "looking at the face"
  while the phone points away from the avatar.
- **Tune in piloting** and report the final value.

### D6.3 Pause accounting starts at first playback **[Eng]**
- The initial wait before the participant first looks at the speaker is not
  counted as an interruption. Only pauses after playback has started count
  towards exposure metrics and exclusion.

### D6.4 Trial ends only after the whole clip **[Eng]**
- "Complete Exercise" appears only after the video's `ended` event (Unity
  let it be pressed at any time). Watched time, clip duration and completion
  are stored per trial.

### D6.5 Recenter only while paused **[Eng]**
- Re-placing the avatar changes viewing conditions, so participants can only
  Recenter during calibration or while paused (it is how they recover from
  `aim_away`). Every press is counted and logged.

### D6.6 Stuck-playback recovery **[Unity]**
- If the gate says "playing" but the video element isn't, playback is
  retried at most once per second (Unity's `MaybeRecoverStuckPlayback`) and
  each retry is logged.

---

## 7. Dual-task probe (Detection Response Task)

### D7.1 Purpose
A secondary-task probe gives a **direct, continuous, behavioural** measure
of cognitive load *during* the video, complementing the retrospective
self-report (NASA-TLX). This is the dual-task paradigm for cognitive load in
multimedia learning (Brünken, Plass & Leutner, 2003): the more spare
attentional capacity the primary task leaves, the faster and more reliable
the responses to the secondary task.

### D7.2 Choice of method: the ISO 17488 Detection Response Task **[Lit]**
- **Decision:** Implement the secondary task as a Detection Response Task
  (DRT) following **ISO 17488:2016**, the standardised method for measuring
  the attentional effects of cognitive load.
- **Why a standard:** using a published standard's parameters (rather than
  invented ones) makes the probe defensible and comparable to other studies,
  and fixes every timing parameter in advance.
- **Alternatives considered:**
  - *Rhythm method* (Park & Brünken, 2015), continuous rhythmic tapping.
    Rejected: continuous tapping competes with holding the phone steady in
    AR.
  - *Auditory probe.* Rejected: the primary task is listening to speech, and
    the secondary task should not use the same channel as the primary
    (Brünken et al., 2004).
  - *Tactile DRT* (vibration), which ISO 17488 also allows. Rejected:
    the web vibration API is unavailable in iOS Safari, so it couldn't be
    applied identically on all phones.
  - **Chosen: visual DRT**, kept peripheral (away from the face) to limit
    overlap with the visual lip-reading task.

### D7.3 Parameters

| Parameter | Value | Source |
|---|---|---|
| Stimulus interval (onset to onset) | uniform random **3–5 s** | ISO 17488 **[Lit]** |
| Stimulus duration | **1 s**, or until response | ISO 17488 **[Lit]** |
| Valid response window | **100–2500 ms** after onset | ISO 17488 **[Lit]** |
| Response < 100 ms | logged **Premature**, scored as a miss | ISO 17488 (too fast to be a genuine detection) **[Lit]** |
| No response by 2500 ms | **Miss** | ISO 17488 **[Lit]** |
| Response with no stimulus showing | **FalseAlarm** (logged) | ISO 17488 practice **[Lit]** |
| Response method | **tap anywhere on the screen** | ISO 17488 uses a separate response button, not touching the light **[Lit]**; whole-screen area is our implementation **[Eng]** |
| Stimulus | single **red** dot, **fixed** position, peripheral | ISO 17488 visual DRT: a red light in the periphery **[Lit]** |
| Position | top-left (8% from left, 10% from top) | **[Eng]**, chosen to stay clear of the avatar's face in portrait; re-check against the final videos |
| Size | 28 px diameter, 2 px dark outline | **[Eng]**. The outline keeps contrast constant over a changing camera background. **Verify the size against the full ISO text** (the standard is paywalled; its exact visual-angle spec couldn't be confirmed) |
| Probes per trial | only while the video is playing | **[Eng]** |
| Outcome measures | hit rate, mean RT of hits, false-alarm count | ISO 17488 **[Lit]** |

Timing parameters were confirmed against TU Darmstadt's ISO 17488 summary
and a 2025 study applying the standard (PMC12740112). The visual-stimulus
size/angle and luminance remain to be checked against the standard itself.

### D7.4 Why "tap anywhere" rather than "tap the dot" **[Lit]**
In ISO 17488 the participant responds with a separate button (a
finger-mounted micro-switch) and never touches the light. The earlier
version required tapping *on* the dot, which made the RT include visual
search and aiming the finger (a pointing task), not just detection. A
whole-screen response area is the touchscreen equivalent of the standard's
button, so the RT measures detection.

### D7.5 Timing implementation
- Onset is stamped on the frame the dot becomes visible (D4.2). Response time
  comes from the touch event's timestamp (D4.3). RT = response − onset.
- The response window (2.5 s) is always shorter than the minimum interval
  (3 s), so response windows never overlap.

### D7.6 Behaviour when playback pauses **[Eng]**
- The probe only runs while the video is actually playing. On a pause (look
  away, app switch, etc.) the schedule stops and any unresolved probe is
  **dropped, not scored**: a probe the participant had no fair chance to see
  under task conditions isn't a valid observation. The schedule restarts
  with a fresh 3–5 s delay on resume.

### D7.7 Design history (useful for an iterative-design narrative)

| Version | Interval | Visible | Response | Position | Look | Problem found |
|---|---|---|---|---|---|---|
| Phase 4 v1 | 8–15 s | 2 s window | tap the dot | random | yellow, 64 px | arbitrary size |
| Phase 4 v2 | 8–15 s | 2 s window | tap the dot | random | yellow, 44 px (touch-target guideline) | review: only 2–3 probes per 33 s clip; dot could cover the lips; RT included aiming; onset stamped early; no false alarms |
| **Current** | **3–5 s** | **1 s** | **tap anywhere** | **fixed, peripheral** | **red, 28 px, outlined** | ISO 17488-conformant timing and scoring |

### D7.8 Limitations to report
- A visual DRT also measures *visual* load, not only cognitive load
  (Stojmenova & Sodnik, 2018). The primary task (watching lips) is itself
  visual, so some interference is inherent. This is the accepted trade-off
  (D7.2).
- ISO 17488 was developed for driving. Using it during AR video viewing is
  an adaptation; the timing and scoring rules transfer directly, the
  physical stimulus (an LED in a car) does not.
- Absolute RTs aren't comparable across phones (D4.4); condition
  differences within a participant are.

---

## 8. Audio conditions

### D8.1 Wired headphones requested; Bluetooth accepted and logged **[Lit + Eng]**
- **Why it matters here specifically:** the manipulated variable is
  audio-visual synchrony. People notice audio–video offset at about +45 ms
  (audio early) / −125 ms (audio late) (ITU-R BT.1359), and audiovisual
  speech integrates over a ~200 ms window (van Wassenhove et al., 2007).
  Bluetooth audio commonly adds roughly 100–300 ms of latency, which is
  the same order of magnitude, so a "HighFidelity" clip on Bluetooth could
  effectively become a degraded one.
- **Decision (researcher's call):** ask for wired headphones; if unavailable,
  accept Bluetooth and record the headphone type per session, so it can be
  used as a covariate or for sensitivity analysis. No headphones (phone
  speaker) is not accepted.

### D8.2 Headphone screening test **[Lit]**
- Woods, Siegel, Traer & McDermott (2017): 6 trials, each with three 200 Hz
  tones; pick the quietest. One tone is 6 dB quieter (correct). Another is
  full level but phase-inverted between left and right, which sounds
  quieter only over loudspeakers. Pass = at least 5/6. In the original
  validation, 100% of headphone users and 18% of loudspeaker users passed.
- Tone 1 s with 100 ms ramps, 0.5 s gaps.
- **[Eng]** One retry allowed (to forgive a mis-tap). Failing twice ends the
  session. Both attempts are logged.
- **Note:** this separates headphones from speakers, *not* wired from
  Bluetooth (D8.1 covers that).
- Alternative considered: Milne et al. (2021) Huggins-pitch test (more
  sensitive). Woods et al. chosen as the more widely used.

### D8.3 Volume setting **[Lit + Eng]**
- Before the screen, participants play a tone and set a comfortable volume,
  then are told not to change it (as in Woods et al.). Web pages can't read
  the system volume, so a post-trial question asks whether it was changed.

---

## 9. Session integrity, notifications and pre-session rules

### D9.1 Browser-interaction logging **[Lit]**
- Following jsPsych's "record browser interactions" practice, every
  visibility change, blur/focus, fullscreen enter/exit, orientation change,
  wake-lock event and Recenter press is logged with timestamps
  (`session_events`).
- On mobile, focus events aren't fully reliable, so a touch on the page is
  taken as proof of focus. This prevents a stale "window lost focus" state
  from holding the video paused.

### D9.2 Screen kept awake; fullscreen and portrait lock where possible **[Eng]**
- Screen Wake Lock is held for the session and re-acquired whenever the page
  becomes visible again (browsers release it on hide).
- Fullscreen and portrait lock are requested at the start tap. They work on
  Android Chrome. iPhone Safari doesn't support them for web pages; the
  failure is logged and the orientation gate still applies.

### D9.3 Notifications can't be blocked, so: instruct, attest, detect, ask **[Eng]**
- **Instruct + attest:** a pre-session checklist that must be fully ticked,
  each tick timestamped and stored. Items: Do Not Disturb on (with
  iOS/Android instructions), other apps closed, won't switch apps or lock
  the screen, battery ≥ 30% or charging (automatically read where the
  browser allows), quiet room and seated, face evenly lit, phone upright at
  arm's length.
- **Detect:** anything that takes the participant off the page pauses the
  video and is logged (D6.1, D9.1).
- **Ask:** after each trial, "Were you interrupted or distracted?" (No /
  Briefly / Yes) and "Did you change the volume?". A notification banner
  over the page can't be detected, so it's self-reported.

---

## 10. Exclusion criteria

### D10.1 Pre-registered, versioned, applied automatically **[Lit]**
- Set objective exclusion criteria in advance, after piloting (Gorilla /
  Anwyl-Irvine et al., 2020). They live in `src/config/exclusionCriteria.ts`
  and each trial summary records whether the trial is excluded, why, and
  which criteria version was used. **Raw data is always kept**, so criteria
  can be re-applied in analysis.

### D10.2 Current draft thresholds **[Eng]**: freeze after piloting

| Level | Exclude if | Rationale |
|---|---|---|
| Trial | any time hidden or unfocused during playback | breaks uninterrupted exposure |
| Trial | look-away + aim-away pauses > 20% of (watched + paused) time | participant not attending to the speaker |
| Trial | DRT hit rate < 50% | secondary task not being performed; RT not a valid load measure |
| Trial | clip not played to the end | incomplete exposure |
| Participant | > 2 excluded trials | too little valid data per condition |
| Participant | headphone screen failed | can't continue (session ends) |

---

## 11. Questionnaires and outcome measures

### D11.1 NASA-TLX, raw, 1–7 **[Lit + Unity]**
- All six subscales, standard wording, Performance anchors reversed
  (Perfect → Failure) as in the original (Hart & Staveland, 1988). Raw TLX
  = unweighted mean, skipping the pairwise weighting step (Hart, 2006).
- **Deviation to report:** 1–7 instead of 0–100 / 21 points, because a
  21-option row doesn't fit a phone screen.

### D11.2 Comprehension quiz **[Unity + Eng]**
- 4-option multiple choice after each trial, first in order, while memory is
  freshest. Option order is **shuffled per presentation** and the shown
  order is logged; previously the correct answer was always option 1.
  Questions are placeholders until the real videos exist.

### D11.3 Manipulation check: superseded, see D16.4
Originally asked after every trial (accent familiar? lips matched?). Moved
to the end of the study in Phase 5.

### D11.4 Order after each trial: superseded, see D16.3
Originally comprehension → NASA-TLX → manipulation check (Unity's order).
Now NASA-TLX → comprehension → integrity self-report.

### D11.5 Demographics: superseded, see D16.2

---

## 12. Data logging and storage

### D12.1 Local-first, offline-safe logging **[Unity + Eng]**
- Every event is written to on-device storage (IndexedDB) **before** any
  network attempt, then synced in the background. Unity did the equivalent
  with an append-only log file. A dropped connection, backgrounded tab or
  reload loses nothing.
- Every event has a unique key minted once and reused on every retry; the
  server ignores duplicates, so retries can never create duplicate rows.
- The Background Sync API isn't used because iOS Safari doesn't support it.
  Syncing happens while the tab is open: on reconnect, on focus, and on a
  timer.

### D12.2 What is logged (tables)

| Table | Content | Rate |
|---|---|---|
| `sessions` | device info, model hash, condition order, checklist, audio setup | per session |
| `experiment_state_log` | every state transition **[Unity]** | per transition |
| `calibration_attempts` | each attempt's result and baselines **[Unity]** | per attempt |
| `gaze_samples` | gaze x/y, tracking, on-face, region **[Unity]** | 5 Hz |
| `orientation_logs` | phone rotation + angle to avatar **[Unity]** | 5 Hz (200 ms) |
| `playback_events` | play / pause + reason / ended / stall | per event |
| `session_events` | visibility, focus, fullscreen, orientation, wake lock, recenter | per event |
| `dual_task_logs` | each DRT outcome with onset, response, RT | per probe |
| `trial_summaries` | exposure, pauses by reason, dwell, DRT stats, exclusion | per trial |
| `comprehension_responses`, `nasa_tlx_scores`, `manipulation_checks` | questionnaire answers | per trial |

---

## 13. Unity features deliberately not ported

| Unity feature | Reason |
|---|---|
| 6-frame stable-streak debounce on the playback gate | gaze and aim are already debounced 0.5 s; a second debounce adds delay without adding reliability |
| Gaze telemetry transmitter (per-frame payload) | leftover from the live-streaming architecture; covered by gaze + orientation logs |
| On-screen gaze gauge (LIPS/EYES/CHIN) | researcher debugging aid only; not needed for data |
| `TrialPaused` state transitions | Unity never used it either; pauses are logged as playback events with reasons instead |
| Multiple Android gaze sources (ML Kit head pose, skin centroid) | one source on all devices (MediaPipe) avoids a device-dependent measure |

---

## 14. Known limitations

1. **Gaze is approximate.** Eye-blendshape direction from a phone front
   camera at 5 Hz, calibrated per participant with two points. Good enough
   for "on the face vs. away" compliance gating, not for fine-grained
   point-of-regard analysis.
2. **3-DoF AR.** Orientation only, no positional tracking (D1.2).
3. **Field of view assumed** (60°), so physical avatar size varies with
   screen size; logged.
4. **Uncontrolled environment.** Lighting, noise and notifications can only
   be instructed, attested and self-reported (§9).
5. **Bluetooth headphones permitted** with latency that can approach
   lip-sync detection thresholds; logged for sensitivity analysis (D8.1).
6. **Visual DRT on a visual primary task** (D7.8), and the ISO standard
   adapted from driving.
7. **Browser timing** carries device-dependent lag; within-subject contrasts
   only (D4.4).
8. **Chroma-key artefact:** a small dark patch near the avatar's ear/hairline
   on some devices' hardware decoders (`KNOWN_ISSUES.md`). The same region
   also shows a green fringe in the Unity build, so it's in the source
   footage.

---

## 15. Open items before final data collection

- [ ] Run the pilot; then **freeze** exclusion thresholds and the aim-gate
      angle, and bump `EXCLUSION_CRITERIA.version`.
- [ ] Verify the DRT dot's size and visual angle against the full ISO 17488
      text (library access).
- [ ] Re-check the DRT dot position against the final videos (it must never
      overlap the face).
- [ ] Define "Degraded" lip-sync operationally (e.g. offset in ms or the
      viseme degradation method) and confirm it sits clearly outside the
      detection thresholds in D8.1.
- [ ] Load the 8 final videos; counterbalance topic against condition; write
      per-topic quiz questions.
- [ ] Optional but recommended (Bridges et al., 2020): a one-off timing
      check of DRT onset on 2–3 target phones (e.g. a high-speed camera
      filming the screen and a tap).

---

## 16. Phase 5: participant flow and questionnaire redesign

Full evaluation with alternatives: [PHASE5_EVALUATION.md](PHASE5_EVALUATION.md).
Guiding rule: **every item must feed an analysis or a validity claim, or it
goes.**

### D16.1 Strict linear flow **[Eng]**
`consent → device checks → background → checklist & audio → preload →
calibration → DRT practice → DRT baseline → 8 × [video+DRT → NASA-TLX →
comprehension → integrity self-report] → end-of-study questionnaire →
debrief`.
- Each step advances only through its own completion; there are no backward
  transitions.
- The browser Back button is intercepted and each attempt logged. Leaving or
  reloading triggers the browser's confirmation prompt.
- A reload mid-session **ends** the session ("interrupted" screen, logged)
  rather than resuming. Resuming would break the uninterrupted-exposure
  condition, and all data up to that point is already saved. A
  researcher-only reset exists for testing.
- Consent is its own first step, before any device checks.

### D16.2 Background questionnaire **[Lit]**

| Item | Use | Source |
|---|---|---|
| Age (years) | sample description; AV speech integration and hearing change with age | APA JARS |
| Gender (optional: Male / Female / Prefer not to say; researcher's decision 2026-10-06) | sample description, not analysed | APA JARS |
| English first language? Y/N | L1 vs L2 listener, a major moderator | accent literature |
| If No: first language(s), optional | detect a shared L1 with the speaker's accent | Bent & Bradlow (2003) |
| If No: CEFR self-assessment | comprehension covariate for L2 listeners only | CEFR |
| Current status (UG / PG / professional / other) | sample description | APA JARS |
| Highest completed qualification | sample description (replaces "course") | APA JARS |
| AR/VR experience (never / a few times / regularly) | novelty can inflate workload | Unity rationale |

**Dropped:** free-text native language (replaced by Y/N and conditional
L1), subject area (no analysis used it; topic prior knowledge is better
measured per topic, see §15), accent familiarity (moved to the end, D16.4).

### D16.3 Per-trial order: NASA-TLX before comprehension **[Lit + Eng]** (researcher's decision)
- NASA-TLX stays per trial: immediate ratings differ from delayed
  end-of-phase ones (Schmeck et al., 2015).
- TLX is asked **first**, so the workload rating is closest to the video and
  can't absorb how hard the quiz felt. This ordering argument is our design
  rationale, not a cited finding. Cost: about 30 s more before the quiz.
- Comprehension now records **per-question response time** (question
  shown → answer tap, same clock as the DRT) and the shuffled option order.
- The per-trial self-report keeps **only** the integrity items (interrupted?
  volume changed?), which don't reveal the manipulation.

### D16.4 Accent familiarity and manipulation checks at the end **[Lit]**
- **Why not per trial:** familiarity is a listener trait, prior exposure to
  an accent (Adank et al., 2009; Witteman et al., 2013), so it doesn't
  change between trials. Repeated accent and lip-sync questions also cue
  the manipulation, which can change viewing behaviour and load; manipulation
  checks can alter the effects they check (Hauser et al., 2018).
- **Accent exposure list:** "*Before today*, how often did you hear English
  spoken with each of these accents?" The "before today" wording stops the
  session's own exposure contaminating the answer. Concrete frequency
  anchors (Never / Less than once a month / About monthly / About weekly /
  Daily or almost daily) are used instead of vague quantifiers
  (Schaeffer, 1991); per-variety exposure follows LEAP-Q practice (Marian
  et al., 2007).
  - Study accents: **Ghanaian English** (Familiar) and **French-accented
    English** (Unfamiliar), hidden among six distractors (Nigerian,
    southern British, American, Indian, Mandarin-accented, Spanish-accented)
    in a shuffled order. Only the two study accents are analysed.
  - Used as: (a) a manipulation check that "Familiar" really is more familiar
    for each participant, and (b) a continuous covariate in the GLMM.
- **Per study accent, from memory:** comprehensibility (1 very easy – 9
  extremely difficult) and accentedness (1 no accent – 9 very strong), the
  Munro & Derwing (1995) scales. Asked *after* the exposure list so naming
  the accents can't bias it.
  - Terminology: **comprehensibility** = perceived ease; **intelligibility**
    = actual understanding, which the comprehension quiz measures;
    **accentedness** = perceived strength of accent. They are related but
    partly independent.
- **Lip-sync, from memory:** "Did you notice the lip movements not matching
  the speech?" (never / a few / about half / most videos) and an overall
  1–7 match rating.
- **Awareness probe (optional free text):** "What do you think this study
  was testing?", to identify participants who guessed the hypothesis
  (demand characteristics).
- **Rejected alternative:** replaying an ~8 s excerpt per condition for
  condition-specific ratings (researcher's decision: from memory, to keep
  the session short). **Limitation:** lip-sync perception can't be tied to a
  specific condition; accent ratings are tied to the accent factor by naming
  the accent.

### D16.5 DRT practice and baseline **[Lit]** (ISO 17488 procedure)
- **Practice:** the practice clip (not one of the 8 stimuli) is played with
  the DRT active, followed by feedback ("you caught X of Y dots"). Repeating
  is required if the hit rate is under 50% (up to 3 rounds), following
  ISO's "practise until comfortable". Practice probes are not logged as data,
  only a summary event.
- **Baseline:** 30 s of DRT-only (shortened from 60 s at the researcher's
  request, about 7–8 probes) with the avatar shown paused and silent,
  so the visual scene matches the trials. It runs under the same gate (aim,
  gaze, visibility); time only counts while the gate is open. Probes are
  logged with `block = 'baseline'`. Shown to participants as the "last
  practice step", followed by an explicit "the study starts now" screen.
- **Why the practice can't double as the baseline:** ISO 17488's baseline is
  the DRT *without* the task being evaluated. In practice the video is
  playing (the load itself), and it's the participant's first exposure to
  the dot, so practice RTs mix load with learning.
- **Why:** ISO 17488 assesses DRT performance under load *relative to a
  DRT-only baseline*. A per-participant, per-device baseline RT also absorbs
  device timing lag (D4.4), so RT change from baseline is comparable
  across phones.

### D16.6 Debrief **[Eng]**
- Explains the lip-sync and accent manipulations, which weren't described
  up front so participants wouldn't watch for them, and the purpose of the
  red dot. Asks participants not to discuss the study with future
  participants. Wording is a placeholder for the ethics-approved text.

---

## 17. Pre-pilot robustness and participant-experience review (2026-10-07)

A full pass over flow, code and data path before piloting. Fixes, by
severity:

### D17.1 Data reaching the server **[Eng]** (critical)
- **The offline queue was never synced on the experiment page.**
  `startBackgroundSync()` only ran on a test page, so a complete test session
  (ExperimentCompleted, 8 trials) had **0 rows** in every logged table. Data
  stayed on the phone. It now runs for the whole time `/experiment` is
  open, polling every 5 s.
- Sync passes no longer overlap. Items stuck mid-sync (tab closed) or rejected
  by the server (e.g. before a migration was run) are re-queued once per
  page load. Requests time out (15 s) so one hung request can't block the
  queue.
- **Debrief = last safety point:** it keeps syncing, shows "Saving your
  responses (N left)" → "All saved – you can close this page", and keeps the
  browser's leave-page prompt until everything is confirmed. Researcher mode
  shows queue counts and a JSON backup download of anything unsent.

### D17.2 Never stuck **[Eng]**
- Registration and trial creation (the only requests the flow must wait on)
  retry with backoff and **reuse the same idempotency key**, so a retry after
  a lost response returns the same row instead of a duplicate or a
  "participant already exists" dead end (verified against the live API).
  Persistent failure shows a "Connection problem – Try again" screen.
- Double-tap guards on every advancing button. TLX and the quiz are now
  **select-then-Next** (shared button positions previously let one double tap
  answer two items, with no way to correct a mis-tap). The quiz additionally
  logs time to first selection and number of answer changes;
  `response_time_ms` is now shown → confirmed answer.
- Front camera lost mid-session (call, OS) → restarted automatically up to 3
  times, logged. Back camera likewise.
- **New pause reason `face_not_detected`** (no face for > 1 s) with its own
  message ("hold the phone higher, face well lit") instead of the misleading
  "look at the speaker". Counted toward the look-away exclusion criterion
  because attention can't be verified while the face is invisible.
- Calibration: camera-start failures and back-camera failures now offer
  "Try again" (previously dead ends). Lighting/posture tips appear after 2
  failed attempts. After 5 the session ends with a clear, logged
  "couldn't set up face tracking" screen (engineering limit: no working gaze
  gate means no valid session).
- Error banner is dismissible and clears at each trial start. Network
  requests have timeouts, with a fallback for older browsers.

### D17.3 Blinding and standardisation **[Eng]**
- **The preloader showed filenames** such as `topic1_familiar_degraded.mp4`,
  revealing the conditions to participants. It now shows "Video 1, 2, …".
- Browser-tab title changed from "Create Next App" to the neutral "Listening
  Study". The bare site address redirects to the study.
- **One fixed dark theme** regardless of the phone's light/dark setting. Several
  screens used white text that was invisible on light-mode phones, and
  identical presentation across devices is part of standardised conditions.

### D17.4 Participant comfort **[Eng]**
- Auto-generated participant code `P-XXXXXX` (no look-alike characters),
  shown at setup and on the debrief for withdrawal requests; collisions
  regenerate. Removes typos, duplicates and the risk of identifying IDs.
- Self-paced **"Video N of 8 – Ready?"** screen before each trial after the
  first, with a suggested **break at the halfway point** (fatigue; re-aiming
  before each clip).
- 44 px minimum touch targets and 16 px text (also stops iOS zooming into
  form fields); safe-area spacing below notches and the Dynamic Island.
- Headphone/Bluetooth changes mid-session (`devicechange`) are logged.

### D17.5 Residual risks (accepted, documented)
- The API is public and unauthenticated (any client can post well-formed
  data); rows are validated and foreign-keyed, but there is no rate limiting.
  Acceptable for a supervised/link-distributed study; revisit before any open
  recruitment.
- Minimum browsers: iOS Safari 16.4+ / recent Android Chrome (Wake Lock,
  dual camera, MediaPipe WASM). Older devices fail the compatibility gate or
  degrade gracefully (no wake lock).
- Data left unsent when a participant closes the page early uploads the next
  time the study is opened on that phone, which may never happen.

---

## 18. Real stimuli (2026-10-08)

### D18.1 Stimulus set
- 8 clips supplied by the researcher: **8 different, self-contained segments
  of one psychology paper**, each narrated once (no segment is repeated in
  any condition; matching numbers such as f2/g2 are different segments).
  Because segments are independent (none assumes another was heard), order
  counterbalancing (D18.3) cannot disrupt comprehension of the content. 2 per
  condition cell: Ghanaian English (Familiar) high-fidelity = g1, g2;
  Ghanaian degraded = g4, g5; French-accented English (Unfamiliar)
  high-fidelity = f2, f3; French degraded = f4, f6. Same avatar and framing
  in every clip, so only the voice/accent differs between accent conditions
  (a strong control).
- Clip length 2.5–2.8 min (149.7–169.3 s). Session length is now ~45–50 min;
  the consent text and battery requirement (≥ 50% or charging) were updated.
- **Limitation, segments nested within conditions:** each segment is
  narrated in only one condition, so a segment that happens to be harder
  can't be fully separated from its condition (that would need every
  segment recorded in all 4 versions).
  Standard remedy, used in the analysis: crossed random effects for
  participant **and clip** in the GLMM (every trial records `video_id`).
- Practice clip: the earlier 33 s test clip (`practice.mp4`), not one of the
  8 (researcher's decision).

### D18.2 Encoding **[Eng]**
- Re-encoded from 415 MB to 164 MB (−60%) to make the full pre-download
  feasible on mobile connections: H.264 High, CRF 20, preset slow, same 720p
  / 30 fps, yuv420p, `+faststart`. **Audio stream copied bit-for-bit**, and
  audio and video start times and durations match the originals (< 0.2 ms
  difference), so audio–video timing, the manipulated variable, is
  unchanged. Mean SSIM vs original = 0.995 (visually lossless), confirmed by
  a side-by-side mouth close-up. Originals kept in `stimuli_originals/`.
- Served under **neutral, non-systematic filenames** (`v01`–`v08`); the mapping
  to the original names lives in `stimulusConfig.json` (`video_id`).

### D18.3 Counterbalancing extended **[Lit + Eng]**
- Condition order: Williams balanced Latin square as before (D2.2).
- **Clip order within a cell** now alternates every 4 participants (which of
  the cell's two clips is seen first), giving 8 sequences in total
  (`condition_order_index` 0–7). Verified: every clip appears in the first
  half of the session in exactly 4 of the 8 sequences.

### D18.4 Delivery **[Eng]**
- Videos are downloaded one at a time to on-device storage and read back
  **one at a time** for playback. Previously all were held in memory
  simultaneously, which at real-stimulus sizes risked the browser killing
  the tab on phones.
- Breaks: initially after videos 2, 4 and 6; revised to a single halfway
  break after checking the literature (D19).
- "Loading the video…" and "Starting the camera…" screens cover the short
  load before each AR screen, so the app never looks frozen.
- Comprehension questions are now per clip (`src/config/comprehensionQuestions.ts`,
  keyed by `video_id`). Placeholders are shown until the real questions are
  added.

---

## 19. Session pacing: breaks and inactivity (2026-10-08) **[Lit + Eng]**

The researcher asked for breaks to be validated: avoid fatigue, but don't
make the session longer or give participants an exit point.

| Evidence | Implication |
|---|---|
| A first rest break reverses the vigilance decrement; a **second break adds no further benefit** (Ross, Russell & Helton, 2014; Helton & Russell, 2017) | one break is enough |
| Online studies: **30 min ideal, 45 min maximum**; dropout rises with duration (Gagné & Franzen, 2023) | at ~45–50 min, every extra screen increases dropout risk |
| Arm fatigue builds with *continuous* raised-arm time (consumed endurance; Hincapié-Ramos et al., 2014) | holding is already capped at one clip (~2.7 min); the 1.5–2 min of questionnaires after every clip (phone lowered) rests the arm |

**Decision:**
- **One break, at the halfway point** (before video 5), with a 60 s countdown
  as guidance; the participant can continue at any time. Break length is
  logged (`break_completed`).
- **Inactivity limit on every screen** from the checklist to the end: after
  8 min with no touch and no video playing, an "Are you still there?" prompt
  appears; at 10 min the session ends as timed out (logged; data so far
  kept). This prevents a participant pausing mid-study and returning hours
  or days later, which would break standardised conditions. 8/10 min are
  engineering values (`SESSION_PACING`).
- Total length stays slightly over the 45 min guideline; report it, and
  consider recruiting through direct contact (lower dropout than open online
  panels).

---

## 20. Comprehension questions (2026-10-08) **[Lit + Eng]**

- **Attribution required:** credit OpenStax Psychology 2e in the thesis and
  the debrief. Its licence (CC BY 4.0) requires attribution. (Debrief line
  added; thesis citation on the wrap-up checklist.)
- Researcher-written items based on **OpenStax Psychology 2e, Section 2.2**
  (CC BY 4.0, which requires attribution in the thesis and debrief). 6 per clip were
  written (48); **3 per clip are shown** (24), selected in
  `src/config/comprehensionQuestions.ts` (`SELECTED_QUESTIONS`). The full
  sets are kept.
- **Why 3:** there is no fixed standard (multimedia-learning studies range
  from 2–3 questions per segment to ~8 items per condition). More items
  raise power (Brysbaert & Stevens, 2018), but comprehension is a supporting
  measure here; the primary load measures are the DRT (~40 probes per clip)
  and NASA-TLX. Halving the items saves ~4–6 min, moving the session towards
  the 45 min online maximum (Gagné & Franzen, 2023). 3 is also the most
  every clip supports under the overlap rule below, and keeping the count
  equal keeps conditions comparable (6 items per condition cell).
- **Selection rules:** (1) answerable only from that clip; (2) prefer
  clip-specific examples, which are harder to answer from general
  knowledge; (3) spread across the clip.
- **Overlap found between segments:** g4/g5 (both explain the cross-sectional
  vs longitudinal contrast and the cohort problem); f6/g1 (multiple
  observers); f3/f4 (case studies). Overlap *within* one condition cell
  (g4/g5, both Familiar + Degraded) would systematically inflate that cell's
  comprehension, because whichever is seen second benefits. Selection
  removes the direct overlaps. **Residual risk:** g4/g5 still share
  background concepts, so check in the pilot whether Familiar + Degraded
  comprehension is out of line, and report it as a limitation.
- Answer options are shuffled per presentation (D11.2).
- **Wording review (approved by the researcher, 2026-10-08):** 57 options changed (two passes; 64
  edits) on the 24 shown items (`COMPREHENSION_WORDING_REVIEW.md`, originals
  in `comprehension_questions_original.json`). Questions and the meaning of
  every correct answer are unchanged. Following item-writing guidelines
  (Haladyna, Downing & Rodriguez, 2002): absolute words in options went from
  0 correct vs 18 wrong to 2 vs 2, and the correct answer is now the longest
  option in 3 of 24 items (chance ≈ 6; previously 12).
- Recommended pilot check: 2–3 people answer the questions *without* watching;
  scores well above chance (25%) flag guessable items (cf. Katz et al.,
  1990).
- **Revision (researcher's request):** g4's same-sex-marriage item was
  replaced by its Q3 (why age-group differences are hard to interpret:
  generational/cohort conditions). This is g4's core content, but g5's
  narration also explains the cohort problem, so this one g4 item carries
  the g4/g5 overlap risk above. The researcher confirmed the same-sex
  marriage example is **not in the g4 narration**, so those items referred to
  content participants never hear. Questions were drafted from the lecture
  scripts, so every shown item must be checked against what is actually
  narrated (WRAP_UP_CHECKLIST).

---

## 21. Timing review (2026-10-08)

Researcher's brief: every step, question and data stream must earn its time.
Session estimate went from **~45–48 min to ~38–40 min**. About 21 min of
that is the 8 clips themselves, which can't be reduced.

| Step | Before | Decision | After |
|---|---|---|---|
| Consent | ~1:00 | Keep (ethics); wording restructured (what you'll do / your data / your rights) | ~1:00 |
| Device check | ~0:20 | Keep; storage check added | ~0:20 |
| About you (6 items) | ~0:45 | Keep: every item has an analysis or reporting use (D16.2) | ~0:45 |
| Checklist | 7 ticks, ~1:10 | **Grouped into 4** (same content); "hold the phone upright" moved to the instructions | ~0:40 |
| Headphone type + volume | ~0:30 | Keep (Woods et al. include level setting) | ~0:30 |
| Headphone check | 6 trials, 2 taps each, ~0:50 | **Keep 6 trials, pass ≥ 5** (the validated Woods et al. 2017 version; with fewer, the validation no longer applies and one lapse fails a genuine headphone user). **Next trial auto-plays** after each answer | ~0:35 |
| Video download | waited *after* the checklist: ~1–5 min on mobile | **Starts in the background right after the device check**, during the ~4–6 min of questionnaires; usually finished by the time it's needed | ~0 (fast Wi-Fi) |
| Calibration | ~0:30 | Keep. (Settle time 7.5 s is a Unity-tuned value; shortening it risks failed attempts that cost 25 s each, so revisit only with pilot data) | ~0:30 |
| DRT practice + baseline | ~1:30 | Keep (ISO 17488 procedure; baseline already cut 60→30 s) | ~1:30 |
| NASA-TLX | 6 screens, ~0:40 per trial | **One screen**, as on the original paper rating sheet; all 6 subscales kept (Raw TLX needs all six) | ~0:20 per trial |
| Comprehension | 3 items, ~0:30 per trial | Keep (already cut 6→3, §20) | ~0:30 per trial |
| Integrity self-report | ~0:08 per trial | Keep (the only way to capture notifications/volume changes) | ~0:08 per trial |
| Break | 1 × ~1:00 | Keep (§19) | ~1:00 |
| End questionnaire | 8 accents + 2 ratings + 2 lip-sync items, ~1:30 | **6 accents** (4 distractors still mask the 2 study accents); **dropped the overall 1–7 lip-sync match rating**: it overlapped "in how many videos did you notice…", and with half the clips degraded an overall average is hard to interpret | ~1:05 |

**Data streams reviewed:**
- Face detection is **paused during questionnaires**. It was running and
  logging gaze throughout; the data there isn't analysed, and the MediaPipe
  model is the heaviest CPU load (heat, battery). The camera stays open, so
  resuming is instant.
- Everything else logged is either analysed (DVs, gaze/aim during clips) or
  needed to judge data quality (pauses, interruptions, frame rate). It costs
  the participant no time, because it uploads in the background.

Consent now states **about 35–40 minutes** (`STUDY_MINUTES`). Measure the
real duration in the pilot and update it.

**Replay in the headphone check (researcher's request, 2026-10-08):** with
auto-play, a participant could miss a trial, so "Play again" is available on
every trial and replays are logged per trial (`audio_setup.screening`). This
doesn't weaken the screen: for a loudspeaker listener the antiphase tone's
cancellation in the air happens on every play, so it keeps sounding quietest;
a replay only helps someone who genuinely missed the sound. Elsewhere, the
volume tone, practice ("Practise again") and calibration ("Retry") were
already repeatable. **The trial videos are deliberately not replayable:**
every participant gets exactly one, uninterrupted exposure per clip.

---

## 22. Pointing mode for one-camera phones (2026-10-08) **[Eng]**

**Problem (found late; should have been identified in Phase 4).** Eye
tracking needs the front camera while the AR view uses the back camera.
**iOS/iPadOS browsers cannot stream both at once**: WebKit stops the first
camera when a second is opened (WebKit bugs 179363, 238492). Some Android
phones freeze the first camera instead. The original device check only
verified that both cameras *opened*, so iPhones passed it and then failed
during calibration.

**Fix 1: real camera check.** `checkCameras()` opens the front, then the
back camera, waits, and counts *new frames actually arriving* from each
(≥ 5 in 1.2 s), not just "opened without error". Both live → `full` mode;
back only → `pointing` mode; no working back camera → can't take part.

**Fix 2: pointing mode (researcher's decision).** One-camera phones take
part with:
- the **identical AR stimulus** (back camera, same speaker, clips, DRT,
  NASA-TLX, comprehension), so the manipulation itself is unaffected;
- **no front camera:** no calibration, no gaze gate, no gaze-region dwell
  (stored as null, not zero). Playback is gated by phone aim (12°), page
  visibility, focus and orientation;
- inattention while still pointing the phone at the speaker isn't caught
  by the gate; the **DRT hit-rate exclusion** (< 50%) is the attention
  safeguard;
- wording adapted: no face-lighting checklist item, and the instructions say
  "if you point the phone away" (not "look away"), so nothing untrue is
  claimed.

Recorded as `sessions.device_info.trackingMode` and
`trial_summaries.tracking_mode`. Researcher override for testing:
`/experiment?researcher=1&mode=pointing`.

**Analysis implications:**
- Main DVs (DRT, NASA-TLX, comprehension): all participants; include
  `tracking_mode` as a covariate and report a sensitivity analysis on
  full-mode participants only (gaze-verified attention).
- **Gaze hypotheses** (e.g. more dwell on the lips under degraded lip-sync ×
  unfamiliar accent) can only use **full-mode** participants. To keep that
  hypothesis well powered, run some sessions **in person on a provided
  dual-camera Android phone**, which also standardises the device.
- Rejected alternative: speaker on a plain (non-AR) background with front
  camera only, which would remove the AR element and change the experiment
  for those participants.

---

## 23. iPhone tester feedback (2026-10-12) **[Eng + Lit]**

- **Speaker placement waits for an upright phone.** The speaker used to be
  placed wherever the phone pointed at the first sensor reading. A phone
  held flat put it at the floor, so the instructions referred to a speaker
  nowhere on screen. Placement now waits until the camera is within 30° of
  horizontal for 0.4 s, with the prompt "Hold your phone upright in front of
  you… the speaker will appear on your screen". Video playback and DRT probes
  don't start before placement.
- **Getting back to the speaker.** Whenever the phone points away
  (including during calibration), a message plus a **direction arrow**
  ("Turn the phone to the right →", "Tilt the phone up" …) is shown, with a
  clear **"Bring the speaker back in front of me"** button (re-centre;
  presses still logged).
- **Instructions** describe what *will* happen ("a virtual speaker will
  appear on your screen") instead of referring to an avatar not yet
  visible. There's a new practice intro screen, and the practice and baseline
  banners only appear once the speaker is on screen.
- **Not done: inferring lips vs eyes from phone orientation.** At arm's
  length the speaker's lips and eyes are only ~3° apart on screen. Gaze
  shifts under ~20° are made with the eyes alone (Freedman, 2008), and head
  orientation as a gaze proxy loses accuracy sharply for targets smaller
  than ~25° (Higgins et al., 2022, *Head pose as a proxy for gaze in VR*).
  Phone orientation therefore can't distinguish lips from eyes. It remains a
  valid on-speaker vs away measure (already logged at 5 Hz as
  `orientation_logs.angular_offset_deg`), and the pointing-mode design is
  unchanged.

---

## 24. Face close-up exploration (2026-10-12, not yet adopted)

**Why:** the lips-vs-eyes gaze question needs the speaker's lips and eyes
far enough apart on screen for front-camera gaze tracking (typical web
accuracy ~2–5°) to tell them apart.

**Built:** a face-zoom setting (`src/config/presentationConfig.ts`,
`faceZoom`, default 1 = original framing). When zoomed, the face centre is
centred on screen and the aim check measures to the face, not the plane
centre. Researcher preview: `?researcher=1&faceZoom=1.5` (or 2). Recorded per
session in `device_info.faceZoom`.

**Measured** (iPhone-14-sized screen, eye-to-mouth distance as a share of
screen height; visual angle assumes a ~14 cm tall screen):

| Zoom | Eyes–mouth (% of screen height) | At arm's length (~55 cm) | At reading distance (~35 cm) | Notes |
|---|---|---|---|---|
| 1 (current) | ~16% | ~2.3° | ~3.6° | head and shoulders |
| 1.5 | ~22% | ~3.2° | ~4.9° | face centred, ears just inside the screen |
| 2 | ~29% | ~4.2° | ~6.5° | "video call" close-up; ears clipped; red DRT dot overlaps the hair, so it would need moving |

The portrait screen width limits zoom (face ≈ 18% of the frame width).
Viewing distance is the other lever: asking participants to hold the phone
at reading distance instead of arm's length enlarges everything ~1.5×.
Whether the gaze engine reliably separates lips from eyes at these sizes
is an empirical question: check `calibration_attempts.reference_separation`
and region-classification stability in piloting at each candidate zoom.
- **Decision (2026-10-12): faceZoom = 1.5** adopted as the default after the
  researcher compared framings on device. The red DRT dot (top-left) stays
  clear of the head at this zoom. The viewing-distance instruction is unchanged
  ("about arm's length").

## 25. Consent screen and device-check polish (2026-10-12)
- Consent shortened to a 4-point summary plus a **"Terms and conditions"**
  link opening the full information (what you'll do, data incl. IP logging
  and retention, rights, eligibility, contact). The consent checkbox reads
  "I have read the terms and conditions and agree to take part", so the full
  text is referenced in the consent itself.
- Device check: while checks run there is no button, only "Checking, please
  wait…". "Try the check again" appears only after a real failure (it had
  been read as a failure during normal checking).

## 26. iPhone gaze and the lips-vs-eyes question: decision (2026-10-12) **[Lit]**

**Question.** iPhones (WebKit) can't run the front and back cameras at once
in the browser (WebKit bug 238492, still open; every iOS browser uses
WebKit). Should the study build a workaround so iPhone users also give gaze
data, given that the hypothesis is about looking at the lips under degraded
lip-sync × unfamiliar accent?

**Options weighed.**

| Option | Verdict |
|---|---|
| O1 Pointing mode for one-camera phones (current) | **Adopted** |
| O2 Photo backdrop (rear photo pinned in 3D + front-camera gaze) on one-camera phones only | Rejected: adds a second stimulus variant (frozen vs live passthrough) for coarse gaze only |
| O3 Photo backdrop for everyone | Rejected: uniform, but weakens the AR condition for all (Slater 2009) |
| O4 Drop gaze entirely | Rejected: discards a usable face/away measure and the calibration data |
| O5 Android only | Rejected: excludes a real share of the pool for no gain in measurement |
| O6 Native App Clip (ARKit) | Not feasible before the viva; still front-camera gaze |

**Why.** The deciding finding is about measurement precision, not iPhones:
1. Browser front-camera gaze is accurate to roughly 2–5° (Semmelmann &
   Weigelt 2018; Valliappan et al. 2020 reach ~0.6–1° only with custom
   models). Our signal (MediaPipe eye-look blendshapes) is cruder still.
2. At faceZoom 1.5 the speaker's eyes and mouth are ~3–5° apart (§24).
   Lab studies of mouth-looking use ~0.5° trackers and AOIs of ~10° × 5°
   (Deng et al. 2024).
3. Below ~1° accuracy, eye vs mouth AOIs are unreliable and a whole-face
   AOI is recommended (Vehlen, Standard & Domes 2022); AOIs must be larger
   than tracker error (Orquin & Holmqvist 2018; Hessels et al. 2016).
4. Head/phone orientation can't carry the lips-vs-eyes shift: gaze shifts
   < ~20° are made by the eyes alone (Freedman 2008), and head pose works as a
   gaze proxy only for ~25° areas (Higgins et al. 2022). So "head oriented
   toward the lips" is not measurable by any option.

So O2/O3/O6 would only extend *coarse* gaze to iPhone users; none delivers
the lips-vs-eyes measure.

**Hypothesis structure adopted.**
- **H1 (confirmatory, all participants):** accent × lip-sync interaction on
  DRT (RT, hit rate), Raw TLX and comprehension. The lip-sync cost
  (Degraded − HighFidelity) is the behavioural index of reliance on the lips:
  degrading a visual cue can only cost performance if the cue was being used
  (visual-benefit logic, Sumby & Pollack 1954). Direction is supported by
  Banks et al. 2015 and Zheng & Samuel 2019 (visual cues help with accented
  speech) and by mouth-looking studies (Vatikiotis-Bateson et al. 1998;
  Buchan et al. 2008; Barenholtz et al. 2016; Deng et al. 2024). **Test
  two-sided**: Yi et al. 2013 found a *smaller* visual benefit for
  non-native-accented speech.
- **H2 (exploratory, full-mode participants only):**
  (a) time on the face vs away, by condition;
  (b) **vertical gaze position relative to each participant's own
  calibration points** (see below), reported as "toward the lower face",
  not "lips".
- **Aim (all participants):** facing the speaker vs not, as engagement and
  data-quality measure.

**H2b measure (computed after the study; no code change).** Calibration
logs each participant's two reference points (`calibration_attempts`:
`center_*` = look at the mouth, `escaped_*` = look at the eyes) and every
trial logs raw gaze at 5 Hz (`gaze_samples.gaze_x/gaze_y`). Per sample:

    v = (gaze_y − mouth_y) / (eyes_y − mouth_y)   (0 = mouth point, 1 = eyes point)

Average v per trial, then compare conditions within participant in the
GLMM. Why this is more defensible than the per-sample region labels
(`dwell_lips_s` etc.):
- averaging hundreds of samples per trial cancels random noise, the same
  way the 3 s calibration average does;
- each person is scaled to their own calibration, so between-person
  differences in signal size drop out;
- a constant bias (e.g. a slightly offset baseline) is the same across
  that person's conditions and cancels in the within-subject contrast.

What it does **not** fix: **drift** (head or phone movement changing the
baseline over the session). Counterbalancing spreads drift evenly across
conditions; add trial position as a covariate. Include only participants
above a pre-registered `reference_separation` threshold (set from pilot
data). Use the latest *successful* calibration attempt as the reference.

**Mode as a factor.** Mode never changes within a participant, so it can't
confound the within-subject effects. Report it and enter it as a covariate
(device heterogeneity, Reips 2002; small iOS/Android user differences, Götz,
Stieger & Reips 2017). Gaze missing for pointing-mode participants is
missing for a technical reason unrelated to the outcome (cf. Graham et al.
2006 on missingness by design); analyse H2 on the full-mode subsample and
say so.

**Limitations to state.** Gaze accuracy; no lips-vs-eyes claim; drift;
H2 sample is device-selected; visual DRT on a visual task (Stojmenova &
Sodnik 2018).

**Possible later addition (not built).** A ~20 s re-validation ("look at
the eyes / the mouth") after the halfway break would measure drift directly.
Costs session time; decide after the pilot.

Full references: `LITERATURE_REGISTER.md` → "Gaze measurement and the
lips-vs-eyes question".

## 27. Final review: same rules for every participant (2026-10-12) **[Eng + Lit]**

Last blind + full-context pass. Goal: as easy and comfortable as possible
to complete, with the same standards for every participant whatever their
phone.

**Same playback rules on every phone.** Before this change, full-mode phones
(Android) also paused the video on `gaze_away` and `face_not_detected`;
iPhones (pointing mode) didn't. That meant (a) more interruptions for
Android participants, from a signal accurate to only ~2–5° (§26); (b) the
look-away exclusion rule (`maxLookAwayFraction`) could only be triggered by
gaze on Android, so trials were excluded at different rates by device.
Now `GAZE_PAUSES_PLAYBACK = false` (`presentationConfig.ts`): gaze and face
detection are still **recorded** in full mode (gaze_samples, dwell, H2 of
§26) but never pause playback. Every participant's video pauses only for
aim (12°), leaving the page, losing focus or turning the phone sideways, so
exposure and exclusions follow one rule. One-line switch to restore the
Unity behaviour.

**Calibration failure no longer ends the session.** Full-mode participants
used to be sent away after 5 failed calibrations (~2 min of retries), a
penalty iPhone participants never faced. Now, after 3 failed attempts, the
participant sees "That's okay - we'll skip this step and carry on" and
continues exactly as on a one-camera phone: tracking mode switches to
`pointing`, the front camera stops, `session_events` records
`calibration_failed_continuing_without_gaze`, and all attempts stay in
`calibration_attempts`. Tips now appear after the first failure.

**Fixes from the walkthrough.**
- Consent: on a slow phone, boxes ticked before the page finished loading
  looked ticked but the button stayed disabled. The boxes are now disabled
  until the page is ready (`useHydrated`).
- Consent summary now says headphones and a quiet place are needed. Before,
  participants found out at the headphones step, after ~4 screens.
- Checkboxes keep the same size next to short and long labels.
- Halfway-break countdown showed "0:60"; now "1:00".
- Device check: pass details ("WebGL2 available", 'MP4/H.264 playback
  support: "probably"') hidden from participants (still logged; shown in
  researcher mode); failure messages rewritten in plain language; retry
  hints name the real button ("Try the check again", not "Retry").
- Face-tracking model fails to load on a two-camera phone: the participant
  continues without gaze (pointing mode) instead of being turned away, the
  same rule as calibration failure.
- Practice feedback: "tapped 13 time(s) when there was no dot. Well done."
  Now correct plural, and frequent stray taps get "Try to tap only when
  the red dot is showing" instead of praise.
- NASA-TLX items said "that trial" (inherited from Unity); now the
  standard "the task" wording. The screen heading ("About the video you
  just watched") says what the task was.
- **Awareness probe moved first** in the end-of-study questionnaire. It
  came straight after "Did you notice the lip movements not matching the
  speech?", which names the manipulation and contaminated the answer.
  Funnel debriefing asks the open question before any specific one (Bargh &
  Chartrand, 2000). Pages are now 1 of 4 to 4 of 4.
- Instructions told full-mode participants "If you look or point away, the
  video pauses until you look back", no longer true. Everyone now reads the
  same sentence (point away → pauses).
- Accent ratings: "How easy was this speaker to understand?" with 9 =
  difficult ran opposite to its scale. Now "How easy or difficult…", with
  Munro & Derwing's anchors (1 = extremely easy, 9 = impossible to
  understand; verify against the paper).
- Session-ended (inactivity) and session-interrupted (reload) screens said
  "Please let the researcher know" with no contact. They now give the
  email (and the participant code where known). The "Are you still there?"
  warning no longer stays on top of the ended screen.
- Selected answers expose `aria-pressed` on every choice button (setup,
  self-report, end questionnaire), as the TLX and quiz already did.

**Verification.** Automated walkthrough on an iPhone-sized browser
(pointing mode): consent → device check → setup → checklist → headphones →
practice → baseline → 8 trials (trial 1 watched in full, the rest skipped
with the researcher button) → break → end questionnaire → debrief, with no
page errors and every upload accepted by the API. Second run in full mode:
three failed calibrations (simulated camera, no face) → "we'll skip this
step" → practice, as designed. Typecheck, lint and production build clean.
These runs wrote test sessions to the database: run
`sql/reset_for_data_collection.sql` before real data collection.

**Remaining asymmetry to report (not fixable in the browser).** Full-mode
participants do the calibration (~45 s) and are asked to look at the
speaker's mouth and eyes before the first video; pointing-mode participants
aren't. That instruction could briefly draw attention to the mouth, in one
group only. It's the same for all of that participant's conditions, so it
can't confound the within-subject effects; report it, with tracking mode as
a covariate (§26).

## 28. Front camera removed; face zoom 1.4; image quality; "zoom in" idea (2026-10-14) **[Eng + Lit]**

**Front camera off for everyone (researcher's decision).** After on-device
testing the researcher dropped gaze tracking entirely. `FRONT_CAMERA_ENABLED
= false` (`presentationConfig.ts`): the device check opens only the back
camera, the "Face tracking" row is hidden, and every phone runs the same
procedure (pointing mode: one camera prompt, no calibration). Consequences:
`trial_summaries.tracking_mode` is always `pointing`; `gaze_samples`,
`calibration_attempts` and the dwell columns stay empty; the consent terms
now say only the back camera is used and that phone direction is recorded.
The full-mode code is kept behind the flag. H2 of §26 is dropped; H1 (the
accent × lip-sync interaction on DRT, TLX and comprehension) is the test of
the hypothesis.

**Face zoom 1.5 → 1.4** at the researcher's request (slightly more of the
head in view).

**Image quality checked.**
- Compression is not the cause of softness: on the face region the study
  files match the originals closely (SSIM 0.98, g1 vs v06, first 30 s). The
  limit is the 720p source: the mouth is ~120 px wide and is enlarged ~4x
  on a phone.
- The near-black neck/under-chin shadow is baked into the original render
  (visible in the source frame), not created by the chroma key.
- Tried and **not adopted**: 3x render resolution (no visible gain, more GPU
  heat), a shader unsharp mask (crisper edges but amplified compression
  blocking on lips and teeth), a shader shadow lift (adds grey haze; there's
  no detail in the crushed shadow to recover).
- Real fix, if wanted: re-render the clips from the avatar tool at 1080p or
  higher, ideally with a tighter head-and-shoulders camera and a fill light
  under the chin. Same lip-sync timing per clip, so the manipulation is
  unchanged. Then re-encode as in §18.
- `debug-chroma` now takes `?v=v06&face=1&dpr=2` for these comparisons (and
  forces texture updates for a paused frame).

**Evaluated, not built: measuring "moving the phone closer to zoom in".**
- Phones can't measure moving forward in a browser on iPhone. Our AR is
  3-DoF (rotation only). Position tracking needs WebXR `immersive-ar`, which
  Safari on iPhone doesn't support (Android Chrome only), so it would split
  the procedure by device again. Integrating the accelerometer twice drifts
  by metres within ~10 s (Kok, Hol & Schön 2017), so it can't stand in.
- Pinch-to-zoom is measurable on every phone and has a literature as an
  attention proxy (ZoomMaps in TurkEyes, Newman et al. 2020; BubbleView,
  Kim et al. 2017; restricted-viewing methods). But in this study it would
  (a) give each participant a different visual stimulus (zoom level and
  region chosen by them), confounding the lip-sync manipulation; (b) collide
  with the DRT, whose response is "tap anywhere", and add manual load to the
  secondary-task measure (Brünken et al. 2004 on secondary-task interference).
  Not recommended inside the trials.


## 29. Why the study does not need to prove participants looked at the lips (2026-10-14) **[Lit]**

> ### ★ The key finding: Paré et al. (2003)
> **Paré, M., Richler, R. C., ten Hove, M., & Munhall, K. G. (2003). Gaze
> behavior in audiovisual speech perception: The influence of ocular
> fixations on the McGurk effect. *Perception & Psychophysics, 65*(4),
> 553–567. https://doi.org/10.3758/BF03194582**
>
> From the abstract (checked 2026-10-14):
> - **Experiment 1:** people's natural gaze "rarely involved gaze fixations
>   beyond the oral and ocular regions of the talker's face", and **"these
>   gaze fixations did not predict the likelihood of perceiving the McGurk
>   effect."** Where people looked did not tell you whether visual speech
>   affected them.
> - **Experiments 2 and 3:** **"manipulation of the subjects' gaze fixations
>   within the talker's face did not influence audiovisual speech perception
>   substantially"**. Looking at the eyes, the mouth or elsewhere on the face
>   made little difference. The McGurk effect was only "significantly
>   lessened" once gaze was **beyond 10°–20° from the talker's mouth**, and
>   even then **"the effect persisted under such eccentric viewing
>   conditions and became negligible only when the subject's gaze was
>   directed 60° eccentrically."**
>
> **What this means for this study:** visual speech is taken in through
> peripheral vision. Fixating the lips is **not necessary** for lip movements
> to affect what is heard, and fixation location does **not** predict whether
> they did. So the right question is not "did they look at the lips?" but
> "was the visual speech available to them, and did it change the outcome?"
> The study controls the first and measures the second.

**The concern this answers.** "How do you know participants were looking at
the lips? Someone could do the whole study without looking at the lips and
still give reasonable results."

**1. The design tests whether the lips made a difference, not whether
participants looked at them.** Lip-sync quality is manipulated (HighFidelity
vs Degraded) and its effect on listening outcomes is measured (DRT RT and
hit rate, Raw TLX, comprehension). Degrading a visual cue can only change
performance if that cue reached the perceiver: the visual-benefit logic of
audiovisual speech research since Sumby & Pollack (1954). A significant
lip-sync effect is therefore itself evidence that visual speech was used.

**2. Non-lookers make the test conservative, not misleading.** A participant
who ignored the speaker's mouth gets the same input in both lip-sync
conditions, so contributes no lip-sync effect. Every such participant pulls
the estimate **toward zero**. They can hide a real effect (lower power) but
cannot create a false one. A significant accent × lip-sync interaction is
found *despite* any such participants.

**3. Eye tracking would not settle it either.** Per Paré et al. (2003),
fixation location does not predict use of visual speech, and visual speech
is used from up to 10–20° away. A gaze point on the lips wouldn't prove use;
a gaze point on the eyes wouldn't rule it out. This is also why dropping
gaze tracking (§26, §28) does not remove the study's ability to answer its
question.

**4. The study can show the visual speech was available.**
- **Playback gate:** the clip only plays while the phone is pointed at the
  speaker (within 12°); otherwise it pauses, and every pause is logged.
- **Screen geometry:** at faceZoom 1.3 the face fills most of the screen.
  Participants are asked to hold the phone about a forearm's length away
  with elbows on a table (§30). Every point on a typical phone screen
  (~14 × 6.5 cm) is then within about **12° of the mouth (~40 cm)**, and
  about 9° at a full arm's length (~55 cm) or 14° at a close reading
  distance (~35 cm): inside or at the edge of the range where Paré et al.
  found the effect still strong, and far inside the 60° at which it
  disappears. (Estimate from screen size; not measured per participant.)
- **The DRT is visual:** catching the red dot (top-left corner, itself
  within that range) requires eyes on the screen. Trials with a hit rate
  below 50% are excluded (`exclusionCriteria.ts`), so analysed trials come
  from participants watching the display.
- **Manipulation check:** "Did you notice the speaker's lip movements not
  matching the speech?" shows whether the degradation was perceptible.

**5. What the thesis should and should not claim.**
- **Claim:** lip-sync accuracy has a larger effect on listening effort and
  comprehension when the accent is unfamiliar, i.e. visual speech matters
  more for the unfamiliar accent.
- **Do not claim:** participants *looked at the lips more* in the degraded ×
  unfamiliar condition. That is a gaze claim and there are no gaze data.
  State it as future work (lab eye tracking or a native app).
- **Caveat to state:** Paré et al. used the McGurk effect (syllables, lab
  display), not sentence-length lectures on a phone. The peripheral-access
  finding is well replicated in audiovisual speech research, but its
  transfer to this setting is an inference, not a direct test.

**Recommended answer for the viva** (researcher-approved wording):

> "The study doesn't infer lip-looking; it tests whether visual speech
> quality changes listening outcomes. The video only played while the
> speaker filled the screen, and the visual detection task meant
> participants had to be watching the display. Visual speech is used even
> without looking directly at the mouth: Paré et al. (2003) found that
> where people fixated on the face didn't predict the McGurk effect, and it
> persisted 10–20° from the mouth. So fixation wouldn't be the right test
> anyway. Anyone who ignored the lips would show no lip-sync effect, which
> biases the results toward the null. An interaction therefore indicates
> that visual speech was used, and used more for the unfamiliar accent."

**Possible follow-up questions and short answers.**
- *"Couldn't they have closed their eyes or looked away from the phone?"*
  Then they'd miss the visual red dot; trials below 50% hits are excluded.
  Any remaining looking-away adds noise toward the null, not a false effect.
- *"Isn't McGurk different from understanding a lecture?"* Yes, which is
  why the claim is about visual-speech availability, not a precise gaze
  threshold; the direction of the evidence (peripheral access, fixation not
  predictive) is what transfers.
- *"Why not measure gaze?"* Browser gaze is accurate to ~2–5°, too coarse
  to separate eyes from mouth (Vehlen et al., 2022), and iPhones can't run
  both cameras in a browser (§22, §26). Per Paré et al., it wouldn't answer
  the question anyway.


## 30. Face zoom 1.3, English level wording, elbows on a table (2026-10-14) **[Eng + Lit]**
Researcher's requests after on-device testing.
- **faceZoom 1.4 → 1.3** (`presentationConfig.ts`): more of the head and
  shoulders in view.
- **English level** (shown only if English isn't the first language): the
  buttons now read **Fluent / Advanced / Upper intermediate / Intermediate /
  Elementary / Beginner** instead of C2…A1. Stored unchanged as the CEFR
  level (`english_proficiency_cefr`, C2…A1), using the common CEFR level
  names (Council of Europe, 2020), so the data and analysis are unaffected.
  Report it as a self-assessed CEFR level with plain-language labels.
- **Elbows on a table:** the instructions now ask participants, if they
  can, to sit at a table and rest their elbows while holding the phone up,
  and to hold it about a forearm's length from their face (was "about arm's
  length"). Supported arms tire much less than raised, unsupported ones
  (Hincapié-Ramos et al., 2014, consumed endurance), and resting elbows gives
  a more consistent viewing distance (~40 cm). It's a preference, not a
  checklist requirement, so participants without a table can still take part.
- **Shadows:** no change (see §28). The under-chin shadow is in the source
  render; only a re-render with a fill light fixes it.

## 31. Data collection log: early dropouts (2026-10-19) **[Eng]**
Status at 2026-10-19: 5 sessions started, 2 complete (#1 researcher's own
run, #3), 0 trials excluded.
- **Dropout pattern:** #2 and #5 left the page at the pre-session checklist
  (Do Not Disturb / "other apps are closed") and never returned; #4 left
  after video 1 and timed out. Leaving the browser to change phone settings
  is the likely cause.
- **Researcher's decision: no code changes during collection.** Mitigation
  is in the invitation instead: participants are asked to turn on Do Not
  Disturb, close other apps and connect headphones *before* opening the
  link (invitation updated 2026-10-19).
- **Counterbalancing:** orders are assigned by enrolment number, so
  abandoned sessions use up orders (2, 4 and 5 so far). Orders will
  therefore be unevenly represented among completers. Report the
  distribution of orders among completed sessions and include trial
  position as a covariate in the GLMM (order effects then don't bias the
  condition estimates).
- **Session #1 is the researcher's own run, kept in the data** (researcher's
  decision). The researcher knew the hypotheses and manipulations, so
  report this, and run the main analysis with and without #1 as a
  sensitivity check.

## 32. Shorter session: 2 quiz questions per clip, 18 s practice (2026-10-19) **[Eng]**
Researcher's decision after the first sessions took 51–56 min (median time
per clip on the 3 quiz questions: 47–131 s). Applied from participant #12;
participants #1–#10 had the earlier version.
- **Comprehension: 3 → 2 questions per clip.** Each clip's previous 3rd
  question was dropped (`SELECTED_QUESTIONS`). Question order is fixed and
  only the options are shuffled, so the remaining two were always shown first
  and are identical before and after the change. Verified against the
  database: all 82 earlier answers at question_index 0–1 match the new set.
  **Analysis rule: comprehension = proportion correct over question_index 0
  and 1 only, for every participant** (16 items per participant). Earlier
  question_index 2 answers stay in the database and are excluded. Report the
  change and the reduced item count (Brysbaert & Stevens, 2018, on item
  numbers and power).
- **DRT practice: ~33 s → 18 s.** The practice clip was trimmed at a natural
  pause (17.3–18.6 s) with a 0.25 s audio fade and re-encoded (H.264 High,
  CRF 20) as `practice_v2.mp4` (new name so cached copies of the old clip
  aren't reused). Practice data is not a DV; the ~4–5 practice probes still
  allow the 50 % hit-rate check. The 30 s DRT baseline is unchanged.
- Expected saving: ~5–6 min per session. Nothing else changed (consent text,
  playback rules, exclusion criteria v1, TLX, end questionnaire).
- Invitation now says "about 45 minutes". The consent screen still says
  35–40 minutes (researcher's decision: no further code changes).
- 2026-10-19: test session #11 (P-D4HK9N), created by a local verification
  run that wrote to the live database, was deleted with the researcher's
  approval (all its rows removed). Enrolment numbering continues at 12, so
  #11 is a gap in the sequence and its counterbalancing order was skipped.

## 33. Full analysis and thesis drafts (2026-11-23)
- Researcher's decision: stop waiting for recruitment and write the thesis
  with the data available; re-run the analysis if more participants complete.
- Snapshot: `export_2026-11-23` (72 registered, 20 completed, **18 usable**).
- Analysis: `analysis/run_analysis.py` (Python, statsmodels 0.15): LMMs with
  crossed random intercepts (participant, clip) and uncorrelated
  by-participant slopes for accent, lip-sync and interaction; binomial mixed
  model (variational Bayes) for comprehension; by-participant paired
  contrasts as cross-checks; sensitivity power analysis.
- Note for the thesis: without by-participant slopes, a probe-level
  headphone three-way interaction looked significant (p = .022) but vanished
  with slopes (p = .396); only models with slopes are interpreted.
- Drafts: `thesis/Chapter3_Methodology.md`, `thesis/Chapter4_Results.md`.
