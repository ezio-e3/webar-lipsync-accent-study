import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, zodErrorResponse } from "@/lib/apiHelpers";
import { EXPERIMENT_STATES } from "@/lib/types";

// Partial update - device check results once they resolve, and/or the
// experiment state as it advances (mirrors ExperimentController.CurrentState
// transitions from the Unity blueprint).
const UpdateSessionSchema = z
  .object({
    device_info: z.record(z.string(), z.unknown()).optional(),
    device_checks_passed: z.boolean().optional(),
    current_state: z.enum(EXPERIMENT_STATES).optional(),
    // Pre-session checklist attestations and audio setup (headphone type,
    // volume confirmation, headphone screening) - see
    // PreSessionChecklistScreen.tsx.
    pre_session_checklist: z.record(z.string(), z.unknown()).optional(),
    audio_setup: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field must be provided.",
  });

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = UpdateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.current_state === "ExperimentCompleted") {
    updates.ended_at = new Date().toISOString();
  }

  const { data, error } = await supabaseServer
    .from("sessions")
    .update(updates)
    .eq("id", id)
    .select("id, current_state, device_checks_passed, started_at, ended_at")
    .maybeSingle();

  if (error) {
    return apiErrorResponse(error.message, 500);
  }
  if (!data) {
    return apiErrorResponse("Session not found.", 404);
  }

  return NextResponse.json({ session: data });
}
