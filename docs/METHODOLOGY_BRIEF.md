# Methodology brief: source material for the thesis

**Purpose.** Everything needed to write the Methodology chapter, describing
the study **as it actually runs during data collection** (from 18 October
2026). Older sections of `TECHNICAL_DECISIONS.md` describe features that were
later removed (front-camera gaze tracking, calibration, gaze-gated playback);
where they conflict, this brief is correct. Each point gives the decision, the
reason and its source, so it can be turned into thesis prose directly.

Companion documents: `TECHNICAL_DECISIONS.md` (full decision log, §1–32),
`LITERATURE_REGISTER.md` (full references), `DATA_DICTIONARY.md` (every
column), `FINAL_REVIEW.md` (pre-launch validation).

Items marked ⚠️ **must be confirmed by the researcher** before they go in the
thesis (see §14).

Last updated: 10 November 2026 (data collection ongoing: 18 completed,
17 usable).

---

## 1. Working title

**The Effect of Lip-Sync Fidelity and Accent Familiarity on Cognitive Load
and Comprehension in Mobile Augmented Reality Instruction**

---

## 2. Aim, research questions and hypotheses

**Aim.** To test whether the accuracy of a virtual speaker's lip-sync matters
more for listening effort and comprehension when the speaker's accent is
unfamiliar to the listener, in mobile augmented reality (AR) instruction.

**Research questions.**
1. Does degraded lip-sync increase cognitive load and reduce comprehension?
2. Does an unfamiliar accent increase cognitive load and reduce comprehension?
3. **(Primary)** Is the cost of degraded lip-sync larger for an unfamiliar
   accent than for a familiar one?

**Hypotheses.**
- **H1 (primary, interaction):** the lip-sync cost (Degraded − Synchronised)
  is larger for the unfamiliar (French-accented) speaker than for the familiar
  (Ghanaian) speaker, on DRT reaction time, NASA-TLX workload and
  comprehension. Tested **two-sided**, because one study found *reduced*
  audiovisual benefit for non-native speech (Yi et al., 2013).
- **H2 (main effect, lip-sync):** degraded lip-sync increases load and lowers
  comprehension.
- **H3 (main effect, accent):** the unfamiliar accent increases load and
  lowers comprehension.

**Logic of the primary test (important for the viva; TECHNICAL_DECISIONS
§29).** The study does not measure where participants look. It tests whether
the *quality of visual speech* changes listening outcomes: degrading a visual
cue can only change performance if the cue was used (visual-benefit logic,
Sumby & Pollack, 1954). Visual speech is taken in without fixating the mouth:
in Paré et al. (2003) fixation position within the face did not predict the
McGurk effect, which was lessened only beyond 10–20° from the mouth and
vanished only at 60°. Participants who ignore the speaker contribute no
lip-sync effect, which biases results toward the null, not toward a false
positive. Claim: *visual speech matters more for the unfamiliar accent.* Do
not claim: *participants looked at the lips more.*

---

## 3. Design

### 3.1 Factors
- **2 × 2 fully within-subject design.** Every participant experiences all
  four conditions.
- **Accent familiarity:** Familiar = Ghanaian-accented English; Unfamiliar =
  French-accented English. Both speakers are accented; the factor is the
  listener's familiarity. Familiarity is a listener trait (prior exposure),
  so it is also **measured** per participant at the end (Adank et al., 2009;
  Witteman et al., 2013).
- **Lip-sync fidelity:** Synchronised vs Degraded. The degradation is baked
  into the rendered video, so it can't vary with device performance.
  Operational definition: audio leading the lip movements by **200 ms**.
  For context:
  audio-leading offsets are detectable from about +45 ms and become
  unacceptable beyond about +90 ms (ITU-R BT.1359-1), and the audiovisual
  integration window is asymmetric, tolerating much less audio lead than lag
  (van Wassenhove et al., 2007). An audio lead of 200 ms is therefore beyond
  the detection threshold, which is the intended property of the Degraded
  condition.

