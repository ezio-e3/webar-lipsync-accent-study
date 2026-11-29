import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, zodErrorResponse } from "@/lib/apiHelpers";
import { resolveConditionOrder } from "@/lib/counterbalance";
import { upsertIdempotent } from "@/lib/idempotentUpsert";
import type { StimulusSlot } from "@/lib/types";

const CreateSessionSchema = z.object({
  idempotency_key: z.string().uuid(),
  participant_id: z.string().uuid(),
  // Freeform browser/device capability snapshot - shape intentionally
  // unopinionated (see sql/schema.sql's device_info comment).
  device_info: z.record(z.string(), z.unknown()).optional(),
  // A session can only be created after CompatibilityGate has passed, so
  // the client sends true here (review §2.8 - this was never set before).
  device_checks_passed: z.boolean().optional(),
});

interface SessionRow {
  id: string;
  condition_order: StimulusSlot[];
  condition_order_index: number;
  current_state: string;
  started_at: string;
}

// Starts a session for an already-registered participant: resolves this
// participant's counterbalanced 8-trial condition order server-side (never
// trust the client to supply its own condition assignment) and persists it
// on the session row so every subsequent /api/trials call for this session
// reads from that fixed, already-assigned sequence.
//
// Idempotent on idempotency_key - if a flaky connection causes the client to
// retry this exact request, the participant's enrollment_sequence hasn't
// changed, so resolveConditionOrder recomputes the identical condition order
// either way; the upsert just guarantees only one session row ever exists
// for that specific request regardless of retries.
export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { idempotency_key, participant_id, device_info, device_checks_passed } = parsed.data;

  const { data: participant, error: participantError } = await supabaseServer
    .from("participants")
    .select("enrollment_sequence")
    .eq("id", participant_id)
    .single();

  if (participantError || !participant) {
    return apiErrorResponse("Participant not found.", 404);
  }

  const { conditionOrderIndex, slots } = resolveConditionOrder(participant.enrollment_sequence);

  const { data: session, error: sessionError } = await upsertIdempotent<SessionRow>(
    "sessions",
    {
      idempotency_key,
      participant_id,
      device_info: device_info ?? null,
      device_checks_passed: device_checks_passed ?? false,
      condition_order: slots,
      condition_order_index: conditionOrderIndex,
      current_state: "ParticipantRegistration",
      started_at: new Date().toISOString(),
    },
    "id, condition_order, condition_order_index, current_state, started_at"
  );

  if (sessionError) {
    return apiErrorResponse(sessionError.message, 500);
  }

  return NextResponse.json({ session }, { status: 201 });
}
