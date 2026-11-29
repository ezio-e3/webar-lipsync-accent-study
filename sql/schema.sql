-- WebAR Cognitive Load Experiment - Supabase Postgres schema
--
-- Design: 2x2 within-subject (accent_condition: Familiar/Unfamiliar x
-- lip_sync_condition: HighFidelity/Degraded), 8 trials per participant
-- (4 condition cells x 2 repetitions of the same topic content), assigned via
-- a balanced Latin square (see src/lib/counterbalance.ts) so condition order
-- is counterbalanced across participants rather than fully randomized.
--
-- Security model: RLS is enabled on every table with NO policies for anon/
-- authenticated. All reads/writes happen through Next.js Route Handlers using
-- the Supabase service_role key, which bypasses RLS by design - so
-- "RLS enabled, zero policies" here means "the browser's anon key, if it ever
-- leaked, could not read or write a single row." The service role key itself
-- must only ever live server-side (see .env.local.example).

create extension if not exists pgcrypto;

-- ============================================================================
-- participants
-- ============================================================================
create table if not exists participants (
  id uuid primary key default gen_random_uuid(),
  -- Participant-facing pseudonymous code (e.g. "P014"), never a real name/email.
  pseudonymous_id text not null unique,
  -- Auto-incrementing enrollment order, used only to deterministically cycle
  -- through the balanced Latin square (see counterbalance.ts) - not exposed
  -- to participants or used as an analysis variable.
  enrollment_sequence bigint generated always as identity,

  native_language text,
  english_proficiency_cefr text check (english_proficiency_cefr in ('A1','A2','B1','B2','C1','C2')),
  accent_familiarity text check (accent_familiarity in ('None','Some','Very familiar')),
  subject_area text,
  prior_ar_vr_experience boolean,

  consent_given boolean not null default false,
  consent_given_at timestamptz,

  created_at timestamptz not null default now()
);

alter table participants enable row level security;

-- ============================================================================
-- sessions - one per experiment run (device/browser check through completion)
-- ============================================================================
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references participants(id) on delete cascade,

  -- Freeform device/browser capability snapshot (UA string, OS, screen size,
  -- DeviceOrientationEvent/getUserMedia support, camera permission state,
  -- WebGL renderer, etc.) - kept as jsonb rather than fixed columns because
  -- browser capability checks are inherently open-ended and evolve fast.
  device_info jsonb,
  device_checks_passed boolean not null default false,

  -- The resolved 8-slot condition sequence this participant was actually
  -- assigned, stored verbatim for audit even if stimulusConfig.json changes
  -- later. condition_order_index records which row of the balanced Latin
  -- square produced it.
  condition_order jsonb not null,
  condition_order_index integer not null,

  -- Mirrors ExperimentController.ExperimentState from the Unity blueprint.
  current_state text not null default 'NotStarted'
    check (current_state in (
      'NotStarted', 'ParticipantRegistration', 'Calibration',
      'TrialRunning', 'TrialPaused', 'TrialCompleted', 'ExperimentCompleted'
    )),

  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_participant_id on sessions(participant_id);

alter table sessions enable row level security;

-- ============================================================================
-- trials - one row per trial within a session (the 2x2 condition cell + topic)
-- ============================================================================
create table if not exists trials (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,

  trial_index integer not null,           -- 0-7, order actually run
  slot_index integer not null,            -- 1-8, references stimulusConfig.json
  video_id text not null,
  topic_id text not null,
  accent_condition text not null check (accent_condition in ('Familiar','Unfamiliar')),
  lip_sync_condition text not null check (lip_sync_condition in ('HighFidelity','Degraded')),
  repetition_index integer not null check (repetition_index in (1,2)),

  started_at timestamptz,
  completed_at timestamptz,

  unique (session_id, trial_index)
);

create index if not exists idx_trials_session_id on trials(session_id);

alter table trials enable row level security;

-- ============================================================================
-- comprehension_responses - one row per question per trial
-- ============================================================================
create table if not exists comprehension_responses (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,

  question_index integer not null,
  question_text text not null,
  selected_answer text not null,
  correct_answer text not null,
  is_correct boolean not null,

  responded_at timestamptz not null default now()
);

