import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";
import { upsertIdempotent } from "@/lib/idempotentUpsert";

// One row per question per trial - mirrors ComprehensionQuizController /
// LoggingService.LogComprehensionResponse exactly, including logging
// correct_answer alongside selected_answer (not just is_correct) so scoring
// can be re-verified post-hoc without needing the original question bank.
const CreateComprehensionResponseSchema = z.object({
  idempotency_key: z.string().uuid(),
  trial_id: z.string().uuid(),
  question_index: z.number().int().min(0),
  question_text: z.string().trim().min(1),
  selected_answer: z.string().trim().min(1),
  correct_answer: z.string().trim().min(1),
  is_correct: z.boolean(),
  // Option order is shuffled per presentation (avoids the always-option-1
  // position bias) - log exactly what was shown and where the pick was.
  presented_options: z.array(z.string()).min(2).optional(),
  selected_position: z.number().int().min(0).optional(),
  // Question shown -> answer tap, from the touch event's timestamp.
  response_time_ms: z.number().min(0).optional(),
  // Question shown -> first option tap, and how many times the choice was
  // changed before confirming (select-then-Next).
  first_selection_ms: z.number().min(0).optional(),
  answer_changes: z.number().int().min(0).optional(),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateComprehensionResponseSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent("comprehension_responses", parsed.data, "id");

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ comprehensionResponse: data }, { status: 201 });
}
