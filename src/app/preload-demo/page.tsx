"use client";

import { useEffect, useState } from "react";
import { AssetPreloader } from "@/components/AssetPreloader";
import { useCachedVideoUrl } from "@/lib/useCachedVideoUrl";
import { startBackgroundSync, syncQueue } from "@/lib/backgroundSync";
import { enqueue, getQueueStats, type QueueStats } from "@/lib/offlineQueue";
import { stimulusConfig } from "@/lib/stimulusConfig";

// Manual verification page for Phase 2 - not part of the experiment flow
// itself. Exercises both deliverables end to end: the asset preloader
// against the 4 unique placeholder videos, and the offline queue/sync
// utility against a throwaway test endpoint call.
export default function PreloadDemoPage() {
  const [assetsReady, setAssetsReady] = useState(false);
  const [queueStats, setQueueStats] = useState<QueueStats | null>(null);

  useEffect(() => {
    const stop = startBackgroundSync();
    const refresh = () => getQueueStats().then(setQueueStats);
    refresh();
    const intervalId = window.setInterval(refresh, 2000);
    return () => {
      stop();
      window.clearInterval(intervalId);
    };
  }, []);

  const videoFiles = stimulusConfig.slots.map((slot) => slot.video_file);
  const { url: firstVideoUrl } = useCachedVideoUrl(assetsReady ? videoFiles[0] : null);

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>Phase 2 manual test</h1>

      <section>
        <h2>1. Asset preloader</h2>
        {assetsReady ? (
          <div>
            <p>All {new Set(videoFiles).size} unique videos ready.</p>
            <video
              src={firstVideoUrl ?? undefined}
              controls
              style={{ maxWidth: 320 }}
            />
          </div>
        ) : (
          <AssetPreloader videoFiles={videoFiles} onAllReady={() => setAssetsReady(true)} />
        )}
      </section>

      <section style={{ marginTop: 32 }}>
        <h2>2. Offline queue + background sync</h2>
        <button
          type="button"
          onClick={async () => {
            await enqueue("/api/manipulation-checks", {
              trial_id: "00000000-0000-0000-0000-000000000000",
              perceived_accent_familiarity: "Familiar",
              perceived_lip_sync_quality: "Matched",
            });
            getQueueStats().then(setQueueStats);
          }}
        >
          Enqueue a test event
        </button>{" "}
        <button type="button" onClick={() => syncQueue().then(() => getQueueStats().then(setQueueStats))}>
          Force sync now
        </button>
        <pre>{JSON.stringify(queueStats, null, 2)}</pre>
        <p style={{ fontSize: 13, color: "#888" }}>
          The test event references a nonexistent trial_id on purpose, so the server should
          reject it with 400 (foreign key violation) and this should settle into
          &quot;failed&quot; (not retry forever) - confirming the queue correctly distinguishes a
          permanent rejection from a transient network failure.
        </p>
      </section>
    </main>
  );
}
