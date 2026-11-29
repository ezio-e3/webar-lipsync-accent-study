# Final pre-pilot review (2026-10-08)

Eight review perspectives on the whole study: flow, code, setup and method.
Evidence: an automated walkthrough on a phone-sized browser (iPhone 14
viewport, simulated cameras and motion sensor) from consent through the
headphone check, screenshots of every screen reached, a full code read of
the remaining screens, the API and the database, and earlier on-device
testing by the researcher.

**Verdict: ready for pilot testing**, provided the *Before pilot* items at
the end are done. ✅ = fixed in this review · ⚠️ = open (owner noted) ·
✔ = checked and fine.

---

## 1. Layman (someone who's never seen a research study)
- ✅ Jargon removed from participant-facing text: "pseudonymous ID" → "a
  code, never your name"; "AR avatar" → "the speaker"; device check rewritten
  ("WebGL", "simultaneous front+rear camera access" → "3D graphics", "front
  and back cameras together"); "Complete Exercise" → "Continue to questions".
- ✅ Eligibility wording clarified ("glasses, contact lenses or a hearing aid
  are fine").
- ✔ Duration (45–50 min), voluntary participation, withdrawal and the code's
  purpose are stated before anything starts.
- ⚠️ "Augmented reality" is used once in the consent text without
  explanation. Acceptable; the instructions describe it in plain terms.

## 2. Participant (doing it on their own phone)
- ✅ Checkbox text now lines up beside its box (it wrapped underneath).
- ✔ No blank or frozen-looking screens: "Starting the camera…", "Loading the
  video…", "Placing the speaker in front of you…", "Saving your responses…".
- ✔ Orientation throughout: "Video N of 8", "About the video you just watched
  · Question 1 of 3", one guided halfway break, practice feedback.
- ✔ Mis-taps correctable (select-then-Next); double taps can't skip items.
- ✔ Back button blocked (verified in the walkthrough: Back stayed on
  "Headphone check (1 of 6)").
- ⚠️ **Time before the first real video is long**: consent → device check →
  about you → 7 checklist items → headphones → volume → 6-tone check →
  instructions → download → calibration → practice → 30 s baseline. Each step
  is justified, but **time it in the pilot**. If it is over ~12 min, consider
  shortening the practice clip first.

## 3. Peer (fellow researcher reviewing the protocol)
- ✅ **Data dictionary** added (`DATA_DICTIONARY.md`): every table and column,
  units, the DRT scoring rules, and the analysis unit.
- ✔ Reproducibility: condition sequence stored per session; exclusion
  criteria versioned on every trial; face-model hash per session; stimuli
  re-encoded with documented settings and originals kept; every decision
  with its source in `TECHNICAL_DECISIONS.md` / `LITERATURE_REGISTER.md`.
- ✔ Counterbalancing verified (8 sequences; each clip early in exactly half).
- ⚠️ **Pre-register** hypotheses, DVs, exclusion rules and the GLMM before
  the main data collection (e.g. OSF). The exclusion config is already
  written for this.
- ⚠️ Write the export/analysis queries once pilot data exist; check that
  every DV in the analysis plan can be computed from the dictionary.

## 4. Professor (supervisor / examiner)
- ✅ **Blinding leak fixed:** the headphones screen said "This study is about
  how speech and lip movements line up", revealing the manipulation before
  the task. It now says "Good, consistent sound matters for this study".
  Everything else (consent, instructions, download screen, filenames, tab
  title) was checked and reveals nothing.
- ✔ Design defensible and documented: 2×2 within, Williams Latin square,
  ISO 17488 DRT with practice + baseline, Raw NASA-TLX, Munro & Derwing
  scales, Woods et al. headphone screen, pre-set exclusion criteria,
  debrief explaining the deception-by-omission.
- ⚠️ **Sample size justification** is not yet written. Use simulation-based
  power for the GLMM (participants × clips), anchored on pilot effect sizes;
  cite Brysbaert & Stevens (2018).
- ⚠️ **Operational definition of "Degraded"** (what was done to the lip-sync,
  e.g. offset in ms) is still to be written into the methods.
- ⚠️ Known, documented limitations to state: clips nested within conditions
  (clip random effect); residual g4/g5 content overlap within one cell;
  end-of-study lip-sync check can't be tied to a condition; visual DRT on a
  visual primary task; session slightly over the 45 min online guideline.
- ⚠️ Ethics: replace the placeholder consent and debrief wording with the
  approved text. The information sheet should mention that server logs
  record IP addresses (hosting provider) and state the data-retention period.

## 5. Systems designer
- ✔ Architecture: offline-first queue (IndexedDB) + idempotent upserts;
  service key server-only; RLS on with zero policies; uploads continuously
  during the session; debrief confirms everything is saved.
- ✅ The inactivity limit could end a session **during the video download**
  (175 MB on a slow connection can take >10 min with no touches). The download
  is now excluded.
- ✅ **Storage check** added to the device check (≥ 400 MB free; fails in
  private browsing), and the cached videos are marked "persistent" so the
  browser shouldn't evict them mid-session.
- ✅ A session timing out mid-clip now keeps that trial's summary (flagged
  as incomplete) instead of losing it.
- ⚠️ No rate limiting on the public API (fine for link-only recruitment; see
  D17.5). No error monitoring: consider Sentry or similar for the pilot.
  Export data regularly; the Supabase free tier has limited backups.

## 6. Senior software engineer
- ✔ Typecheck, lint and production build clean. All API input validated
  (zod), foreign-keyed, idempotent (retries verified against the live API).
  Network timeouts with fallbacks; retries with backoff; no secrets in the
  client bundle.
- ✔ Explained the recurring "N Issue" badge: MediaPipe prints an INFO line
  via `console.error` ("Created TensorFlow Lite XNNPACK delegate"). Harmless,
  development server only, never shown to participants.
- ⚠️ No automated tests. The pure logic (`trialIntegrity`, gaze calibration
  engine, counterbalancing, headphone-screen scoring) was verified by
  scripts during development but has no test suite. Worth adding before any
  change after piloting.
- ⚠️ `app/experiment/page.tsx` has grown large (all stage orchestration). Fine
  for this study; split it if the flow changes again.
- ⚠️ Remove the test pages (`/ar-demo`, `/gaze-spike`, `/debug-chroma`,
  `/preload-demo`) before deploying (on the wrap-up checklist).

## 7. AR experience developer
- ✔ One 3-DoF approach on every platform (no device-dependent AR quality);
  avatar placement waits for a real sensor reading; first frame visible
  during calibration; front and back cameras auto-recover; aim gate (12°)
  with debounce; recenter only while paused and logged.
- ✅ **Frame rate per trial now recorded** (`render_fps_mean`). Dual cameras +
  WebGL + face tracking for ~45 min will heat phones and can throttle them.
  This lets the analysis check for performance drift across trial positions.
  (Run the new SQL block.)
- ⚠️ **Test on at least one iPhone** before piloting. On-device testing so far
  was on Android; iOS Safari differs in motion permission, wake lock,
  fullscreen (unsupported), audio and camera behaviour.
- ⚠️ Known chroma-key artefact near the ear/hairline (`KNOWN_ISSUES.md`),
  present in the source footage. Note it as a limitation if visible.
- ⚠️ Field of view assumed at 60°, so physical avatar size varies with screen
  size (logged in `device_info`).

## 8. UI/UX expert
- ✔ One dark theme on every phone; 44 px touch targets; 16 px text (no iOS
  zoom); safe areas below notches and the Dynamic Island; clear selected states;
  disabled states until valid; plain-language errors with a way forward on
  every failure screen.
- ✅ Consistent checkbox layout; consent button full width; device check
  restructured around what the participant cares about.
- ⚠️ Polish, not blocking: primary buttons are full width on some screens and
  auto width on others; no overall "step X of Y" during setup. Revisit after
  pilot feedback.

---

## Addendum (2026-10-08): one-camera phones
iPhones (and some Android phones) can't run the front and back cameras at
once. The device check now detects this properly, and such phones run in
**pointing mode** (same AR stimulus, aim tracking only, no gaze data). See
TECHNICAL_DECISIONS §22 for analysis implications. Decision (2026-10-12,
§26): keep pointing mode; the main hypothesis is tested behaviourally for
everyone, and gaze is an exploratory analysis on full-mode participants.

## Before pilot (must do)
1. Run the SQL block **"Final pre-pilot review (2026-10-08)"** (adds
   `render_fps_mean`); all earlier blocks must also have been run.
2. Full run-through on **one Android and one iPhone**, then
   `sql/verify_latest_session.sql`. Every table should have rows.
3. Check each of the 24 shown questions against what is actually narrated in
   its clip.
4. Replace placeholder consent and debrief wording; add the IP-logging and
   data-retention sentences.
5. Pilot plan: time to first video; guessability check (2–3 people answer
   without watching); confirm the red dot never overlaps the face; review
   exclusion thresholds, then freeze them and bump the version.

## Before main data collection
Pre-registration, power analysis, operational definition of "Degraded",
remove the test pages, and the rest of `WRAP_UP_CHECKLIST.md`.

---

## Official start (2026-10-14)

Final validation before real data collection:
- Automated end-to-end session on an iPhone-sized browser: consent → device
  check → about you (non-native English path, new level labels) → checklist →
  headphones → instructions (table/elbows, forearm's length) → practice →
  baseline → 8 videos (incl. the halfway break) → end questionnaire →
  debrief. No page errors; every upload accepted.
- Only the **back camera** is requested (`facingMode: environment`); the face
  model and WASM are not downloaded. Device check shows one "Camera" row.
- Exclusion criteria **frozen as `2026-10-14-v1`** (values unchanged from the
  draft).
- Typecheck and lint clean; production build and deploy succeeded
  (listening-study-xi.vercel.app); live bundle checked for zoom 1.3, the new
  English levels, the table/forearm wording and exclusion v1.

Researcher's launch steps:
1. Run `sql/reset_for_data_collection.sql` (empties all tables, restarts
   counterbalancing at sequence 1). Every count in its final check should be 0.
2. On every phone used for testing, clear this site's data (browser settings
   → site data for listening-study-xi.vercel.app), or don't open the study
   link on it again. Test sessions are queued on the phone and would
   otherwise upload into the clean database next time the link is opened.
3. Decide the minimum age (form accepts 16+; consent states none) and say it
   in the invitation.
4. Send the invitation.
