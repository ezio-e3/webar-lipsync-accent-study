import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, parseJsonBody, POSTGRES_UNIQUE_VIOLATION, zodErrorResponse } from "@/lib/apiHelpers";
import { upsertIdempotent } from "@/lib/idempotentUpsert";
import { CEFR_LEVELS } from "@/lib/types";
import {
  AR_VR_EXPERIENCE,
  CURRENT_STATUS,
  GENDER,
  HIGHEST_QUALIFICATION,
} from "@/config/questionnaireConfig";

// Background questionnaire, redesigned in Phase 5 (docs/PHASE5_EVALUATION.md
// §2): every field maps to an analysis or reporting use. Native-language
// free text, subject area and accent familiarity were dropped from intake
// (familiarity moved to the end-of-study questionnaire).
const CreateParticipantSchema = z.object({
  idempotency_key: z.string().uuid(),
  pseudonymous_id: z.string().trim().min(1),
  english_first_language: z.boolean(),
  first_languages: z.string().trim().max(200).optional(),
  english_proficiency_cefr: z.enum(CEFR_LEVELS).optional(),
  current_status: z.enum(CURRENT_STATUS),
  highest_qualification: z.enum(HIGHEST_QUALIFICATION),
  age: z.number().int().min(16).max(100),
  gender: z.enum(GENDER).optional(),
  ar_vr_experience: z.enum(AR_VR_EXPERIENCE),
  consent_given: z.boolean().refine((value) => value === true, {
    message:
      "consent_given must be true - a participant row cannot be created without recorded consent.",
  }),
});

interface ParticipantRow {
  id: string;
  pseudonymous_id: string;
  enrollment_sequence: number;
  created_at: string;
}

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateParticipantSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { consent_given, ...rest } = parsed.data;

  const { data, error } = await upsertIdempotent<ParticipantRow>(
    "participants",
    {
      ...rest,
      consent_given,
      consent_given_at: new Date().toISOString(),
    },
    "id, pseudonymous_id, enrollment_sequence, created_at"
  );

  if (error) {
    // A pseudonymous_id conflict is a genuinely different write attempt
    // (different idempotency_key, same participant code), not a retry -
    // upsertIdempotent only suppresses conflicts on idempotency_key itself.
    return apiErrorResponse(
      error.code === POSTGRES_UNIQUE_VIOLATION
        ? "A participant with this pseudonymous_id already exists."
        : error.message,
      error.code === POSTGRES_UNIQUE_VIOLATION ? 409 : 500
    );
  }

  return NextResponse.json({ participant: data }, { status: 201 });
}
