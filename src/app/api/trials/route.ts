import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, POSTGRES_UNIQUE_VIOLATION, zodErrorResponse } from "@/lib/apiHelpers";
import { upsertIdempotent } from "@/lib/idempotentUpsert";
import type { StimulusSlot } from "@/lib/types";

const CreateTrialSchema = z.object({
  idempotency_key: z.string().uuid(),
  session_id: z.string().uuid(),
  trial_index: z.number().int().min(0).max(7),
});

// The client only ever names WHICH trial (trial_index) to start - condition
// fields are always looked up server-side from the session's already-resolved
// condition_order (set once in POST /api/sessions), never accepted from the
// request body. This is the enforcement point that keeps a participant's
// logged data trustworthy even if the client were compromised or buggy.
export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateTrialSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { idempotency_key, session_id, trial_index } = parsed.data;

  const { data: session, error: sessionError } = await supabaseServer
    .from("sessions")
    .select("condition_order")
    .eq("id", session_id)
    .single();

  if (sessionError || !session) {
    return apiErrorResponse("Session not found.", 404);
  }

  const slots = session.condition_order as StimulusSlot[];
  const slot = slots[trial_index];
  if (!slot) {
    return apiErrorResponse(
      `trial_index ${trial_index} is out of range for this session's ${slots.length}-slot condition order.`,
      400
    );
  }

  const { data: trial, error: trialError } = await upsertIdempotent(
    "trials",
    {
      idempotency_key,
      session_id,
      trial_index,
      slot_index: slot.slot_index,
      video_id: slot.video_id,
      topic_id: slot.topic_id,
      accent_condition: slot.accent_condition,
      lip_sync_condition: slot.lip_sync_condition,
      repetition_index: slot.repetition_index,
      started_at: new Date().toISOString(),
    },
    "*"
  );

  if (trialError) {
    // (session_id, trial_index) conflict is a genuinely different write
    // attempt (different idempotency_key trying to start the same trial
    // slot twice) - upsertIdempotent only suppresses conflicts on
    // idempotency_key itself.
    return apiErrorResponse(
      trialError.code === POSTGRES_UNIQUE_VIOLATION
        ? "This trial_index has already been started for this session."
        : trialError.message,
      trialError.code === POSTGRES_UNIQUE_VIOLATION ? 409 : 500
    );
  }

  return NextResponse.json({ trial }, { status: 201 });
}
