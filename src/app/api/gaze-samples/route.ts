import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";
import { GAZE_REGIONS } from "@/lib/types";

// Unity parity: LoggingService.HandleGazeUpdated (GazeSample events) - one
// entry per face-landmarker detection. Batched like orientation-logs, with a
// per-entry idempotency_key for partially-overlapping retried batches.
const GazeSampleEntrySchema = z.object({
  idempotency_key: z.string().uuid(),
  unix_time_ms: z.number().int(),
  monotonic_ms: z.number(),
  gaze_x: z.number().optional(),
  gaze_y: z.number().optional(),
  is_tracking: z.boolean(),
  calibration_applied: z.boolean(),
  is_looking_at_face: z.boolean().optional(),
  is_gaze_compliant: z.boolean().optional(),
  gaze_region: z.enum(GAZE_REGIONS).optional(),
  detection_ms: z.number().optional(),
});

const CreateGazeSamplesSchema = z.object({
  session_id: z.string().uuid(),
  trial_id: z.string().uuid().nullable().optional(),
  entries: z.array(GazeSampleEntrySchema).min(1).max(200),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateGazeSamplesSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { session_id, trial_id, entries } = parsed.data;
  const rows = entries.map((entry) => ({ session_id, trial_id: trial_id ?? null, ...entry }));

  const { error } = await supabaseServer
    .from("gaze_samples")
    .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true });

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ accepted: rows.length }, { status: 201 });
}
