-- ============================================================================
-- RESET FOR REAL DATA COLLECTION - DELETES ALL DATA. Not reversible.
-- ============================================================================
-- Run ONCE in the Supabase SQL Editor when online testing is finished and
-- before the first real participant. Export anything you want to keep from
-- testing first (Table editor -> Export to CSV).
--
-- Empties every data table and restarts participants.enrollment_sequence at
-- 1, so counterbalancing (src/lib/counterbalance.ts) starts again from the
-- first of its 8 sequences for real participant #1. The table structure,
-- constraints and security settings are untouched; schema.sql does not need
-- re-running.
truncate table
  participants,
  sessions,
  trials,
  comprehension_responses,
  dual_task_logs,
  orientation_logs,
  nasa_tlx_scores,
  manipulation_checks,
  experiment_state_log,
  calibration_attempts,
  gaze_samples,
  playback_events,
  session_events,
  trial_summaries,
  trial_self_reports,
  post_experiment_responses
restart identity cascade;

-- Check: every count should be 0.
select 'participants' as t, count(*) from participants
union all select 'sessions', count(*) from sessions
union all select 'trials', count(*) from trials
union all select 'dual_task_logs', count(*) from dual_task_logs
union all select 'gaze_samples', count(*) from gaze_samples
union all select 'session_events', count(*) from session_events;
