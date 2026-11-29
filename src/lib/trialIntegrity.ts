import { EXCLUSION_CRITERIA } from "@/config/exclusionCriteria";
import type { DwellSummary } from "@/lib/gazeCalibrationEngine";
import type { PauseReason } from "@/lib/types";

export interface TrialSummaryPayload {
  trial_id: string;
  clip_duration_ms: number | null;
  watched_ms: number | null;
  video_completed: boolean;
  pause_count: number;
  paused_ms_by_reason: Record<string, number>;
  pause_count_by_reason: Record<string, number>;
  dwell_lips_s: number;
  dwell_eyes_s: number;
  dwell_other_face_s: number;
  dwell_away_s: number;
  probes_resolved: number;
  probe_hits: number;
  probe_misses: number;
  probe_premature: number;
  probe_false_alarms: number;
  probe_mean_rt_ms: number | null;
  recenter_count: number;
  page_hidden_count: number;
  window_blur_count: number;
  excluded: boolean;
  exclusion_reasons: string[];
  exclusion_criteria_version: string;
  // Mean AR render frame rate while the clip was playing - phones heat up
  // over a ~45 min AR session and throttle, so performance drift is
  // recorded rather than assumed away.
  render_fps_mean: number | null;
}

// Per-trial accumulator for everything trial_summaries needs. One instance
// per trial, owned by the experiment page and handed to WebARView (pauses,
// playback progress, recenters) and DualTaskProbe (probe outcomes). Plain
// mutable class rather than React state - these are updated from render
// loops and event handlers many times a second and never drive UI.
export class TrialIntegrityTracker {
  readonly trialId: string;
  private clipDurationMs: number | null = null;
  private maxVideoTimeMs = 0;
  private videoCompleted = false;

  private activePause: { reason: PauseReason; startMs: number } | null = null;
  private pausedMsByReason: Partial<Record<PauseReason, number>> = {};
  private pauseCountByReason: Partial<Record<PauseReason, number>> = {};

  private probeHits = 0;
  private probeMisses = 0;
  private probePremature = 0;
  private probeFalseAlarms = 0;
  private hitRtSumMs = 0;

  private recenterCount = 0;
  private framesWhilePlaying = 0;
  private playingMs = 0;
  private pageHiddenCount = 0;
  private windowBlurCount = 0;

  constructor(trialId: string) {
    this.trialId = trialId;
  }

  // --- playback (WebARView) ---
  setClipDuration(seconds: number): void {
    if (Number.isFinite(seconds) && seconds > 0) {
      this.clipDurationMs = seconds * 1000;
    }
  }

  recordVideoTime(seconds: number): void {
    this.maxVideoTimeMs = Math.max(this.maxVideoTimeMs, seconds * 1000);
  }

  recordEnded(): void {
    this.videoCompleted = true;
    this.endPause(performance.now());
  }

  startPause(reason: PauseReason, nowMs: number): void {
    if (this.activePause?.reason === reason) return;
    this.endPause(nowMs);
    this.activePause = { reason, startMs: nowMs };
    this.pauseCountByReason[reason] = (this.pauseCountByReason[reason] ?? 0) + 1;
  }

  endPause(nowMs: number): void {
    if (!this.activePause) return;
    const { reason, startMs } = this.activePause;
    this.pausedMsByReason[reason] = (this.pausedMsByReason[reason] ?? 0) + (nowMs - startMs);
    this.activePause = null;
  }

  recordPlayingFrame(deltaMs: number): void {
    // Ignore gaps (tab hidden, long stalls) so they don't drag the mean down.
    if (deltaMs <= 0 || deltaMs > 500) return;
    this.framesWhilePlaying++;
    this.playingMs += deltaMs;
  }

  recordRecenter(): void {
    this.recenterCount++;
  }

  // --- session integrity (useSessionIntegrity, via the page) ---
  recordPageHidden(): void {
    this.pageHiddenCount++;
  }

  recordWindowBlur(): void {
    this.windowBlurCount++;
  }

  // --- probe (DualTaskProbe) ---
  recordProbeHit(rtMs: number): void {
    this.probeHits++;
    this.hitRtSumMs += rtMs;
  }

