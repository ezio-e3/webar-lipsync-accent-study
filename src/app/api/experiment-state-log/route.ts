import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";
import { upsertIdempotent } from "@/lib/idempotentUpsert";
import { EXPERIMENT_STATES } from "@/lib/types";

// Mirrors LoggingService.HandleExperimentStateChanged (Unity blueprint) -
// one row per state transition. Low-volume (at most ~20 per session), so
// this is a single-entry endpoint like participants/sessions/trials, not a
// batch endpoint like dual-task-logs/orientation-logs.
const CreateExperimentStateLogSchema = z.object({
  idempotency_key: z.string().uuid(),
  session_id: z.string().uuid(),
  previous_state: z.enum(EXPERIMENT_STATES),
  current_state: z.enum(EXPERIMENT_STATES),
  trial_index: z.number().int().min(0).max(7).optional(),
  unix_time_ms: z.number().int(),
  monotonic_ms: z.number(),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateExperimentStateLogSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent("experiment_state_log", parsed.data, "id");

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ experimentStateLog: data }, { status: 201 });
}
