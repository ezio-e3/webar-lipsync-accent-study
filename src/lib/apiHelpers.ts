import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export function zodErrorResponse(error: ZodError) {
  return NextResponse.json(
    { error: "Validation failed", details: error.issues },
    { status: 400 }
  );
}

export function apiErrorResponse(message: string, status = 500) {
  return NextResponse.json({ error: message }, { status });
}

// Postgres unique_violation - lets route handlers turn a duplicate insert
// (e.g. a pseudonymous_id or trial_id that already exists) into a 409
// instead of a generic 500.
export const POSTGRES_UNIQUE_VIOLATION = "23505";

// Postgres foreign_key_violation - e.g. a comprehension_responses/
// dual_task_logs/etc. row referencing a trial_id that doesn't exist. This is
// a bad request (4xx), not a server fault (5xx): matters beyond HTTP
// correctness because backgroundSync.ts's retry policy treats 5xx as
// transient/retry-later and 4xx as permanent/stop-retrying - misclassifying
// this as 500 would make the offline queue retry an unsendable request
// forever instead of surfacing it.
export const POSTGRES_FOREIGN_KEY_VIOLATION = "23503";

export function statusForPostgresError(code: string | undefined): number {
  if (code === POSTGRES_UNIQUE_VIOLATION) return 409;
  if (code === POSTGRES_FOREIGN_KEY_VIOLATION) return 400;
  return 500;
}

export async function parseJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
