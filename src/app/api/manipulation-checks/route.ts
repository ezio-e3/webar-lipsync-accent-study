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
import { ACCENT_CONDITIONS, INTERRUPTION_LEVELS, MANIPULATION_CHECK_LIP_SYNC } from "@/lib/types";

// New instrument (no Unity equivalent) - confirms a participant actually
// perceived the two manipulated variables (accent familiarity, lip-sync
// fidelity) as intended. Required to validly interpret a 2x2 factorial
// result: if participants can't tell HighFidelity from Degraded lip-sync,
// any comprehension/cognitive-load difference between those cells isn't
// evidence the manipulation "worked."
const CreateManipulationCheckSchema = z.object({
  idempotency_key: z.string().uuid(),
  trial_id: z.string().uuid(),
  perceived_accent_familiarity: z.enum(ACCENT_CONDITIONS),
  perceived_lip_sync_quality: z.enum(MANIPULATION_CHECK_LIP_SYNC),
  confidence_rating: z.number().int().min(1).max(5).optional(),
  // Self-reported - a web page can't detect a notification banner or a
  // hardware volume change, so ask (review §4).
  interrupted: z.enum(INTERRUPTION_LEVELS).optional(),
  volume_changed: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateManipulationCheckSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent("manipulation_checks", parsed.data, "id");

  if (error) {
    return apiErrorResponse(
      error.code === POSTGRES_UNIQUE_VIOLATION
        ? "A manipulation check has already been submitted for this trial."
        : error.message,
      statusForPostgresError(error.code)
    );
  }

  return NextResponse.json({ manipulationCheck: data }, { status: 201 });
}
