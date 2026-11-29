-- Run in the Supabase SQL Editor after a test run. Checks that the most
-- recent session wrote to every log table and shows each trial's summary.
-- Read-only.

with s as (
  select id from sessions order by created_at desc limit 1
),
t as (
  select trials.id from trials join s on trials.session_id = s.id
)
select 'experiment_state_log' as table_name, count(*) as rows from experiment_state_log where session_id = (select id from s)
union all select 'calibration_attempts', count(*) from calibration_attempts where session_id = (select id from s)
union all select 'gaze_samples', count(*) from gaze_samples where session_id = (select id from s)
union all select 'session_events', count(*) from session_events where session_id = (select id from s)
union all select 'trials', count(*) from t
union all select 'orientation_logs', count(*) from orientation_logs where trial_id in (select id from t)
union all select 'playback_events', count(*) from playback_events where trial_id in (select id from t)
union all select 'dual_task_logs', count(*) from dual_task_logs where trial_id in (select id from t)
union all select 'trial_summaries', count(*) from trial_summaries where trial_id in (select id from t)
union all select 'comprehension_responses', count(*) from comprehension_responses where trial_id in (select id from t)
union all select 'nasa_tlx_scores', count(*) from nasa_tlx_scores where trial_id in (select id from t)
union all select 'trial_self_reports', count(*) from trial_self_reports where trial_id in (select id from t)
union all select 'dual_task_logs (baseline)', count(*) from dual_task_logs where block = 'baseline' and session_id = (select id from s)
union all select 'post_experiment_responses', count(*) from post_experiment_responses where session_id = (select id from s);

-- Per-trial summary for the latest session.
select tr.trial_index, tr.accent_condition, tr.lip_sync_condition,
       ts.video_completed, round(ts.watched_ms) as watched_ms, ts.pause_count,
       ts.paused_ms_by_reason, ts.probe_hits, ts.probe_misses, ts.probe_premature,
       ts.probe_false_alarms, round(ts.probe_mean_rt_ms) as mean_rt_ms,
       ts.excluded, ts.exclusion_reasons
from trials tr
left join trial_summaries ts on ts.trial_id = tr.id
where tr.session_id = (select id from sessions order by created_at desc limit 1)
order by tr.trial_index;

-- Checklist / audio setup recorded for the latest session.
select pre_session_checklist, audio_setup, device_checks_passed, device_info -> 'faceModel' as face_model
from sessions order by created_at desc limit 1;

-- End-of-study answers and DRT practice/baseline summaries for the latest session.
select accent_exposure, accent_ratings, lip_sync_noticed, lip_sync_match_rating, awareness_probe
from post_experiment_responses where session_id = (select id from sessions order by created_at desc limit 1);

select event_type, detail from session_events
where session_id = (select id from sessions order by created_at desc limit 1)
  and event_type in ('drt_practice_result','drt_baseline_complete','back_navigation_blocked','session_interrupted_by_reload')
order by unix_time_ms;
