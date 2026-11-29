import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse, parseJsonBody, statusForPostgresError, zodErrorResponse } from "@/lib/apiHelpers";

// WebAR equivalent of the Unity blueprint's ArPose sampling
// (ARFoundationManager.CameraPosition/CameraRotation via
// LoggingService.LogArPose, sampled on an interval rather than every frame).
// pos_x/y/z + rot_x/y/z/w map directly to WebXR's XRPose.transform
// position/orientation (or the DeviceOrientation API's alpha/beta/gamma
// converted to a quaternion, on browsers without WebXR pose tracking).
//
// Each entry carries its own idempotency_key for the same reason as
// dual-task-logs: a retried batch may partially overlap with one that
// already landed.
const OrientationEntrySchema = z.object({
  idempotency_key: z.string().uuid(),
  unix_time_ms: z.number().int(),
  monotonic_ms: z.number(),
  pos_x: z.number().optional(),
  pos_y: z.number().optional(),
  pos_z: z.number().optional(),
  rot_x: z.number().optional(),
  rot_y: z.number().optional(),
  rot_z: z.number().optional(),
  rot_w: z.number().optional(),
  tracking_state: z.string().optional(),
  // Angle (degrees) between camera-forward and the direction to the video
  // plane's center ("lip region" reference point) at sample time - see
  // sql/schema.sql's angular_offset_deg comment.
  angular_offset_deg: z.number().optional(),
});

const CreateOrientationLogsSchema = z.object({
  trial_id: z.string().uuid(),
  entries: z.array(OrientationEntrySchema).min(1).max(200),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (body === null) {
    return apiErrorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = CreateOrientationLogsSchema.safeParse(body);
  if (!parsed.success) {
    return zodErrorResponse(parsed.error);
  }

  const { trial_id, entries } = parsed.data;
  const rows = entries.map((entry) => ({ trial_id, ...entry }));

  const { error } = await supabaseServer
    .from("orientation_logs")
    .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true });

  if (error) {
    return apiErrorResponse(error.message, statusForPostgresError(error.code));
  }

  return NextResponse.json({ accepted: rows.length }, { status: 201 });
}
