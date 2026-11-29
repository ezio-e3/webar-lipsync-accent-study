import { NextResponse } from "next/server";
import { stimulusConfig } from "@/lib/stimulusConfig";

// Public, read-only - no participant data, no secrets. Exposes the
// video_id/video_file/topic_id/accent_condition/lip_sync_condition mapping
// for all 8 slots so the client and researcher tooling can both inspect the
// current stimulus set without duplicating it.
export async function GET() {
  return NextResponse.json(stimulusConfig);
}
