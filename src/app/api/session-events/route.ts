import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";

// Browser-interaction / session-integrity events (jsPsych's "record browser
// interactions" practice): visibility, blur/focus, fullscreen, orientation,
// wake lock, recenter presses. event_type is free text so new signals can be
// added without a migration; detail carries event-specific fields.
const SessionEventEntrySchema = z.object({
  idempotency_key: z.string().uuid(),
  event_type: z.string().trim().min(1).max(64),
  detail: z.record(z.string(), z.unknown()).optional(),
  unix_time_ms: z.number().int(),
  monotonic_ms: z.number(),
});

const CreateSessionEventsSchema = z.object({
  session_id: z.string().uuid(),
  trial_id: z.string().uuid().nullable().optional(),
  entries: z.array(SessionEventEntrySchema).min(1).max(200),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateSessionEventsSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { session_id, trial_id, entries } = parsed.data;
  const rows = entries.map((entry) => ({
    session_id,
    trial_id: trial_id ?? null,
    ...entry,
    detail: entry.detail ?? null,
  }));

  const { error } = await supabaseServer
    .from("session_events")
    .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true });

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ accepted: rows.length }, { status: 201 });
}
