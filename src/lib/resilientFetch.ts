// For the few requests the flow must wait on (participant/session/trial
// creation - their ids are needed before anything else can be logged, so
// they can't go through the offline queue). Retries network failures and
// 5xx with backoff; 4xx is returned immediately (the request itself is
// wrong, retrying won't help).
//
// Callers must reuse the SAME idempotency_key across retries of the same
// logical request: a first attempt can succeed server-side with the
// response lost on the way back, and only an identical key makes the retry
// a no-op instead of a duplicate (or a unique-constraint error).
export interface PostResult<T> {
  ok: boolean;
  status: number;
  json: T | null;
}

const BACKOFF_MS = [500, 1000, 2000, 4000];

// AbortSignal.timeout() is missing on older mobile browsers (iOS < 16);
// there, calling it would throw and make every request look failed.
export function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export async function postWithRetry<T>(
  url: string,
  body: Record<string, unknown>,
  onRetrying?: (attempt: number) => void
): Promise<PostResult<T>> {
  let last: PostResult<T> = { ok: false, status: 0, json: null };
  for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
    if (attempt > 0) {
      onRetrying?.(attempt);
      await new Promise((r) => setTimeout(r, BACKOFF_MS[attempt - 1]));
    }
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        // A dead connection can otherwise leave a request pending for
        // minutes, freezing the flow.
        signal: timeoutSignal(10_000),
      });
      const json = (await res.json().catch(() => null)) as T | null;
      last = { ok: res.ok, status: res.status, json };
      if (res.ok || (res.status >= 400 && res.status < 500)) return last;
    } catch {
      last = { ok: false, status: 0, json: null };
    }
  }
  return last;
}
