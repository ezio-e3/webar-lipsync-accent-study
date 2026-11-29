"use client";

import { useState } from "react";
import { AssetPreloader } from "@/components/AssetPreloader";
import { useCachedVideoUrl } from "@/lib/useCachedVideoUrl";
import { CompatibilityGate } from "@/components/CompatibilityGate";
import { WebARView } from "@/components/WebARView";
import { stimulusConfig } from "@/lib/stimulusConfig";

type Stage = "compatibility" | "preload" | "creating-trial" | "ar";

// Manual verification page for Phases 3-4 - chains every gate a real trial
// would go through (compatibility check -> asset preload -> throwaway
// participant/session/trial creation -> AR view) so WebARView's dual-task
// probe and orientation logging can be tested end to end against a REAL
// trial_id, not a fake one that would just 400 on every write. Not part of
// the actual experiment flow itself (no real participant intake UI, no
// condition-aware trial sequencing yet - that's later work).
export default function ArDemoPage() {
  const [stage, setStage] = useState<Stage>("compatibility");
  const [assetsReady, setAssetsReady] = useState(false);
  const [trialId, setTrialId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoFiles = stimulusConfig.slots.map((slot) => slot.video_file);
  const { url: firstVideoUrl } = useCachedVideoUrl(assetsReady ? videoFiles[0] : null);

  async function createThrowawayTrial() {
    try {
      const participantRes = await fetch("/api/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: crypto.randomUUID(),
          pseudonymous_id: `ARDEMO_${crypto.randomUUID()}`,
          consent_given: true,
        }),
      });
      const { participant } = await participantRes.json();
      if (!participant) throw new Error("Failed to create demo participant.");

      const sessionRes = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: crypto.randomUUID(),
          participant_id: participant.id,
        }),
      });
      const { session } = await sessionRes.json();
      if (!session) throw new Error("Failed to create demo session.");

      const trialRes = await fetch("/api/trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: crypto.randomUUID(),
          session_id: session.id,
          trial_index: 0,
        }),
      });
      const { trial } = await trialRes.json();
      if (!trial) throw new Error("Failed to create demo trial.");

      setTrialId(trial.id);
      setStage("ar");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set up a demo trial.");
    }
  }

  if (stage === "compatibility") {
    return <CompatibilityGate onAllPassed={() => setStage("preload")} />;
  }

  if (stage === "preload") {
    return (
      <AssetPreloader
        videoFiles={videoFiles}
        onAllReady={() => {
          setAssetsReady(true);
          setStage("creating-trial");
          createThrowawayTrial();
        }}
      />
    );
  }

  if (stage === "creating-trial" || !firstVideoUrl || !trialId) {
    return (
      <div style={{ padding: 24, color: "white" }}>
        {error ? `Error: ${error}` : "Setting up a demo trial..."}
      </div>
    );
  }

  return (
    <>
      <WebARView videoSrc={firstVideoUrl} trialId={trialId} onError={setError} />
      {error && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            background: "#c0392b",
            color: "white",
            padding: 12,
            zIndex: 10,
          }}
        >
          {error}
        </div>
      )}
    </>
  );
}