create index if not exists idx_comprehension_responses_trial_id on comprehension_responses(trial_id);

alter table comprehension_responses enable row level security;

-- ============================================================================
-- dual_task_logs - secondary-task reaction-time probe (new instrument, no
-- Unity equivalent - standard dual-task cognitive-load paradigm, e.g.
-- Brunken, Plass & Leutner 2004: an occasional peripheral probe is presented
-- during the primary listening task; RT/miss rate indexes spare attentional
-- capacity under each condition).
-- ============================================================================
create table if not exists dual_task_logs (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,

  probe_index integer not null,
  stimulus_modality text not null check (stimulus_modality in ('Visual','Auditory')),

  -- Millisecond-precision epoch timestamps from the client's performance.now()
  -- clock (not Date.now()) so reaction_time_ms is never skewed by system clock
  -- adjustments mid-session - mirrors the Unity blueprint's dual
  -- unixTimeMs/monotonicSeconds stamping in LoggingService.
  probe_onset_unix_ms bigint not null,
  response_unix_ms bigint,
  reaction_time_ms numeric(8,2),

  response_type text not null check (response_type in ('Hit','Miss','FalseAlarm')),

  created_at timestamptz not null default now()
);

create index if not exists idx_dual_task_logs_trial_id on dual_task_logs(trial_id);

alter table dual_task_logs enable row level security;

-- ============================================================================
-- orientation_logs - device/camera pose samples (WebAR equivalent of the
-- Unity blueprint's ArPose logging: ARFoundationManager.CameraPosition/
-- CameraRotation via LoggingService.LogArPose)
-- ============================================================================
create table if not exists orientation_logs (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,

  unix_time_ms bigint not null,
  monotonic_ms double precision not null,

  pos_x real, pos_y real, pos_z real,
  rot_x real, rot_y real, rot_z real, rot_w real,
  tracking_state text,

  created_at timestamptz not null default now()
);

create index if not exists idx_orientation_logs_trial_id on orientation_logs(trial_id);

alter table orientation_logs enable row level security;

-- ============================================================================
-- nasa_tlx_scores - full 6-subscale Raw NASA-TLX, 1-7 per subscale, matching
-- CognitiveLoadSurveyController exactly (Hart & Staveland 1988; unweighted
-- average, no pairwise-importance weighting step).
-- ============================================================================
create table if not exists nasa_tlx_scores (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade unique,

  mental_demand integer not null check (mental_demand between 1 and 7),
  physical_demand integer not null check (physical_demand between 1 and 7),
  temporal_demand integer not null check (temporal_demand between 1 and 7),
  performance integer not null check (performance between 1 and 7),
  effort integer not null check (effort between 1 and 7),
  frustration integer not null check (frustration between 1 and 7),
  average_score numeric(4,2) generated always as (
    (mental_demand + physical_demand + temporal_demand + performance + effort + frustration)::numeric / 6
  ) stored,

  submitted_at timestamptz not null default now()
);

alter table nasa_tlx_scores enable row level security;

-- ============================================================================
-- manipulation_checks - new instrument, no Unity equivalent. Confirms
-- participants actually perceived the two manipulated variables as intended,
-- which is required to validly interpret a 2x2 factorial result.
-- ============================================================================
create table if not exists manipulation_checks (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade unique,

  perceived_accent_familiarity text not null check (perceived_accent_familiarity in ('Familiar','Unfamiliar')),
  perceived_lip_sync_quality text not null check (perceived_lip_sync_quality in ('Matched','Mismatched')),
  confidence_rating integer check (confidence_rating between 1 and 5),

  submitted_at timestamptz not null default now()
);

alter table manipulation_checks enable row level security;

