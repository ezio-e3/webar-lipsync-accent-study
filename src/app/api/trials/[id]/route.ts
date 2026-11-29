import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/serverClient";
import { apiErrorResponse } from "@/lib/apiHelpers";

// Marks a trial complete (mirrors TrialCompleteButtonController calling
// ExperimentController.CompleteTrial() directly on explicit participant/
// researcher action, not a timer).
export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { data, error } = await supabaseServer
    .from("trials")
    .update({ completed_at: new Date().toISOString() })
    .eq("id", id)
    .select("id, completed_at")
    .maybeSingle();

  if (error) {
    return apiErrorResponse(error.message, 500);
  }
  if (!data) {
    return apiErrorResponse("Trial not found.", 404);
  }

  return NextResponse.json({ trial: data });
}
