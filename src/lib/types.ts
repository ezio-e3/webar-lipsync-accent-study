export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const ACCENT_FAMILIARITY_LEVELS = ["None", "Some", "Very familiar"] as const;

export const ACCENT_CONDITIONS = ["Familiar", "Unfamiliar"] as const;
export const LIP_SYNC_CONDITIONS = ["HighFidelity", "Degraded"] as const;

export const EXPERIMENT_STATES = [
  "NotStarted",
  "ParticipantRegistration",
  "Calibration",
  "TrialRunning",
  "TrialPaused",
  "TrialCompleted",
  "ExperimentCompleted",
] as const;

export const DUAL_TASK_MODALITIES = ["Visual", "Auditory"] as const;
// Premature = response <100 ms after onset (ISO 17488: too fast to be a
// genuine detection; scored as a miss, logged separately for transparency).
export const DUAL_TASK_RESPONSE_TYPES = ["Hit", "Miss", "FalseAlarm", "Premature"] as const;
export const MANIPULATION_CHECK_LIP_SYNC = ["Matched", "Mismatched"] as const;
export const INTERRUPTION_LEVELS = ["No", "Briefly", "Yes"] as const;
export const GAZE_REGIONS = ["Away", "Lips", "Eyes", "OtherFace"] as const;

// Why the stimulus is paused, in priority order (the first failing
// condition is the one logged). See WebARView's playback gate.
export const PAUSE_REASONS = [
  "page_hidden",
  "window_blur",
  "orientation",
  "not_calibrated",
  "aim_away",
  "face_not_detected",
  "gaze_away",
] as const;
export const PLAYBACK_EVENT_TYPES = ["play", "pause", "ended", "waiting", "stalled", "stuck_recovery"] as const;
export const HEADPHONE_TYPES = ["Wired", "Bluetooth", "None"] as const;

export type CefrLevel = (typeof CEFR_LEVELS)[number];
export type AccentFamiliarityLevel = (typeof ACCENT_FAMILIARITY_LEVELS)[number];
export type AccentCondition = (typeof ACCENT_CONDITIONS)[number];
export type LipSyncCondition = (typeof LIP_SYNC_CONDITIONS)[number];
export type ExperimentState = (typeof EXPERIMENT_STATES)[number];
export type DualTaskModality = (typeof DUAL_TASK_MODALITIES)[number];
export type DualTaskResponseType = (typeof DUAL_TASK_RESPONSE_TYPES)[number];
export type PauseReason = (typeof PAUSE_REASONS)[number];
export type PlaybackEventType = (typeof PLAYBACK_EVENT_TYPES)[number];
export type HeadphoneType = (typeof HEADPHONE_TYPES)[number];
export type InterruptionLevel = (typeof INTERRUPTION_LEVELS)[number];

export interface StimulusSlot {
  slot_index: number;
  condition_cell: number;
  video_id: string;
  video_file: string;
  topic_id: string;
  accent_condition: AccentCondition;
  lip_sync_condition: LipSyncCondition;
  repetition_index: 1 | 2;
}

export interface StimulusConfig {
  schemaVersion: number;
  design: string;
  // DRT practice clip - must NOT be one of the 8 trial stimuli in the real
  // study (placeholder until the real practice video exists).
  practice: { video_file: string };
  slots: StimulusSlot[];
}
