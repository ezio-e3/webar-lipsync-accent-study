import "server-only";
import { supabaseServer } from "@/lib/supabase/serverClient";

export interface IdempotentUpsertError {
  message: string;
  code?: string;
}

export interface IdempotentUpsertResult<T> {
  data: T | null;
  error: IdempotentUpsertError | null;
}

// Every queueable write in this app carries a client-generated
// idempotency_key (see src/lib/offlineQueue.ts) that survives unchanged
// across retries of the same event. Upserting on that column with
// ignoreDuplicates makes replaying an event that already landed a silent
// no-op instead of a duplicate row - the follow-up select always returns the
// row's actual current state, so the caller can't tell (and doesn't need to
// know) whether THIS request was the one that inserted it or a retry of one
// that already had.
//
// A genuine conflict on a DIFFERENT unique constraint (e.g. participants'
// pseudonymous_id, trials' (session_id, trial_index)) still surfaces
// normally as a Postgres unique-violation error here, since ON CONFLICT only
// suppresses the constraint it names - callers should still check
// error.code for that case.
export async function upsertIdempotent<T>(
  table: string,
  row: Record<string, unknown> & { idempotency_key: string },
  selectColumns: string
): Promise<IdempotentUpsertResult<T>> {
  const { error: upsertError } = await supabaseServer
    .from(table)
    .upsert(row, { onConflict: "idempotency_key", ignoreDuplicates: true });

  if (upsertError) {
    return { data: null, error: upsertError };
  }

  const { data, error: selectError } = await supabaseServer
    .from(table)
    .select(selectColumns)
    .eq("idempotency_key", row.idempotency_key)
    .single();

  if (selectError) {
    return { data: null, error: selectError };
  }

  return { data: data as T, error: null };
}
