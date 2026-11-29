import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  apiErrorResponse,
  parseJsonBody,
  POSTGRES_UNIQUE_VIOLATION,
  statusForPostgresError,
  zodErrorResponse,
} from "@/lib/apiHelpers";
import { upsertIdempotent } from "@/lib/idempotentUpsert";

// One row per trial - Unity's trial-summary CSV (LoggingService.
// LogTrialGazeDwellSummary) extended with exposure, interruption, probe and
// exclusion fields. See src/lib/trialIntegrity.ts for how each is derived.
const CountsByReason = z.record(z.string(), z.number());

const CreateTrialSummarySchema = z.object({
  idempotency_key: z.string().uuid(),
  trial_id: z.string().uuid(),
  clip_duration_ms: z.number().nullable(),
  watched_ms: z.number().nullable(),
  video_completed: z.boolean(),
  pause_count: z.number().int().min(0),
  paused_ms_by_reason: CountsByReason,
  pause_count_by_reason: CountsByReason,
  // null in pointing mode (no gaze tracking)
  dwell_lips_s: z.number().nullable(),
  dwell_eyes_s: z.number().nullable(),
  dwell_other_face_s: z.number().nullable(),
  dwell_away_s: z.number().nullable(),
  probes_resolved: z.number().int().min(0),
  probe_hits: z.number().int().min(0),
  probe_misses: z.number().int().min(0),
  probe_premature: z.number().int().min(0),
  probe_false_alarms: z.number().int().min(0),
  probe_mean_rt_ms: z.number().nullable(),
  recenter_count: z.number().int().min(0),
  page_hidden_count: z.number().int().min(0),
  window_blur_count: z.number().int().min(0),
  excluded: z.boolean(),
  exclusion_reasons: z.array(z.string()),
  exclusion_criteria_version: z.string().min(1),
  render_fps_mean: z.number().nullable().optional(),
  tracking_mode: z.enum(["full", "pointing"]).optional(),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateTrialSummarySchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent("trial_summaries", parsed.data, "id");

  if (error) {
    return apiErrorResponse(
      error.code === POSTGRES_UNIQUE_VIOLATION
        ? "A summary has already been submitted for this trial."
        : error.message,
      statusForPostgresError(error.code)
    );
  }

  return NextResponse.json({ trialSummary: data }, { status: 201 });
}
