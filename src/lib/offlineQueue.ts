import { openDB, type DBSchema, type IDBPDatabase } from "idb";

// Local-first durability, mirroring the Unity blueprint's LoggingService
// design philosophy: every event is written to durable local storage
// synchronously, decoupled from whether/when it actually reaches the server.
// LoggingService did this with an append-only file on disk (survives a crash
// or OS-suspended app); this is the browser equivalent using IndexedDB
// (survives a dropped connection, a backgrounded tab, or a reload), synced
// out via backgroundSync.ts whenever the network allows.

export type QueuedRequestStatus = "pending" | "syncing" | "synced" | "failed";

export interface QueuedRequest {
  // Doubles as the IndexedDB key AND the idempotency_key sent to the server
  // - the same UUID identifies "this one event" end to end, so retrying it
  // any number of times can never produce more than one database row.
  idempotencyKey: string;
  endpoint: string;
  // Every route this queue targets is a POST (see src/app/api/**/route.ts) -
  // no queued write in this app ever needs PATCH/PUT semantics, since
  // in-place updates (session/trial state transitions) are called directly
  // and awaited rather than queued, being naturally idempotent already.
  method: "POST";
  body: Record<string, unknown>;
  queuedAtUnixMs: number;
  attempts: number;
  lastAttemptAtUnixMs: number | null;
  lastError: string | null;
  status: QueuedRequestStatus;
}

interface OfflineQueueDB extends DBSchema {
  queuedRequests: {
    key: string;
    value: QueuedRequest;
    indexes: { "by-status": QueuedRequestStatus };
  };
}

const DB_NAME = "webar-experiment-queue";
const DB_VERSION = 1;
const STORE_NAME = "queuedRequests";

let dbPromise: Promise<IDBPDatabase<OfflineQueueDB>> | null = null;

function getDb(): Promise<IDBPDatabase<OfflineQueueDB>> {
  if (!dbPromise) {
    dbPromise = openDB<OfflineQueueDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "idempotencyKey" });
        store.createIndex("by-status", "status");
      },
    });
  }
  return dbPromise;
}

// Writes an event to the local queue FIRST, before any network attempt -
// callers should treat this resolving as "the data is safe" and never block
// UI flow on network success. idempotency_key is injected into the stored
// body automatically so callers never have to remember to add it themselves.
export async function enqueue(
  endpoint: string,
  body: Record<string, unknown>
): Promise<QueuedRequest> {
  const idempotencyKey = crypto.randomUUID();
  const request: QueuedRequest = {
    idempotencyKey,
    endpoint,
    method: "POST",
    body: { ...body, idempotency_key: idempotencyKey },
    queuedAtUnixMs: Date.now(),
    attempts: 0,
    lastAttemptAtUnixMs: null,
    lastError: null,
    status: "pending",
  };

  const db = await getDb();
  await db.put(STORE_NAME, request);
  return request;
}

export async function getRequestsByStatus(
  ...statuses: QueuedRequestStatus[]
): Promise<QueuedRequest[]> {
  const db = await getDb();
  const all = await db.getAll(STORE_NAME);
  return all.filter((request) => statuses.includes(request.status));
}

export async function markSyncing(idempotencyKey: string): Promise<void> {
  await updateRequest(idempotencyKey, (request) => ({
    ...request,
    status: "syncing",
    attempts: request.attempts + 1,
    lastAttemptAtUnixMs: Date.now(),
  }));
}

export async function markSynced(idempotencyKey: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, idempotencyKey);
}

export async function markFailed(idempotencyKey: string, errorMessage: string): Promise<void> {
  await updateRequest(idempotencyKey, (request) => ({
    ...request,
    status: "failed",
    lastError: errorMessage,
  }));
}

// Puts a request back to "pending" so the next sync pass retries it -
// distinct from "failed" (which marks a request the sync loop gave up on
// for now but should still retry later; see backgroundSync.ts's retry
// policy for what actually revisits "failed" items).
export async function markPendingRetry(idempotencyKey: string, errorMessage: string): Promise<void> {
  await updateRequest(idempotencyKey, (request) => ({
    ...request,
    status: "pending",
    lastError: errorMessage,
  }));
}

async function updateRequest(
  idempotencyKey: string,
  updater: (request: QueuedRequest) => QueuedRequest
): Promise<void> {
  const db = await getDb();
  const existing = await db.get(STORE_NAME, idempotencyKey);
  if (!existing) {
    return;
  }
  await db.put(STORE_NAME, updater(existing));
}

// Run once per page load. Items stuck in "syncing" (tab closed or reloaded
// mid-request) go back to "pending". So do "failed" items (rejected with a
// 4xx): the usual cause in practice is a server-side fix not yet deployed
// (e.g. a schema migration not yet run), so each page load gives them one
// more chance instead of losing them for good. A genuinely bad payload just
// fails again, once per load.
export async function resetInterruptedSyncs(): Promise<number> {
  const db = await getDb();
  const all = await db.getAll(STORE_NAME);
  const stuck = all.filter((r) => r.status === "syncing" || r.status === "failed");
  for (const request of stuck) {
    await db.put(STORE_NAME, { ...request, status: "pending" });
  }
  return stuck.length;
}

// Full local copy of everything not yet confirmed by the server, for the
// researcher-mode backup download on the debrief screen.
export async function exportQueue(): Promise<QueuedRequest[]> {
  const db = await getDb();
  return db.getAll(STORE_NAME);
}

export interface QueueStats {
  pending: number;
  syncing: number;
  synced: number;
  failed: number;
  total: number;
}

// "synced" is always 0 here since markSynced() deletes the row outright
// (no reason to keep a local copy of something durably stored server-side) -
// included in the shape anyway so a diagnostics UI can show "X synced this
// session" by tracking it separately if that's ever wanted.
export async function getQueueStats(): Promise<QueueStats> {
  const db = await getDb();
  const all = await db.getAll(STORE_NAME);
  return {
    pending: all.filter((r) => r.status === "pending").length,
    syncing: all.filter((r) => r.status === "syncing").length,
    synced: 0,
    failed: all.filter((r) => r.status === "failed").length,
    total: all.length,
  };
}
