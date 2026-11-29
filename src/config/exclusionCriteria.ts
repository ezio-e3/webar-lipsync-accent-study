// Pre-registered trial-exclusion criteria (pre-Phase-5 review §3.1). Applied
// when each trial ends and stored on trial_summaries (excluded +
// exclusion_reasons + exclusion_criteria_version), so the raw data is always
// kept and the criteria can be re-applied differently in analysis.
//
// Objective criteria fixed BEFORE data collection, after piloting, is the
// standard online-experiment practice (Anwyl-Irvine et al., 2020, Gorilla).
// These values are the review's suggested starting point. Revisit them
// after piloting, then freeze them and bump the version before real data.
export const EXCLUSION_CRITERIA = {
  // Frozen for official data collection (2026-10-14). Values unchanged from
  // the draft; any later change must bump this version.
  version: "2026-10-14-v1",
  // The page was hidden or lost focus while the stimulus should have been
  // playing (app switch, notification shade, screen lock). Any amount
  // breaks the "uninterrupted exposure" condition.
  maxPageHiddenOrBlurMs: 0,
  // Fraction of the trial's playback time spent paused because the
  // participant looked away (gaze_away) or pointed the phone away
  // (aim_away), relative to watched + paused time. While
  // GAZE_PAUSES_PLAYBACK is false (presentationConfig.ts) only aim_away
  // pauses occur, so this rule is identical for full and pointing mode.
  maxLookAwayFraction: 0.2,
  // ISO 17488 hit rate = hits / probes resolved. Below this, the probe RT
  // for the trial isn't a usable load measure (participant not doing the
  // secondary task).
  minProbeHitRate: 0.5,
  // The whole clip must have been played to the end.
  requireVideoCompleted: true,
} as const;

// Participant-level rules (applied in analysis, documented here so all
// criteria live in one place): exclude a participant if more than this many
// trials are excluded, or if the headphone screen was not passed (the
// session can't continue in that case anyway).
export const PARTICIPANT_EXCLUSION = {
  maxExcludedTrials: 2,
} as const;
