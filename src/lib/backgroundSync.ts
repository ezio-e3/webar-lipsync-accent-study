import { timeoutSignal } from "@/lib/resilientFetch";
import {
  getRequestsByStatus,
  resetInterruptedSyncs,
  markFailed,
  markPendingRetry,
  markSyncing,
  markSynced,
} from "@/lib/offlineQueue";

export interface SyncResult {
  synced: number;
  retriedLater: number;
  failedPermanently: number;
}

// NOTE ON "BACKGROUND": the Web Background Sync API
// (ServiceWorkerRegistration.sync) would let a service worker flush this
// queue even while the tab/browser is fully closed, but it has ZERO support
// in iOS Safari - the exact platform this experiment targets (the Unity
// blueprint uses ARKit, i.e. iPhone). So "background" here means
// "opportunistically, whenever this tab is open and online": on reconnect,
// on tab focus, and on a polling interval as a fallback for browsers that
// don't fire 'online' reliably - not "syncs while the phone is asleep."
// Anything queued while the tab is fully closed waits until it's reopened.
// Only one pass at a time. The interval, "online" and visibility triggers
// can otherwise overlap and post the same item twice - harmless (the server
// dedupes on idempotency_key) but wasteful on mobile data.
let inFlight: Promise<SyncResult> | null = null;

export function syncQueue(): Promise<SyncResult> {
  if (!inFlight) {
    inFlight = runSyncPass().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

async function runSyncPass(): Promise<SyncResult> {
  const result: SyncResult = { synced: 0, retriedLater: 0, failedPermanently: 0 };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return result;
  }

  const pending = await getRequestsByStatus("pending");

  for (const request of pending) {
    await markSyncing(request.idempotencyKey);

    try {
      const response = await fetch(request.endpoint, {
        method: request.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request.body),
        // A hung request would otherwise block the whole (serial) pass.
        signal: timeoutSignal(15_000),
      });

      if (response.ok) {
        await markSynced(request.idempotencyKey);
        result.synced++;
        continue;
      }

      // 4xx means the request itself is wrong (bad payload, referenced row
      // missing) - retrying an identical payload will never succeed, so stop
      // auto-retrying it. 5xx is the server's problem right now, not this
      // request's fault - retry later.
      if (response.status >= 400 && response.status < 500) {
        const body = await response.text();
        await markFailed(request.idempotencyKey, `HTTP ${response.status}: ${body}`);
        result.failedPermanently++;
      } else {
        await markPendingRetry(request.idempotencyKey, `HTTP ${response.status}`);
        result.retriedLater++;
      }
    } catch (err) {
      // fetch() throws on network-level failures (offline, DNS, connection
      // reset) - always transient from this app's point of view, retry later.
      const message = err instanceof Error ? err.message : "Unknown network error";
      await markPendingRetry(request.idempotencyKey, message);
      result.retriedLater++;
    }
  }

  return result;
}

// Short enough that data reaches the server close to real time during a
// session, so little is left queued when the participant reaches the end.
const POLL_INTERVAL_MS = 5_000;

// Wires up every "we might be online now" signal this app can reasonably
// observe and fires an immediate sync attempt on each. Call once from a
// client component's effect (e.g. the root layout). Returns a cleanup
// function for that effect.
export function startBackgroundSync(): () => void {
  const attemptSync = () => {
    syncQueue().catch(() => {
      // syncQueue already routes per-item failures into the queue's own
      // status tracking - a rejection here would only mean something broke
      // the loop itself (e.g. IndexedDB unavailable), not a single request
      // failing, so there's nothing more useful to do than let the next
      // trigger try again.
    });
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      attemptSync();
    }
  };

  // Requeue items left "syncing" (tab closed mid-request) or "failed" (see
  // resetInterruptedSyncs) - otherwise they'd never be sent again. Safe: a
  // re-send of something that did land is deduped by idempotency_key.
  resetInterruptedSyncs()
    .catch(() => {})
    .finally(attemptSync);

  window.addEventListener("online", attemptSync);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  const intervalId = window.setInterval(attemptSync, POLL_INTERVAL_MS);

  return () => {
    window.removeEventListener("online", attemptSync);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.clearInterval(intervalId);
  };
}
