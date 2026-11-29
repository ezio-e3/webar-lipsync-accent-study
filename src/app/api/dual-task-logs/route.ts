import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";
import { DUAL_TASK_MODALITIES, DUAL_TASK_RESPONSE_TYPES } from "@/lib/types";

// New instrument (no Unity equivalent) - a secondary-task reaction-time
// probe. probe_onset_unix_ms/response_unix_ms are millisecond epoch values
// the client must derive from performance.now() + performance.timeOrigin,
// not Date.now() directly, so reaction_time_ms is never skewed by a system
// clock adjustment mid-session.
//
// Each entry carries its own idempotency_key (minted once when the probe
// event is queued in IndexedDB) - a retried batch may contain a mix of
// already-synced and brand-new entries (e.g. the connection dropped partway
// through a previous attempt), so the upsert below dedupes per-row rather
// than per-request.
const DualTaskEntrySchema = z.object({
  idempotency_key: z.string().uuid(),
  // Absent for a FalseAlarm (a response with no stimulus showing).
  probe_index: z.number().int().min(0).optional(),
  stimulus_modality: z.enum(DUAL_TASK_MODALITIES),
  probe_onset_unix_ms: z.number().int().optional(),
  response_unix_ms: z.number().int().optional(),
  response_type: z.enum(DUAL_TASK_RESPONSE_TYPES),
});

// Accepts a batch per request - probes fire many times per trial, and
// batching avoids a network round trip per probe on mobile.
// block = "trial" (default) needs trial_id; block = "baseline" (the ISO
// 17488 DRT-only baseline, which has no trial) needs session_id instead.
const CreateDualTaskLogsSchema = z
  .object({
    block: z.enum(["trial", "baseline"]).default("trial"),
    trial_id: z.string().uuid().optional(),
    session_id: z.string().uuid().optional(),
    entries: z.array(DualTaskEntrySchema).min(1).max(200),
  })
  .refine((d) => (d.block === "trial" ? Boolean(d.trial_id) : Boolean(d.session_id)), {
    message: "trial blocks need trial_id; baseline blocks need session_id.",
  });

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateDualTaskLogsSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { block, trial_id, session_id, entries } = parsed.data;

  const rows = entries.map((entry) => ({
    idempotency_key: entry.idempotency_key,
    block,
    trial_id: trial_id ?? null,
    session_id: session_id ?? null,
    probe_index: entry.probe_index ?? null,
    stimulus_modality: entry.stimulus_modality,
    probe_onset_unix_ms: entry.probe_onset_unix_ms ?? null,
    response_unix_ms: entry.response_unix_ms ?? null,
    reaction_time_ms:
      entry.response_unix_ms !== undefined && entry.probe_onset_unix_ms !== undefined
        ? entry.response_unix_ms - entry.probe_onset_unix_ms
        : null,
    response_type: entry.response_type,
  }));

  // ON CONFLICT (idempotency_key) DO NOTHING for the whole batch in one
  // statement - already-synced entries from a prior partial attempt are
  // silently skipped, new ones insert, in a single round trip.
  const { error } = await supabaseServer
    .from("dual_task_logs")
    .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true });

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ accepted: rows.length }, { status: 201 });
}