### 3.2 Stimuli
- **8 lecture clips**, each a different, self-contained segment of one
  psychology text (*OpenStax Psychology 2e*, Section 2.2, CC BY 4.0;
  attribution required in the thesis and given in the debrief). No segment is
  repeated across conditions. Segments are independent (none assumes another
  was heard), so order counterbalancing cannot disrupt comprehension.
- **2 clips per condition cell:**

  | Cell | Accent | Lip-sync | Clips (served as) |
  |---|---|---|---|
  | 1 | Ghanaian (familiar) | Synchronised | g1 (v06), g2 (v01) |
  | 2 | Ghanaian (familiar) | Degraded | g4 (v07), g5 (v04) |
  | 3 | French (unfamiliar) | Synchronised | f2 (v08), f3 (v03) |
  | 4 | French (unfamiliar) | Degraded | f4 (v02), f6 (v05) |

- **Speaker:** the same pre-rendered virtual speaker (rendered in Unreal
  Engine on a green screen) and framing in every clip, so only the voice and
  accent differ between accent conditions.
- **Length:** 149.7–169.3 s per clip (about 21.5 min of video in total).
- **Encoding:** H.264 High, CRF 20, preset slow, 1280 × 720, 30 fps,
  yuv420p, `+faststart`; **audio stream copied bit-for-bit**, so
  audio–video timing (the manipulated variable) is unchanged (start times and
  durations match the originals within 0.2 ms). Visually near-lossless
  (whole-frame SSIM 0.995; face region about 0.98). About 160 MB in total.
  Originals kept.
- **Blinding in delivery:** files are served under neutral names (`v01`–`v08`)
  that reveal nothing about condition; the mapping is in
  `src/config/stimulusConfig.json`.
- **Practice clip:** a separate 18-second clip (not one of the 8), trimmed at a
  natural pause from an earlier test clip (`practice_v2.mp4`).
- **Limitation (nesting):** each segment exists in only one condition, so
  segment difficulty can't be fully separated from condition. Remedy in the
  analysis: crossed random effects for clip (§10).

### 3.3 Counterbalancing
- **Condition order:** balanced Latin square of order 4 (Williams, 1949), so
  every condition follows every other exactly once (controls first-order
  carry-over). Rows (cells as numbered above): [1,2,4,3], [2,3,1,4],
  [3,4,2,1], [4,1,3,2].
- **Two blocks, mirrored (ABBA):** the second four videos reverse the first
  four, so each cell's two clips are separated and appear once in each half.
- **Clip order within a cell** alternates every 4 participants, giving **8
  sequences** (`condition_order_index` 0–7). Each clip appears in the first
  half of the session in exactly 4 of the 8 sequences.
- **Assignment:** deterministic by enrolment number
  (`enrollment_sequence`), not random, so small samples can't clump by chance.
  Sessions abandoned before the videos still use up a sequence, so sequences
  are unevenly represented among completers; report the distribution and
  include video position in the analysis.

---

## 4. Participants

- **Recruitment:** online, by invitation link shared through university and
  personal networks (WhatsApp, email); the invitation names the University of
  Ghana and gives a university contact address. Participants take part
  unsupervised on their **own smartphones**. In-person sessions were not used.
- **Eligibility** (stated in the consent): normal or corrected-to-normal
  vision and hearing; a smartphone with a working back camera and motion
  sensor (checked automatically); headphones. ⚠️ Minimum age: the form accepts
  16+, the invitation says 18+; confirm against the ethics approval.
- **Consent:** first screen, before any device check; short summary plus full
  terms (what participants do, data handling including server IP logging,
  retention, rights, contact). Two required ticks: eligibility and consent.
- **Anonymity:** no name or contact details collected; an auto-generated code
  (`P-XXXXXX`) identifies the participant for withdrawal requests. Codes are
  deleted when the findings are complete; only anonymised data is kept.
