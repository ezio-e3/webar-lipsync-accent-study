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
import { INTERRUPTION_LEVELS } from "@/lib/types";

// Per-trial integrity self-report: interruptions and volume changes can't be
// detected by a web page (notification banners, hardware volume keys), so
// they're asked. Deliberately contains nothing about accent or lip-sync -
// those moved to the end of the study (docs/PHASE5_EVALUATION.md §1.1).
const CreateTrialSelfReportSchema = z.object({
  idempotency_key: z.string().uuid(),
  trial_id: z.string().uuid(),
  interrupted: z.enum(INTERRUPTION_LEVELS),
  volume_changed: z.boolean(),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateTrialSelfReportSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { data, error } = await upsertIdempotent("trial_self_reports", parsed.data, "id");

  if (error) {
    return apiErrorResponse(
      error.code === POSTGRES_UNIQUE_VIOLATION ? "A self-report has already been submitted for this trial." : error.message,
      statusForPostgresError(error.code)
    );
  }

  return NextResponse.json({ trialSelfReport: data }, { status: 201 });
}
