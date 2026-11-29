// Questionnaire content and scales - see docs/PHASE5_EVALUATION.md for why
// each item exists and where each scale comes from.

// End-of-study accent exposure list (PHASE5_EVALUATION §1.2). The two study
// accents are hidden among distractors (shown in a shuffled order) so the
// question doesn't reveal which accents were manipulated; only the two
// `study` entries are analysed.
export interface AccentListItem {
  key: string;
  label: string;
  study?: "Familiar" | "Unfamiliar";
  // How the end-of-study ratings page names this accent's speaker.
  speakerDescription?: string;
}

export const ACCENT_LIST: AccentListItem[] = [
  { key: "ghanaian", label: "Ghanaian English", study: "Familiar", speakerDescription: "the speaker with a Ghanaian accent" },
  { key: "french", label: "French-accented English", study: "Unfamiliar", speakerDescription: "the speaker with a French accent" },
  // 4 distractors (timing review 2026-10-08: was 6) - still enough that
  // the 2 study accents aren't singled out, with fewer rows to answer.
  { key: "nigerian", label: "Nigerian English" },
  { key: "british", label: "British English (southern England)" },
  { key: "american", label: "American English" },
  { key: "indian", label: "Indian English" },
];

// "Before today" anchored, concrete-frequency exposure scale - concrete
// anchors instead of vague quantifiers ("hardly ever", "sometimes"), whose
// meaning varies across respondents (Schaeffer, 1991).
export const EXPOSURE_FREQUENCY = [
  "Never",
  "Less than once a month",
  "About monthly",
  "About weekly",
  "Daily or almost daily",
] as const;

// Munro & Derwing (1995) 9-point scales, asked per study accent from memory.
// Anchors as in Munro & Derwing (1995): 1 = extremely easy, 9 = impossible
// to understand (final review 2026-10-12: was "very easy" vs "extremely
// difficult", unbalanced). Verify against the paper before citing.
export const COMPREHENSIBILITY_SCALE = { min: 1, max: 9, low: "Extremely easy to understand", high: "Impossible to understand" } as const;
export const ACCENTEDNESS_SCALE = { min: 1, max: 9, low: "No accent", high: "Very strong accent" } as const;

export const LIP_SYNC_NOTICED = ["Never", "In a few videos", "In about half the videos", "In most videos"] as const;

// Background questionnaire options (PHASE5_EVALUATION §2).
export const CURRENT_STATUS = ["Undergraduate student", "Postgraduate student", "Working professional", "Other"] as const;
export const HIGHEST_QUALIFICATION = ["Secondary school", "Bachelor's degree", "Master's degree", "Doctorate", "Other"] as const;
export const GENDER = ["Male", "Female", "Prefer not to say"] as const;
export const AR_VR_EXPERIENCE = ["Never", "A few times", "Regularly"] as const;

// DRT practice and baseline blocks (ISO 17488 procedure: practise until
// comfortable, then a DRT-only baseline the loaded conditions are compared
// against). Baseline time only counts while the participant is aimed at /
// looking at the paused avatar, same gate as the trials.
export const DRT_BLOCKS = {
  // 30 s (~7-8 probes at the 3-5 s ISO interval), shortened from 60 s at
  // the researcher's request (2026-10-06) and presented as the final step of
  // the practice rather than a separate block.
  baselineActiveMs: 30_000,
  practiceRepeatBelowHitRate: 0.5,
} as const;

// Session pacing (2026-10-08, researcher asked for this to be validated -
// see TECHNICAL_DECISIONS §19):
// - ONE break, at the halfway point. A first rest break reverses the
//   vigilance decrement, a second one adds no further benefit (Ross,
//   Russell & Helton, 2014). Online sessions should stay near 30 min, 45 max,
//   because dropout rises with length (online-experiment best practice), so
//   extra break screens cost more than they give. The questionnaires after
//   every clip (~1.5-2 min, phone lowered) already rest the arm between
//   clips - continuous holding is capped at one clip (~2.7 min).
// - The break is short and guided (suggested 60 s countdown, continue any
//   time) rather than open-ended.
// - Inactivity limit on EVERY screen: after 8 min with no interaction (and
//   no video playing) an "Are you still there?" prompt appears; at 10 min
//   the session ends as timed out. Stops a participant leaving mid-study and
//   coming back hours or days later, which would break standardised
//   conditions.
export const SESSION_PACING = {
  breakAfterVideo: 4,
  suggestedBreakSeconds: 60,
  inactivityWarningMs: 8 * 60_000,
  inactivityTimeoutMs: 10 * 60_000,
} as const;
