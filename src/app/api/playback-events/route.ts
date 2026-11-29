import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";
import { PAUSE_REASONS, PLAYBACK_EVENT_TYPES } from "@/lib/types";

// Every play/pause/ended/stall of the stimulus clip, with the gate's pause
// reason - lets watched time and each interruption be reconstructed per
// trial (pre-Phase-5 review §2.1, §3.1).
const PlaybackEventEntrySchema = z.object({
  idempotency_key: z.string().uuid(),
  event_type: z.enum(PLAYBACK_EVENT_TYPES),
  reason: z.enum(PAUSE_REASONS).optional(),
  video_time_s: z.number().optional(),
  unix_time_ms: z.number().int(),
  monotonic_ms: z.number(),
});

const CreatePlaybackEventsSchema = z.object({
  trial_id: z.string().uuid(),
  entries: z.array(PlaybackEventEntrySchema).min(1).max(200),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreatePlaybackEventsSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { trial_id, entries } = parsed.data;
  const rows = entries.map((entry) => ({ trial_id, ...entry }));

  const { error } = await supabaseServer
    .from("playback_events")
    .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true });

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ accepted: rows.length }, { status: 201 });
}
