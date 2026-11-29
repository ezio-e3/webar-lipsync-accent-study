# Data dictionary

What every table in the Supabase database holds, for analysis and the thesis
appendix. Times: `unix_time_ms` = epoch ms from the device's monotonic clock
(`performance.timeOrigin + performance.now()`); `monotonic_ms` = ms since
page load (use for within-session intervals). Every table also has `id`
(uuid), `idempotency_key` (dedup key, ignore in analysis) and a server
`created_at`.

## Unit hierarchy
`participants` 1 → n `sessions` 1 → n `trials` (8) 1 → n per-trial tables.
Session-level tables hang off `sessions`. **Analysis unit for the main DVs:
trial** (participant × clip), with participant and clip (`video_id`) as
crossed random effects.

---

## participants (one per person)
| Column | Meaning |
|---|---|
| pseudonymous_id | Auto-generated code `P-XXXXXX`, shown to the participant (withdrawal requests) |
| enrollment_sequence | Order of enrolment; drives counterbalancing only |
| age | Years (16–100) |
| gender | Male / Female / Prefer not to say (optional) |
| english_first_language | true = L1 English listener |
| first_languages | Free text, only if English is not L1 (shared-L1 check, Bent & Bradlow 2003) |
| english_proficiency_cefr | A1–C2 self-assessment, only if English is not L1. Shown from 2026-10-14 as Beginner (A1) / Elementary (A2) / Intermediate (B1) / Upper intermediate (B2) / Advanced (C1) / Fluent (C2) |
| current_status | Undergraduate / Postgraduate / Working professional / Other |
| highest_qualification | Secondary / Bachelor's / Master's / Doctorate / Other |
| ar_vr_experience | Never / A few times / Regularly |
| consent_given, consent_given_at | Consent record |
| native_language, subject_area, accent_familiarity, prior_ar_vr_experience | **Legacy** (pre-Phase-5 rows only) |

## sessions (one per run)
| Column | Meaning |
|---|---|
| participant_id | → participants |
| condition_order | The 8 slots in the order run (verbatim JSON snapshot) |
| condition_order_index | 0–7: Latin-square row (0–3) + 4 × within-cell clip swap |
| device_info | UA, platform, screen, viewport, DPR, cores, memory, face-model hash, **trackingMode** (full/pointing) |
| device_checks_passed | Compatibility gate passed |
| pre_session_checklist | Ticked rules with timestamps, battery level/charging |
| audio_setup | Headphone type (Wired/Bluetooth), volume confirmation time, headphone-screen attempts + pass |
| current_state, started_at, ended_at | State-machine position; `ended_at` set at ExperimentCompleted |

## trials (8 per session)
| Column | Meaning |
|---|---|
| trial_index | 0–7, order actually run |
| slot_index | 1–8 (stimulusConfig.json) |
| video_id | **Clip** (g1, g2, g4_degraded, g5_degraded, f2, f3, f4_degraded, f6_degraded): random effect |
| topic_id | Segment (same as video_id without suffix) |
| accent_condition | Familiar (Ghanaian English) / Unfamiliar (French-accented English) |
| lip_sync_condition | HighFidelity / Degraded |
| repetition_index | 1 / 2: which of the cell's two clips (not a repeat) |
| started_at, completed_at | Server timestamps |

## dual_task_logs (DRT, ISO 17488): primary behavioural load measure
| Column | Meaning |
|---|---|
| block | `trial` (during a clip) or `baseline` (30 s DRT-only, per session) |
| trial_id / session_id | trial for `trial` block, session for `baseline` |
| probe_index | Probe number within the block (null for FalseAlarm) |
| probe_onset_unix_ms | Frame on which the red dot appeared |
| response_unix_ms | Touch time (event timestamp) |
| reaction_time_ms | response − onset (server-computed) |
| response_type | **Hit** (100–2500 ms) · **Miss** (no response by 2500 ms) · **Premature** (<100 ms, scored as miss) · **FalseAlarm** (tap with no dot) |

