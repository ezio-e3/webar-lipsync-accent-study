# Wrap-up checklist

Non-blocking items deferred from the pre-Phase-5 cleanup. Tick them off
here as they're done. Details are in
[TECHNICAL_DECISIONS.md §15](TECHNICAL_DECISIONS.md#15-open-items-before-final-data-collection).

## When the real stimulus videos are added
- [x] Give each of the 8 slots in `src/config/stimulusConfig.json` its own video file (no repeats), done 2026-10-08
- [x] Topic vs condition: not possible with 1 version per clip, so handled by a clip random effect in the GLMM; clip order within cells counterbalanced (TECHNICAL_DECISIONS D18)
- [x] Per-clip comprehension questions added (6 written, 3 shown per clip; TECHNICAL_DECISIONS §20)
- [x] Wording review of question options done (COMPREHENSION_WORDING_REVIEW.md), with researcher to skim the before/after table
- [ ] Check every shown question (24) is answerable from what is actually NARRATED in its clip, not just the script (g4's same-sex marriage items were not in the video)
- [ ] Pilot: 2–3 people answer the questions without watching (guessability check)
- [ ] **Credit OpenStax Psychology 2e in your thesis and the debrief. Its licence (CC BY 4.0) requires attribution.**
  - [x] Debrief: attribution line added (`DebriefScreen.tsx`, 2026-10-08)
  - [ ] Thesis: cite OpenStax (2020), *Psychology 2e*, Rice University, Section 2.2, CC BY 4.0, in the methods (stimuli) section and the reference list
- [ ] Confirm on a phone that the red DRT dot never overlaps the face (frame check suggests it sits beside the hair, clear of the face)
- [x] DRT practice clip: the earlier test clip, now `practice.mp4`
- [ ] Add a "prior knowledge of this topic" rating per video topic (PHASE5_EVALUATION §6)
- [x] Video cache version bumped to v3

## Before deploying to Vercel
- [x] Consent and debrief wording (generic, incl. IP logging and data retention), done 2026-10-08
- [x] Researcher contact (edinam.ahadzie@gmail.com) on consent and debrief, done 2026-10-08
- [ ] If the ethics board mandates specific wording, swap it in
- [ ] If recruiting openly (not by direct link), add rate limiting / a study access code to the API (TECHNICAL_DECISIONS D17.5)
- [ ] Hide or remove the test pages: `/ar-demo`, `/gaze-spike`, `/debug-chroma`, `/preload-demo`

## Before pilot (from FINAL_REVIEW.md)
- [ ] Run SQL block "Final pre-pilot review (2026-10-08)"
- [ ] Full run on one Android AND one iPhone, then `verify_latest_session.sql`
- [ ] Pilot: measure total session time and time to first video; update `STUDY_MINUTES` on the consent screen

## After piloting, before real data collection
- [ ] Pre-register (OSF): hypotheses, DVs, exclusion rules, GLMM
- [ ] Simulation-based power analysis using pilot effect sizes
- [ ] Add automated tests for the core logic before changing anything after the pilot
- [ ] Freeze the exclusion thresholds and aim-gate angle (12°); bump `EXCLUSION_CRITERIA.version`
- [ ] Verify the DRT dot size / visual angle against the full ISO 17488 text
- [ ] Define "Degraded" lip-sync operationally (e.g. ms offset) and confirm it's beyond the detection thresholds (ITU-R BT.1359; van Wassenhove et al., 2007)
- [ ] Optional: timing check of DRT onset on 2–3 target phones (Bridges et al., 2020)
