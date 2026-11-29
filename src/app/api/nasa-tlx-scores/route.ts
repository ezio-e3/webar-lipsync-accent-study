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

// Full 6-subscale Raw NASA-TLX, 1-7 per subscale - mirrors
// CognitiveLoadSurveyController/LoggingService.LogNasaTlxRatings exactly.
// average_score is a generated column in Postgres (see sql/schema.sql), not
// computed here, so the stored average can never drift from the six raw
// ratings it's derived from.
const RatingSchema = z.number().int().min(1).max(7);

const CreateNasaTlxScoreSchema = z.object({
  idempotency_key: z.string().uuid(),
  trial_id: z.string().uuid(),
  mental_demand: RatingSchema,
  physical_demand: RatingSchema,
  temporal_demand: RatingSchema,
  performance: RatingSchema,
  effort: RatingSchema,
  frustration: RatingSchema,
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateNasaTlxScoreSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent(
    "nasa_tlx_scores",
    parsed.data,
    "id, average_score"
  );

  if (error) {
    // trial_id conflict is a genuinely different write attempt (different
    // idempotency_key submitting a second rating for the same trial), not a
    // retry - upsertIdempotent only suppresses conflicts on idempotency_key.
    return apiErrorResponse(
      error.code === POSTGRES_UNIQUE_VIOLATION
        ? "NASA-TLX ratings have already been submitted for this trial."
        : error.message,
      statusForPostgresError(error.code)
    );
  }

  return NextResponse.json({ nasaTlxScore: data }, { status: 201 });
}