- **Sample size** (⚠️ confirm target):
  - Minimum **24 usable participants** (3 full rounds of the 8 sequences).
    Each participant gives about 76 DRT reaction times per condition, so 24
    exceeds the 1,600-observations-per-condition guideline for RT designs
    (Brysbaert & Stevens, 2018).
  - Target **32–48**: a within-subject effect of d = 0.4 needs about 52
    participants for 80% power (Brysbaert, 2019). An attenuated interaction
    (the H1 pattern) needs roughly four times the sample of a simple effect
    (Simonsohn, 2014), and with only 8 clips power plateaus as participants
    are added (Westfall, Kenny & Judd, 2014).
  - Justified as a **resource constraint plus a sensitivity analysis**
    (Lakens, 2022): report which effect sizes the final sample can detect.
- **Status (9 Nov 2026):** 62 opened, 58 sessions started, 18 completed,
  17 usable (1 excluded by the participant rule). Participant #1 is the
  researcher's own run (kept; sensitivity analysis without it).

---

## 5. Apparatus and platform

### 5.1 Why mobile WebAR (and not a native app)
- The study began as a native Unity/ARFoundation app. It was ported to a
  browser-based WebAR app because of hardware and rendering limits in the
  native build and the project timeline; the browser also removes app
  installation, so participants can use their own phones. The Unity app was
  the functional blueprint: state machine, logging fields and flow were ported,
  not redesigned.
- Cost: less device control than a native app (notifications can't be
  blocked; browser-dependent timing), addressed by the controls in §8.

### 5.2 The AR view
- **Rear-camera passthrough** with the speaker video drawn on a plane in 3D
  (three.js / WebGL). A GLSL chroma-key shader (ported from the Unity shader;
  green-dominance keying with a luminance guard and despill) removes the green
  background.
- **3 degrees of freedom on every phone** (rotation from the motion sensors),
  **no WebXR**: iPhone browsers don't support WebXR, and using 6-DoF on
  Android only would make AR quality depend on the device. The speaker stays
  fixed in direction, not position.
- **Placement:** the speaker is placed 2 m ahead only once the phone is held
  roughly upright (camera within 30° of horizontal for 0.4 s), so it never
  appears at the floor or ceiling.