Derived per trial: hit rate = Hit / (Hit + Miss + Premature); mean/median RT of Hits; RT relative to the participant's baseline.

## nasa_tlx_scores (one per trial)
Six subscales 1–7 (mental, physical, temporal, performance [1 = perfect, 7 = failure], effort, frustration); `average_score` = Raw TLX (unweighted mean).

## comprehension_responses (2 per trial from 2026-10-19; 3 before)
**Analyse question_index 0–1 only** (TECHNICAL_DECISIONS §32): the earlier 3rd question (index 2) was dropped for later participants.
| Column | Meaning |
|---|---|
| question_index | Position shown (0–2); identify the item by `question_text` |
| selected_answer, correct_answer, is_correct | Response and scoring |
| presented_options, selected_position | Shuffled order shown, and position chosen |
| response_time_ms | Question shown → confirmed answer (Next tap) |
| first_selection_ms | Question shown → first option tapped |
| answer_changes | Times the choice was changed before confirming |

## trial_self_reports (one per trial)
`interrupted` (No / Briefly / Yes), `volume_changed` (bool).

## trial_summaries (one per trial): integrity and exclusion
| Column | Meaning |
|---|---|
| clip_duration_ms, watched_ms, video_completed | Exposure |
| pause_count, paused_ms_by_reason, pause_count_by_reason | Pauses by reason: page_hidden, window_blur, orientation, aim_away. (face_not_detected, gaze_away and not_calibrated no longer pause playback since 2026-10-12, TECHNICAL_DECISIONS §27) |
| tracking_mode | Always `pointing` from 2026-10-14 (front camera removed, TECHNICAL_DECISIONS §28). Earlier: `full` (gaze + aim) or `pointing` (aim only: phone can't run both cameras at once, **or** gaze calibration failed 3 times; see `session_events.calibration_failed_continuing_without_gaze`) |
| dwell_lips_s / eyes_s / other_face_s / away_s | Gaze-region dwell during the trial (**null in pointing mode**) |
| probes_resolved, probe_hits/misses/premature/false_alarms, probe_mean_rt_ms | DRT summary |
| recenter_count, page_hidden_count, window_blur_count | Interaction counts |
| render_fps_mean | Mean AR frame rate while the clip played (thermal-throttling check) |
| excluded, exclusion_reasons, exclusion_criteria_version | Pre-registered criteria applied at trial end (`src/config/exclusionCriteria.ts`) |

## post_experiment_responses (one per session)
| Column | Meaning |
|---|---|
| accent_exposure | `{accent_key: frequency}` "before today", for all 6 listed accents (2 study + 4 distractors) |
| accent_list_order | Shuffled order shown |
| accent_ratings | `{Familiar|Unfamiliar: {comprehensibility 1–9 (1 = extremely easy, 9 = impossible to understand), accentedness 1–9 (1 = no accent, 9 = very strong)}}` (Munro & Derwing) |
| lip_sync_noticed | Never / a few / about half / most videos |
| lip_sync_match_rating | **Dropped 2026-10-08** (null from then on); was overall 1–7 match rating |
| awareness_probe | Optional free text: what the participant thinks was tested. Asked **first** in the end questionnaire from 2026-10-12 (funnel order); earlier test sessions asked it last |

## Process / integrity logs
| Table | Grain | Use |
|---|---|---|
| experiment_state_log | per state transition | Timeline of the session |
| calibration_attempts | per attempt | Pass/fail, baselines, separation |
| gaze_samples | 5 Hz | Gaze x/y, tracking, on-face, region (trial_id null outside trials) |
| orientation_logs | 5 Hz during trials | Phone rotation + `angular_offset_deg` to the avatar |
| playback_events | per event | play / pause (+reason) / ended / waiting / stalled / stuck_recovery |
| session_events | per event | Visibility, focus, orientation, fullscreen, wake lock, recenter, devices changed, breaks, practice/baseline results, timeouts, camera restarts, back-navigation attempts |
| manipulation_checks | (legacy) | Per-trial checks, used before Phase 5 only |