-- ============================================================================
-- Grants for service_role
-- ============================================================================
-- Supabase normally auto-grants service_role full privileges on new tables
-- in the public schema via a default-privileges rule set at project
-- creation. If that rule is missing/misconfigured (symptom: API routes get
-- "permission denied for table X" rather than an RLS-policy violation),
-- these explicit grants are the fix - RLS being enabled with zero policies
-- still fully protects anon/authenticated regardless of these grants; this
-- only affects service_role, which is meant to bypass RLS anyway.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Covers tables/sequences created by future schema changes in this project
-- without needing to re-run the grants above by hand each time.
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- ============================================================================
-- Idempotency keys (Phase 2: offline queue / retry-safe sync)
-- ============================================================================
-- Every queueable write carries a client-generated idempotency_key (a UUID
-- minted once when the event is first written to the IndexedDB queue - see
-- src/lib/offlineQueue.ts - and reused unchanged on every retry of that same
-- event, however many times the sync loop retries it). Route handlers
-- upsert on this column with ON CONFLICT DO NOTHING, so replaying the same
-- queued item after a dropped connection can never create a duplicate row.
--
-- Added via ALTER TABLE rather than folded into the CREATE TABLE statements
-- above, so this file stays safe to re-run in full against a
-- already-provisioned project (idempotent migration), not just a fresh one.
alter table participants add column if not exists idempotency_key text;
alter table sessions add column if not exists idempotency_key text;
alter table trials add column if not exists idempotency_key text;
alter table comprehension_responses add column if not exists idempotency_key text;
alter table dual_task_logs add column if not exists idempotency_key text;
alter table orientation_logs add column if not exists idempotency_key text;
alter table nasa_tlx_scores add column if not exists idempotency_key text;
alter table manipulation_checks add column if not exists idempotency_key text;