- **Framing:** a fixed 60° vertical field of view is assumed (web pages can't
  read the camera's). The video plane covers the screen and is zoomed **1.3×**
  on the face (face centre at 32.5% of frame height). The speaker fills a
  constant fraction of the screen on every phone; physical size varies with
  screen size (logged).
- **Rendering:** pixel ratio capped at 2× (3× was tested; no visible gain
  because the 720p source is the limit, and more GPU heat). Mean frame rate is
  logged per clip as a throttling check (all sessions so far ~60 fps).

### 5.3 Device requirements and automatic check
Run before anything else; each check is a functional probe, not an
API-presence guess:
- 3D graphics (WebGL);
- H.264 MP4 playback;
- back camera actually delivering frames (≥ 5 frames in 1.2 s);
- motion sensor delivering data within 2 s (iPhone permission requested);
- ≥ 400 MB free storage for the videos (fails in private browsing).

Supported in practice: recent iPhone Safari and Android Chrome; tablets that
pass the checks are accepted (2 so far; screen size logged).

### 5.4 Front camera and gaze tracking (planned, then removed)
- Front-camera gaze tracking (MediaPipe Face Landmarker) was implemented to
  measure lip-looking. It was **removed for all participants** on 14 October
  2026 because: iPhone browsers cannot run front and back cameras together
  (WebKit limitation); browser gaze accuracy (about 2–5°) cannot separate eyes
  from mouth, which are 3–5° apart on screen (Vehlen, Standard & Domes, 2022;
  Orquin & Holmqvist, 2018); and head orientation cannot index the small
  eye–mouth shift (Freedman, 2008). Every participant now runs the identical
  back-camera-only procedure. The code remains behind a switch
  (`FRONT_CAMERA_ENABLED = false`).

---

## 6. Measures

### 6.1 Cognitive load, behavioural: Detection-Response Task (ISO 17488)
A secondary-task probe gives a direct, continuous measure of spare attention
during each clip (dual-task paradigm; Brünken, Plass & Leutner, 2003).

| Parameter | Value | Source |
|---|---|---|
| Stimulus | single red dot, fixed peripheral position (8% from left, 10% from top), 28 px with dark outline | ISO 17488 visual DRT (position/size: design choice) |
| Interval (onset to onset) | uniform random 3–5 s | ISO 17488 |
| Duration | 1 s, or until response | ISO 17488 |
| Response | tap anywhere on the screen | touchscreen equivalent of the standard's separate response button |
| Valid response | 100–2,500 ms after onset (**Hit**) | ISO 17488 |
| Too early (< 100 ms) | **Premature**, scored as a miss | ISO 17488 |
| No response by 2,500 ms | **Miss** | ISO 17488 |
| Tap with no dot showing | **False alarm** (logged) | ISO 17488 practice |
| Runs | only while the clip is playing; an unresolved probe at a pause is dropped | design choice |

- **Timing precision:** onset is stamped on the animation frame the dot is
  drawn (Bridges et al., 2020); response time comes from the touch event's
  own timestamp; one monotonic, sub-millisecond clock
  (`performance.timeOrigin + performance.now()`).
- **Outcomes:** reaction time of hits (median per clip, or probe-level in the
  model) and hit rate. Hit rate is at ceiling (~97.5%), so RT is the
  informative DRT measure.
- **Practice:** 18-second practice clip with the DRT; feedback; repeat
  required if hit rate < 50% (up to 3 rounds), following ISO 17488's
  "practise until comfortable".
- **Baseline:** 30 s DRT-only with the speaker shown paused and silent (same
  visual scene), counted only while the phone is pointed at the speaker;
  logged as `block = baseline`. Absorbs per-device timing lag (Anwyl-Irvine et
  al., 2021).
- **Why a visual DRT:** an auditory probe would compete with the speech
  channel (Brünken et al., 2004); vibration (tactile DRT) is unavailable in
  iPhone browsers; continuous tapping (rhythm method; Park & Brünken, 2015)
  competes with holding the phone. Limitation: a visual DRT also picks up
  visual load (Stojmenova & Sodnik, 2018).

### 6.2 Cognitive load, subjective: Raw NASA-TLX
- All six subscales, standard wording ("the task"), Performance anchors
  reversed (Perfect → Failure) as in the original (Hart & Staveland, 1988);
  unweighted mean (Raw TLX; Hart, 2006).
- **After every clip**, before the quiz, so the rating is closest to the
  video and can't absorb the quiz's difficulty; immediate ratings differ from
  delayed ones (Schmeck et al., 2015).
- **Deviation to report:** 1–7 scale (not 0–100/21 points) to fit a phone
  screen; all six items on one screen, as on the paper rating sheet.

### 6.3 Comprehension
- Researcher-written four-option multiple-choice items based on the narrated
  content; 6 written per clip, selected so each is answerable only from its
  own clip (overlapping segments: g4/g5, f6/g1, f3/f4). Item-writing review
  following Haladyna, Downing & Rodriguez (2002) (absolute words and length
  cues balanced). Answer order shuffled per presentation and logged.
- **2 questions per clip** (16 per participant). Participants #1–#10 saw 3;
  the third was dropped on 19 October to shorten the session. Question order
  is fixed, so the first two are identical for everyone. **Scoring rule:
  proportion correct over questions 1–2 (`question_index` 0–1) for all
  participants.**
- Also logged: response time, time to first selection, answer changes.
- ⚠️ **Item screening (pending approval):** drop any question answered
  correctly below chance (25%) across participants; report with and without.
  Currently this applies only to g5 question 2 (2 of 13 correct); f3's two
  items are hard (31–38%) but above chance.

### 6.4 Background questionnaire (after consent)
Age; gender (optional: Male / Female / Prefer not to say); English first
language (yes/no); if no, first language(s) (optional, for a shared-L1 check;
Bent & Bradlow, 2003) and self-rated English level (Fluent / Advanced / Upper
intermediate / Intermediate / Elementary / Beginner, stored as CEFR C2–A1);
current status; highest qualification; AR/VR experience. Reporting follows
APA JARS-Quant.

### 6.5 Per-clip integrity self-report
"Were you interrupted or distracted during that video?" (No / Briefly / Yes)
and "Did you change the volume?" (No / Yes). Notifications over the page can't
be detected by a web page, so they are self-reported.

### 6.6 End-of-study questionnaire (funnel order)
1. **Awareness probe first** (optional free text): "What do you think this
   study was testing?" Asked before any specific question so later items
   can't suggest the answer (funnel debriefing; Bargh & Chartrand, 2000).
2. **Accent exposure:** "Before today, how often did you hear English spoken
   with each of these accents?" Never / Less than once a month / About monthly
   / About weekly / Daily or almost daily (concrete anchors, Schaeffer, 1991;
   per-variety exposure as in LEAP-Q, Marian et al., 2007). Study accents
   hidden among four distractors (Indian, southern British, American,
   Nigerian), shuffled.
3. **Per study accent:** comprehensibility (1 = extremely easy, 9 = impossible
   to understand) and accentedness (1 = no accent, 9 = very strong), Munro &
   Derwing (1995) scales.
4. **Lip-sync noticing:** "Did you notice the speaker's lip movements not
   matching the speech?" Never / In a few videos / In about half the videos /
   In most videos. (From memory, so it can't be tied to a condition: a
   limitation.)

Manipulation checks are asked once at the end rather than after every clip,
because repeated checks can cue the manipulation and alter the effect
(Hauser, Ellsworth & Gonzalez, 2018).

### 6.7 Process data (data quality, covariates)
Phone direction at 5 Hz (rotation and angle from the speaker), every
play/pause with its reason, browser events (visibility, focus, orientation,
fullscreen, wake lock, device changes), state transitions, frame rate,
headphone type and screening results, device details.

---

## 7. Procedure

Strict linear flow; each step advances only on completion; no going back.

| # | Step | Content | Typical time |
|---|---|---|---|
| 1 | Consent | summary + full terms; eligibility and consent ticks | ~1 min |
| 2 | Device check | §5.3 (one camera prompt; motion permission on iPhone) | ~0.5 min |
| 3 | About you | background questionnaire (§6.4); participant code shown | ~1 min |
| 4 | Checklist | Do Not Disturb on; other apps closed and staying on the page; seated in a quiet place; battery ≥ 50% or charging (battery level shown where the browser allows) | ~1 min |
| 5 | Headphones | type: wired (preferred) / Bluetooth (allowed, recorded) / none (not allowed) | |
| 6 | Volume | play a tone, set a comfortable level, don't change it afterwards | |
| 7 | Headphone screen | Woods et al. (2017): 6 trials of three 200 Hz tones, pick the quietest; pass ≥ 5/6; 2 attempts; "Play again" allowed; next trial plays automatically | ~1 min |
| 8 | Instructions | sit at a table, elbows resting if possible; hold the phone upright about a forearm's length away; keep it pointed at the speaker and look at the face; tap anywhere when the red dot appears | |
| — | Download | ~160 MB of videos downloads in the background from step 2 onwards and must finish before step 9 | 0–24 min (network) |
| 9 | DRT practice | 18 s practice clip + feedback | ~0.5 min |
| 10 | DRT baseline | 30 s, speaker paused and silent | ~0.5 min |
| 11 | 8 × trial | "Video N of 8 – Ready?" → speaker placed when phone upright → clip with DRT → "Continue to questions" → NASA-TLX → 2 comprehension items → 2 integrity items | ~5–6 min each |
| — | Break | before video 5: suggested 60 s rest (countdown; can continue any time); length logged | ~1 min |
| 12 | End questionnaire | §6.6, 4 pages | ~2–3 min |
| 13 | Debrief | explains the lip-sync and accent manipulations and the red dot; asks participants not to discuss; shows the participant code; confirms all data saved | |

**Observed duration** (2-question version): median 56 min, range 33–86 min.
⚠️ The consent screen says 35–40 min and the invitation 45 min; the thesis
must report the observed duration, and the ethics implication of the
understated time should be addressed.

---

## 8. Standardisation and data-quality controls

### 8.1 Playback rules (TECHNICAL_DECISIONS §6, §27)
The clip plays only while all of these hold; otherwise it pauses with a
message and resumes from the exact frame. Checked every frame, in order; the
first failing rule is logged as the reason.

| Rule | Pauses when | Logged reason |
|---|---|---|
| Stay on the page | tab hidden (app switch, lock) | `page_hidden` |
| Keep the page in focus | another panel or window takes focus | `window_blur` |
| Hold the phone upright | landscape | `orientation` |
| Point at the speaker | more than 12° from the face for ≥ 0.5 s | `aim_away` |

Plus: clips fully downloaded before the study (no streaming); one viewing, no
replay or seeking; DRT runs only during playback; pause time counts only after
first play; "bring the speaker back" (recenter) only while paused, counted;
stuck-playback recovery and buffering logged. Gaze-based rules exist in code
but are disabled for everyone (`GAZE_PAUSES_PLAYBACK = false`), so playback
rules are identical on every phone.

### 8.2 Session controls
- Back button blocked; a reload ends the session (no resuming).
- Inactivity: warning at 8 min, session ends at 10 min (a playing video counts
  as activity).
- Screen wake lock held; fullscreen and portrait lock requested (Android;
  unsupported on iPhone, logged).
- Notifications can't be blocked by a web page: instruct (checklist), detect
  (pauses and focus events), ask (self-report).
- Fixed dark theme on every phone; neutral page title; no condition
  information visible anywhere before the debrief.

### 8.3 Exclusion criteria (frozen before data collection, version `2026-10-14-v1`)
Applied automatically at the end of every clip and stored with the raw data,
so criteria can be re-applied (Anwyl-Irvine et al., 2020).

| Level | Exclude if |
|---|---|
| Clip | any time hidden or unfocused during playback |
| Clip | pointed away > 20% of (watched + paused) time |
| Clip | DRT hit rate < 50% (secondary task not performed) |
| Clip | not played to the end |
| Participant | > 2 excluded clips |
| Participant | headphone screen failed (session ends) |

So far (9 Nov): 11 of 144 clips from completed sessions excluded, 8 of them
from one participant (#131, excluded: did the DRT in practice and baseline
but not during the videos). Among the 17 usable participants, 3 of 136 clips
are excluded (#27: 1 for pointing away; #138: 2, pointing away and leaving
the page).

---

## 9. Software architecture and infrastructure

### 9.1 Stack
- **Front end:** Next.js 16.3 (App Router) with React 19.2, TypeScript;
  three.js 0.186 for WebGL/AR; custom device-orientation controls; a GLSL
  chroma-key material.
- **Back end:** Next.js API route handlers (serverless functions), input
  validation with zod 4, database access with supabase-js 2 using a
  server-only key.
- **Database:** Supabase (managed PostgreSQL). Row-Level Security enabled on
  every table **with no policies**, so the browser's public key can read or
  write nothing; all access goes through the server routes. Foreign keys and
  check constraints on every table.
- **Hosting:** Vercel (production URL `listening-study-xi.vercel.app`);
  development test pages redirect to the study in production.
- **On-device storage:** IndexedDB (via `idb`) for the offline data queue and
  the downloaded videos (persistent storage requested).
- **Testing:** automated end-to-end walkthroughs with Playwright on a
  phone-sized browser; typecheck and lint on every change.

### 9.2 Data path (no data loss by design)
1. Every record is written to an on-device queue (IndexedDB) **before** any
   network attempt.
2. A background sync sends queued records every 5 s and on reconnect/focus,
   with 15 s timeouts and retries with backoff.
3. Every record carries a unique idempotency key minted once and reused on
   every retry; the server upserts on that key, so retries can't create
   duplicates.
4. The debrief keeps syncing and shows "Saving your responses (N left)" until
   the server has confirmed everything.

(Side effect to report: re-sent registration requests consume enrolment
numbers, so enrolment numbers have gaps.)

### 9.3 Database tables (`DATA_DICTIONARY.md`)
`participants`, `sessions`, `trials`, `dual_task_logs`, `nasa_tlx_scores`,
`comprehension_responses`, `trial_self_reports`, `trial_summaries`,
`post_experiment_responses`, `playback_events`, `orientation_logs`,
`session_events`, `experiment_state_log` (plus `gaze_samples`,
`calibration_attempts`, `manipulation_checks`: empty or legacy since gaze was
removed). Unit hierarchy: participant → session → 8 trials → per-trial
records. Every timestamped table stores both an epoch time and a monotonic
time from the same high-resolution clock.

### 9.4 Code structure (for an appendix)
- `src/app/experiment/page.tsx`: the participant flow (stage orchestration).
- `src/components/WebARView.tsx`: AR view, placement, playback rules, logging.
- `src/components/DualTaskProbe.tsx`: the DRT.
- `src/components/CompatibilityGate.tsx`, `AssetPreloader.tsx`.
- `src/components/screens/*`: consent, setup, checklist and headphone screen,
  DRT practice/baseline, TLX, quiz, self-report, end questionnaire, debrief.
- `src/lib/`: counterbalancing, offline queue and sync, clocks, headphone
  screen, trial integrity and exclusion, session integrity, strict flow.
- `src/config/`: stimuli, comprehension questions, questionnaire options,
  exclusion criteria, presentation settings.
- `src/app/api/*`: one route per table; `sql/schema.sql`: the full schema.

### 9.5 Data management
- Exports: full CSV/JSON backups of every table with row counts and
  checksums (`<data-export-dir>/export_YYYY-MM-DD`); recommended off-device
  copy.
- Privacy: no names or contact details; participant codes deleted when the
  findings are complete; hosting provider logs IP addresses (stated in the
  terms). ⚠️ Add the ethics approval reference.

---

## 10. Analysis plan

- **Data:** usable participants only; excluded clips removed; comprehension
  scored on questions 1–2.
- **Models** (⚠️ software to decide; R with `lme4`/`glmmTMB` and `emmeans` is
  the standard choice):
  - **DRT RT:** linear mixed model on hit RTs (probe level, or log-transformed;
    or per-clip medians), fixed effects accent × lip-sync, crossed random
    intercepts for participant and clip, by-participant random slopes where
    the model converges. RT relative to each participant's baseline as a
    secondary analysis.
  - **NASA-TLX:** linear mixed model at clip level, same structure.
  - **Comprehension:** logistic mixed model on item-level correctness, random
    intercepts for participant and item/clip.
  - **Primary test:** the accent × lip-sync interaction; follow-up simple
    effects (lip-sync cost within each accent).
- **Covariates:** headphone type (Bluetooth adds latency of the same order as
  the manipulation), video position (counterbalancing imbalance, fatigue),
  prior exposure to each accent, device (random effect or covariate).
- **Sensitivity analyses:** without the researcher's run (#1); without
  tablets (#89, #133); wired headphones only; comprehension with and without
  below-chance items.
- **Power:** simulation-based sensitivity analysis on the final data (e.g.
  `simr`; Kumle, Võ & Draschkow, 2021) to report detectable effect sizes.
- **Reporting:** a non-significant interaction at this sample size is
  inconclusive, not evidence of no effect; report estimates with confidence
  intervals.

---

## 11. Ethics
- Voluntary, anonymous, withdrawal by participant code until findings are
  complete.
- Deception by omission: the lip-sync and accent manipulations are not
  described in advance (so participants don't watch for them) and are fully
  explained in the debrief.
- OpenStax content used under CC BY 4.0 with attribution.
- ⚠️ Ethics committee name and reference; minimum age; stated duration.

---

## 12. Development history (for a design/implementation section)

| Date | Change | Why |
|---|---|---|
| Phase 1–4 | Native Unity app → mobile WebAR port | hardware limits, timeline, recruitment reach |
| Phase 4 | DRT redesigned to ISO 17488 (was 8–15 s, tap-the-dot) | standard timing; RT measured detection, not aiming |
| 6 Oct | Questionnaire redesign; manipulation checks moved to the end; TLX before quiz | every item must feed an analysis |
| 8 Oct | Real stimuli; re-encoding; counterbalancing extended to 8 sequences; 3 quiz items per clip; single halfway break; timing review | validated pacing; shorter session |
| 8–12 Oct | iPhone dual-camera limit found; "pointing mode" for one-camera phones | WebKit can't run two cameras |
| 12 Oct | Gaze no longer pauses playback; calibration failure no longer ends a session; awareness probe moved first; consent/device-check fixes | identical rules for all; funnel debriefing |
| 14 Oct | Front camera removed for everyone; face zoom 1.3; table/elbows instruction; exclusion criteria frozen (v1); deployed | measurement precision; uniform procedure |
| 18 Oct | **Data collection starts** | |
| 19 Oct | From participant #12: 2 quiz items per clip; 18 s practice (was ~33 s) | sessions were 51–56 min |

---

## 13. Limitations (current list)
1. Small sample relative to what an attenuated interaction needs (§4).
2. Clips nested within conditions; item difficulty differs by clip (g5 Q2
   below chance; f3 hard).
3. Uncontrolled environment (online, own phones): lighting, noise,
   notifications only instructed, detected or self-reported.
4. Bluetooth headphones permitted (most participants), adding latency that
   can blur the synchronised condition; covariate.
5. Headphone screen rejects ~40% of those who take it; the sample is limited
   to people who passed (selection), and many failures look like one-earbud or
   Mono Audio listening.
6. Visual DRT on a visual primary task; ISO 17488 adapted from driving.
7. Browser timing carries device-dependent lag; within-participant contrasts
   only; baseline per participant.
8. 3-DoF AR (rotation only); assumed field of view; physical speaker size
   varies with screen size.
9. No measure of where participants looked (gaze removed); the claim is about
   visual speech availability and effect (§2).
10. Lip-sync noticing asked from memory, not per condition.
11. 720p source: face enlarged ~4× on screen (soft image); dark under-chin
    shadow in the original render.
12. Protocol change mid-collection (19 Oct; quiz items and practice length);
    the researcher's own session included.
13. Session longer than the ~45 min online guideline (Gagné & Franzen, 2023);
    consent understated the time.

---

## 14. To confirm before writing (⚠️)
1. Lip-sync degradation: 200 ms audio lead (confirmed).
2. Target sample size (32? 40–48?).
3. Minimum age (16 vs 18) per ethics approval.
4. Item-screening rule for comprehension (approve and record before more
   data).
5. Analysis software.
6. Ethics committee and reference number.
7. How to address the stated vs observed session duration.

---

## 15. Key references (full list in `LITERATURE_REGISTER.md`)
Adank et al. (2009); Anwyl-Irvine et al. (2020, 2021); Bargh & Chartrand
(2000); Bent & Bradlow (2003); Bridges et al. (2020); Brünken, Plass &
Leutner (2003, 2004); Brysbaert (2019); Brysbaert & Stevens (2018); Clarke &
Garrett (2004); Freedman (2008); Gagné & Franzen (2023); Haladyna, Downing &
Rodriguez (2002); Hart (2006); Hart & Staveland (1988); Hauser, Ellsworth &
Gonzalez (2018); Hincapié-Ramos et al. (2014); ISO 17488:2016; ITU-R
BT.1359-1 (1998); Kumle, Võ & Draschkow (2021); Lakens (2022); Marian et
al. (2007); Munro & Derwing (1995); OpenStax (2020) *Psychology 2e*; Orquin &
Holmqvist (2018); Paré et al. (2003); Park & Brünken (2015); Ross, Russell &
Helton (2014); Schaeffer (1991); Schmeck et al. (2015); Simonsohn (2014);
Stojmenova & Sodnik (2018); Sumby & Pollack (1954); van Wassenhove, Grant &
Poeppel (2007); Vehlen, Standard & Domes (2022); Westfall, Kenny & Judd
(2014); Williams (1949); Witteman et al. (2013); Woods et al. (2017); Yi et
al. (2013).