  recordProbeMiss(): void {
    this.probeMisses++;
  }

  recordProbePremature(): void {
    this.probePremature++;
  }

  recordProbeFalseAlarm(): void {
    this.probeFalseAlarms++;
  }

  // For practice feedback and the baseline block's summary event.
  getProbeStats() {
    const resolved = this.probeHits + this.probeMisses + this.probePremature;
    return {
      resolved,
      hits: this.probeHits,
      misses: this.probeMisses,
      premature: this.probePremature,
      falseAlarms: this.probeFalseAlarms,
      hitRate: resolved > 0 ? this.probeHits / resolved : null,
      meanRtMs: this.probeHits > 0 ? this.hitRtSumMs / this.probeHits : null,
    };
  }

  finalize(dwell: DwellSummary): TrialSummaryPayload {
    this.endPause(performance.now());

    const pausedMs = Object.values(this.pausedMsByReason).reduce((a, b) => a + (b ?? 0), 0);
    const pauseCount = Object.values(this.pauseCountByReason).reduce((a, b) => a + (b ?? 0), 0);
    const watchedMs = this.maxVideoTimeMs > 0 ? this.maxVideoTimeMs : null;
    // ISO 17488: premature (<100 ms) responses count as misses for hit rate.
    const probesResolved = this.probeHits + this.probeMisses + this.probePremature;

    const reasons: string[] = [];
    const hiddenOrBlurMs = (this.pausedMsByReason.page_hidden ?? 0) + (this.pausedMsByReason.window_blur ?? 0);
    if (hiddenOrBlurMs > EXCLUSION_CRITERIA.maxPageHiddenOrBlurMs) {
      reasons.push("page_hidden_or_blurred_during_playback");
    }
    // face_not_detected counts too: attention to the speaker can't be
    // verified while the face isn't visible to the camera.
    const lookAwayMs =
      (this.pausedMsByReason.gaze_away ?? 0) +
      (this.pausedMsByReason.aim_away ?? 0) +
      (this.pausedMsByReason.face_not_detected ?? 0);
    const exposureMs = (watchedMs ?? 0) + pausedMs;
    if (exposureMs > 0 && lookAwayMs / exposureMs > EXCLUSION_CRITERIA.maxLookAwayFraction) {
      reasons.push("look_away_fraction_exceeded");
    }
    if (probesResolved === 0 || this.probeHits / probesResolved < EXCLUSION_CRITERIA.minProbeHitRate) {
      reasons.push("probe_hit_rate_below_minimum");
    }
    if (EXCLUSION_CRITERIA.requireVideoCompleted && !this.videoCompleted) {
      reasons.push("video_not_completed");
    }

    return {
      trial_id: this.trialId,
      clip_duration_ms: this.clipDurationMs,
      watched_ms: watchedMs,
      video_completed: this.videoCompleted,
      pause_count: pauseCount,
      paused_ms_by_reason: this.pausedMsByReason as Record<string, number>,
      pause_count_by_reason: this.pauseCountByReason as Record<string, number>,
      dwell_lips_s: dwell.lipsSeconds,
      dwell_eyes_s: dwell.eyesSeconds,
      dwell_other_face_s: dwell.otherFaceSeconds,
      dwell_away_s: dwell.awaySeconds,
      probes_resolved: probesResolved,
      probe_hits: this.probeHits,
      probe_misses: this.probeMisses,
      probe_premature: this.probePremature,
      probe_false_alarms: this.probeFalseAlarms,
      probe_mean_rt_ms: this.probeHits > 0 ? this.hitRtSumMs / this.probeHits : null,
      recenter_count: this.recenterCount,
      page_hidden_count: this.pageHiddenCount,
      window_blur_count: this.windowBlurCount,
      excluded: reasons.length > 0,
      exclusion_reasons: reasons,
      exclusion_criteria_version: EXCLUSION_CRITERIA.version,
      render_fps_mean: this.playingMs > 0 ? (this.framesWhilePlaying * 1000) / this.playingMs : null,
    };
  }
}