-- Plain (non-partial) unique indexes - NOT `... WHERE idempotency_key IS NOT
-- NULL`. A partial index cannot serve as an ON CONFLICT arbiter for the bare
-- `ON CONFLICT (idempotency_key)` that supabase-js's upsert({onConflict})
-- emits (Postgres error: "no unique or exclusion constraint matching the ON
-- CONFLICT specification") unless the same partial predicate is repeated in
-- the statement, which supabase-js's API has no way to do. A plain unique
-- index doesn't need that predicate anyway - Postgres already allows
-- multiple NULLs under a normal unique index - and every write path here
-- always supplies a real key regardless.
--
-- DROP + CREATE (not "CREATE INDEX IF NOT EXISTS" alone) because a
-- same-named index that already exists as the old partial version would
-- otherwise be silently left in place instead of replaced.
drop index if exists ux_participants_idempotency_key;
drop index if exists ux_sessions_idempotency_key;
drop index if exists ux_trials_idempotency_key;
drop index if exists ux_comprehension_responses_idempotency_key;
drop index if exists ux_dual_task_logs_idempotency_key;
drop index if exists ux_orientation_logs_idempotency_key;
drop index if exists ux_nasa_tlx_scores_idempotency_key;
drop index if exists ux_manipulation_checks_idempotency_key;

create unique index if not exists ux_participants_idempotency_key on participants(idempotency_key);
create unique index if not exists ux_sessions_idempotency_key on sessions(idempotency_key);
create unique index if not exists ux_trials_idempotency_key on trials(idempotency_key);
create unique index if not exists ux_comprehension_responses_idempotency_key on comprehension_responses(idempotency_key);
create unique index if not exists ux_dual_task_logs_idempotency_key on dual_task_logs(idempotency_key);
create unique index if not exists ux_orientation_logs_idempotency_key on orientation_logs(idempotency_key);
create unique index if not exists ux_nasa_tlx_scores_idempotency_key on nasa_tlx_scores(idempotency_key);
create unique index if not exists ux_manipulation_checks_idempotency_key on manipulation_checks(idempotency_key);

-- ============================================================================
-- Phase 4: device-pose "viewing orientation relative to lip region"
-- ============================================================================
-- angular_offset_deg is the angle (degrees) between the AR camera's forward
-- direction and the vector from the camera to the video plane's center
-- (the "lip region" reference point per Phase 4's design) at the moment of
-- this sample - 0 means the phone is pointed exactly at the video, larger
-- values mean it's aimed further away. This measures PHONE AIM, not true
-- eye gaze - see src/lib/gazeCalibrationEngine.ts's module comment for why
-- real eye/face-tracking is a separate, not-yet-wired piece of work.
alter table orientation_logs add column if not exists angular_offset_deg real;

-- ============================================================================
-- experiment_state_log - mirrors LoggingService.HandleExperimentStateChanged
-- (Unity blueprint) - one row per state transition, session-scoped. This is
-- the FIRST thing Unity's BootstrapManager wires up (LoggingService
-- subscribes to ExperimentController.StateChanged before anything else runs)
-- and was missing entirely from the web schema until this audit caught it -
-- sessions.current_state only tracks the CURRENT state, this preserves the
-- full history (when calibration started/ended, how long each trial ran).
-- ============================================================================
create table if not exists experiment_state_log (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  idempotency_key text,

  previous_state text not null,
  current_state text not null,
  trial_index integer,

  unix_time_ms bigint not null,
  monotonic_ms double precision not null,

  created_at timestamptz not null default now()
);

create index if not exists idx_experiment_state_log_session_id on experiment_state_log(session_id);
alter table experiment_state_log enable row level security;
create unique index if not exists ux_experiment_state_log_idempotency_key on experiment_state_log(idempotency_key);

-- ============================================================================
-- Pre-Phase-5 cleanup (2026-10-04) - see docs/PRE_PHASE5_REVIEW.md.
-- Safe to re-run: every statement is IF NOT EXISTS / idempotent.
-- ============================================================================

-- Unity parity: GazeCalibrationController logs every calibration attempt via
-- LoggingService.LogSystemStatus("Calibration", ...) - pass/fail, both
-- baselines, separation. Retries are otherwise invisible in the data.
create table if not exists calibration_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  idempotency_key text,
  attempt_index integer not null,
  succeeded boolean not null,
  center_x real, center_y real,          -- null = face never tracked in that window
  escaped_x real, escaped_y real,
  reference_separation real,
  unix_time_ms bigint not null,
  monotonic_ms double precision not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_calibration_attempts_session_id on calibration_attempts(session_id);
alter table calibration_attempts enable row level security;
create unique index if not exists ux_calibration_attempts_idempotency_key on calibration_attempts(idempotency_key);

-- Unity parity: LoggingService.HandleGazeUpdated (GazeSample events). One
-- row per face-landmarker detection (5 Hz, DETECTION_INTERVAL_MS=200).
-- trial_id is null outside trials (calibration, questionnaires).
create table if not exists gaze_samples (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  trial_id uuid references trials(id) on delete cascade,
  idempotency_key text,
  unix_time_ms bigint not null,
  monotonic_ms double precision not null,
  gaze_x real, gaze_y real,
  is_tracking boolean not null,
  calibration_applied boolean not null,
  is_looking_at_face boolean,
  is_gaze_compliant boolean,
  gaze_region text check (gaze_region in ('Away','Lips','Eyes','OtherFace')),
  detection_ms real,
  created_at timestamptz not null default now()
);
create index if not exists idx_gaze_samples_session_id on gaze_samples(session_id);
create index if not exists idx_gaze_samples_trial_id on gaze_samples(trial_id);
alter table gaze_samples enable row level security;
create unique index if not exists ux_gaze_samples_idempotency_key on gaze_samples(idempotency_key);

-- Stimulus exposure (review §2.1/§3.1): every play/pause of the stimulus
-- clip with WHY it paused, so watched time and each interruption can be
-- reconstructed. video_time_s = position in the clip at the event.
create table if not exists playback_events (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade,
  idempotency_key text,
  event_type text not null check (event_type in ('play','pause','ended','waiting','stalled','stuck_recovery')),
  reason text,   -- for 'pause': gaze_away | aim_away | page_hidden | window_blur | orientation | not_calibrated
  video_time_s real,
  unix_time_ms bigint not null,
  monotonic_ms double precision not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_playback_events_trial_id on playback_events(trial_id);
alter table playback_events enable row level security;
create unique index if not exists ux_playback_events_idempotency_key on playback_events(idempotency_key);

-- Browser-interaction / session-integrity log (jsPsych "browser interaction
-- data" practice): visibility, blur/focus, fullscreen, orientation, wake
-- lock, recenter presses. Session-scoped; trial_id set when inside a trial.
create table if not exists session_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  trial_id uuid references trials(id) on delete cascade,
  idempotency_key text,
  event_type text not null,
  detail jsonb,
  unix_time_ms bigint not null,
  monotonic_ms double precision not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_session_events_session_id on session_events(session_id);
alter table session_events enable row level security;
create unique index if not exists ux_session_events_idempotency_key on session_events(idempotency_key);

-- One row per trial: Unity's trial-summary CSV (gaze-region dwell) plus
-- exposure, interruption, probe and exclusion data (review §1.1, §3.1).
-- excluded/exclusion_reasons apply the pre-registered criteria in
-- src/config/exclusionCriteria.ts at the time the trial ended.
create table if not exists trial_summaries (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade unique,
  idempotency_key text,
  clip_duration_ms real,
  watched_ms real,
  video_completed boolean not null,
  pause_count integer not null,
  paused_ms_by_reason jsonb not null,
  pause_count_by_reason jsonb not null,
  dwell_lips_s real, dwell_eyes_s real, dwell_other_face_s real, dwell_away_s real,
  probes_resolved integer not null,
  probe_hits integer not null,
  probe_misses integer not null,
  probe_premature integer not null,
  probe_false_alarms integer not null,
  probe_mean_rt_ms real,
  recenter_count integer not null,
  page_hidden_count integer not null,
  window_blur_count integer not null,
  excluded boolean not null,
  exclusion_reasons text[] not null default '{}',
  exclusion_criteria_version text not null,
  created_at timestamptz not null default now()
);
alter table trial_summaries enable row level security;
create unique index if not exists ux_trial_summaries_idempotency_key on trial_summaries(idempotency_key);

-- Pre-session checklist attestations + audio setup (review §2.5, §4).
alter table sessions add column if not exists pre_session_checklist jsonb;
alter table sessions add column if not exists audio_setup jsonb;

-- Quiz option order is shuffled per presentation; log what was shown.
alter table comprehension_responses add column if not exists presented_options jsonb;
alter table comprehension_responses add column if not exists selected_position integer;

-- Post-trial self-reported interruption / volume change (review §4).
alter table manipulation_checks add column if not exists interrupted text
  check (interrupted in ('No','Briefly','Yes'));
alter table manipulation_checks add column if not exists volume_changed boolean;

-- ISO 17488 DRT conformance (review §3.2): false alarms have no probe, and
-- responses <100 ms after onset are recorded as 'Premature' (scored as a
-- miss, kept for transparency).
alter table dual_task_logs alter column probe_index drop not null;
alter table dual_task_logs alter column probe_onset_unix_ms drop not null;
alter table dual_task_logs drop constraint if exists dual_task_logs_response_type_check;
alter table dual_task_logs add constraint dual_task_logs_response_type_check
  check (response_type in ('Hit','Miss','FalseAlarm','Premature'));

-- ============================================================================
-- Phase 5 (2026-10-06) - questionnaire redesign. See docs/PHASE5_EVALUATION.md.
-- Safe to re-run.
-- ============================================================================

-- Background questionnaire, simplified: every field maps to an analysis use.
-- Old columns (native_language, subject_area, accent_familiarity) are kept
-- for rows created before this change but are no longer written.
alter table participants add column if not exists english_first_language boolean;
alter table participants add column if not exists first_languages text;           -- only if English is not L1 (shared-L1 benefit, Bent & Bradlow 2003)
alter table participants add column if not exists current_status text
  check (current_status in ('Undergraduate student','Postgraduate student','Working professional','Other'));
alter table participants add column if not exists highest_qualification text
  check (highest_qualification in ('Secondary school','Bachelor''s degree','Master''s degree','Doctorate','Other'));
alter table participants add column if not exists age integer check (age between 16 and 100);
alter table participants add column if not exists gender text;
alter table participants add column if not exists ar_vr_experience text
  check (ar_vr_experience in ('Never','A few times','Regularly'));

-- Per-question response time for the comprehension quiz (Phase 5 brief),
-- measured from the question being shown to the answer tap.
alter table comprehension_responses add column if not exists response_time_ms numeric(10,2);

-- Per-trial self-report now contains ONLY the integrity items. The accent /
-- lip-sync questions moved to the end of the study (asking them every trial
-- cues the manipulation - Hauser, Ellsworth & Gonzalez 2018), so
-- manipulation_checks is no longer written.
create table if not exists trial_self_reports (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references trials(id) on delete cascade unique,
  idempotency_key text,
  interrupted text not null check (interrupted in ('No','Briefly','Yes')),
  volume_changed boolean not null,
  submitted_at timestamptz not null default now()
);
alter table trial_self_reports enable row level security;
create unique index if not exists ux_trial_self_reports_idempotency_key on trial_self_reports(idempotency_key);

-- End-of-study questionnaire: "before today" accent exposure list (study
-- accents hidden among distractors), per-accent comprehensibility and
-- accentedness (Munro & Derwing 1995), overall lip-sync noticing, and a
-- funnel awareness probe.
create table if not exists post_experiment_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade unique,
  idempotency_key text,
  accent_exposure jsonb not null,        -- { accent_key: frequency label }, all listed accents
  accent_list_order jsonb not null,      -- order shown
  accent_ratings jsonb not null,         -- { Familiar|Unfamiliar: { comprehensibility, accentedness } }
  lip_sync_noticed text not null,
  lip_sync_match_rating integer not null check (lip_sync_match_rating between 1 and 7),
  awareness_probe text,
  submitted_at timestamptz not null default now()
);
alter table post_experiment_responses enable row level security;
create unique index if not exists ux_post_experiment_responses_idempotency_key on post_experiment_responses(idempotency_key);

-- DRT baseline block (ISO 17488: DRT-only baseline). Baseline probes have no
-- trial, so dual_task_logs can be session-scoped with block = 'baseline'.
alter table dual_task_logs add column if not exists session_id uuid references sessions(id) on delete cascade;
alter table dual_task_logs add column if not exists block text not null default 'trial';
alter table dual_task_logs drop constraint if exists dual_task_logs_block_check;
alter table dual_task_logs add constraint dual_task_logs_block_check check (block in ('trial','baseline'));
alter table dual_task_logs alter column trial_id drop not null;
alter table dual_task_logs drop constraint if exists dual_task_logs_scope_check;
alter table dual_task_logs add constraint dual_task_logs_scope_check
  check ((block = 'trial' and trial_id is not null) or (block = 'baseline' and session_id is not null));
create index if not exists idx_dual_task_logs_session_id on dual_task_logs(session_id);

-- ============================================================================
-- Pre-pilot review (2026-10-07). Safe to re-run.
-- ============================================================================
-- Quiz is now select-then-Next: response_time_ms = shown -> confirmed answer;
-- these record shown -> first selection, and how often the choice changed.
alter table comprehension_responses add column if not exists first_selection_ms numeric(10,2);
alter table comprehension_responses add column if not exists answer_changes integer;
-- Participant codes are now auto-generated ("P-XXXXXX") and shown to the
-- participant for withdrawal requests.

-- ============================================================================
-- Final pre-pilot review (2026-10-08). Safe to re-run.
-- ============================================================================
-- Mean AR render frame rate while each clip played (thermal throttling over a
-- ~45 min session would otherwise go unnoticed).
alter table trial_summaries add column if not exists render_fps_mean real;
-- Timing review: the overall lip-sync match rating was dropped from the
-- end-of-study questionnaire ("in how many videos did you notice" is kept).
alter table post_experiment_responses alter column lip_sync_match_rating drop not null;

-- ============================================================================
-- Pointing mode (2026-10-08). Safe to re-run.
-- ============================================================================
-- Phones that can't stream the front and back cameras at once (all iPhones,
-- some Android) run in "pointing" mode: same AR stimulus, aim tracking only,
-- no gaze. Recorded per trial (and in sessions.device_info.trackingMode);
-- gaze dwell columns are null in pointing mode.
alter table trial_summaries add column if not exists tracking_mode text
  check (tracking_mode in ('full','pointing'));
