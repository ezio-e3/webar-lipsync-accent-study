import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";
import { upsertIdempotent } from "@/lib/idempotentUpsert";

// Unity parity: GazeCalibrationController's LogSystemStatus("Calibration",
// Passed/Failed (referenceSeparation, center, escaped)) - one row per
// attempt, so retries and calibration quality are visible in the data.
const CreateCalibrationAttemptSchema = z.object({
  idempotency_key: z.string().uuid(),
  session_id: z.string().uuid(),
  attempt_index: z.number().int().min(0),
  succeeded: z.boolean(),
  center_x: z.number().nullable(),
  center_y: z.number().nullable(),
  escaped_x: z.number().nullable(),
  escaped_y: z.number().nullable(),
  reference_separation: z.number().nullable(),
  unix_time_ms: z.number().int(),
  monotonic_ms: z.number(),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateCalibrationAttemptSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent("calibration_attempts", parsed.data, "id");

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ calibrationAttempt: data }, { status: 201 });
}
