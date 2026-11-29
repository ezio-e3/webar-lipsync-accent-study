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
import { EXPOSURE_FREQUENCY, LIP_SYNC_NOTICED } from "@/config/questionnaireConfig";

// End-of-study questionnaire (docs/PHASE5_EVALUATION.md §1.2, §3): accent
// exposure "before today" for every listed accent (study accents hidden
// among distractors), per-study-accent comprehensibility/accentedness
// (Munro & Derwing 1995 9-point scales), overall lip-sync noticing, and an
// optional funnel awareness probe.
const AccentRatingSchema = z.object({
  comprehensibility: z.number().int().min(1).max(9),
  accentedness: z.number().int().min(1).max(9),
});

const CreatePostExperimentSchema = z.object({
  idempotency_key: z.string().uuid(),
  session_id: z.string().uuid(),
  accent_exposure: z.record(z.string(), z.enum(EXPOSURE_FREQUENCY)),
  accent_list_order: z.array(z.string()).min(1),
  accent_ratings: z.object({ Familiar: AccentRatingSchema, Unfamiliar: AccentRatingSchema }),
  lip_sync_noticed: z.enum(LIP_SYNC_NOTICED),
  // Dropped from the questionnaire 2026-10-08 (kept optional for old rows).
  lip_sync_match_rating: z.number().int().min(1).max(7).optional(),
  awareness_probe: z.string().trim().max(2000).optional(),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreatePostExperimentSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent("post_experiment_responses", parsed.data, "id");

  if (error) {
    return apiErrorResponse(
      error.code === POSTGRES_UNIQUE_VIOLATION ? "The end-of-study questionnaire was already submitted." : error.message,
      statusForPostgresError(error.code)
    );
  }

  return NextResponse.json({ postExperimentResponse: data }, { status: 201 });
}
