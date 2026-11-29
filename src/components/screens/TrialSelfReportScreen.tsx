"use client";

import { useState } from "react";
import { enqueue } from "@/lib/offlineQueue";
import { INTERRUPTION_LEVELS, type InterruptionLevel } from "@/lib/types";

export interface TrialSelfReportScreenProps {
  trialId: string;
  onComplete: () => void;
}

// Last step of each trial: integrity self-report only. A web page can't
// detect a notification banner over it or a hardware volume change, so
// these are asked. The accent / lip-sync manipulation-check questions that
// used to be here moved to the end of the study: asking them after every
// trial cues participants to the manipulation and can change how they watch
// (Hauser, Ellsworth & Gonzalez, 2018) - see docs/PHASE5_EVALUATION.md §1.1.
export function TrialSelfReportScreen({ trialId, onComplete }: TrialSelfReportScreenProps) {
  const [interrupted, setInterrupted] = useState<InterruptionLevel | null>(null);
  const [volumeChanged, setVolumeChanged] = useState<"No" | "Yes" | null>(null);

  function submit() {
    if (!interrupted || !volumeChanged) return;
    enqueue("/api/trial-self-reports", {
      trial_id: trialId,
      interrupted,
      volume_changed: volumeChanged === "Yes",
    });
    onComplete();
  }

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white" }}>
      <h2>Two quick checks</h2>

      <ChoiceRow
        prompt="Were you interrupted or distracted during that video (e.g. a notification, noise, someone talking to you)?"
        options={INTERRUPTION_LEVELS}
        selected={interrupted}
        onSelect={setInterrupted}
      />
      <ChoiceRow
        prompt="Did you change the volume during that video?"
        options={["No", "Yes"] as const}
        selected={volumeChanged}
        onSelect={setVolumeChanged}
      />

      <button type="button" onClick={submit} disabled={!interrupted || !volumeChanged} style={{ marginTop: 24, width: "100%" }}>
        Continue
      </button>
    </div>
  );
}

function ChoiceRow<T extends string>({
  prompt,
  options,
  selected,
  onSelect,
}: {
  prompt: string;
  options: readonly T[];
  selected: T | null;
  onSelect: (value: T) => void;
}) {
  return (
    <>
      <p style={{ marginTop: 24, marginBottom: 8 }}>{prompt}</p>
      <div style={{ display: "flex", gap: 8 }}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={selected === option}
          onClick={() => onSelect(option)}
            style={{
              flex: 1,
              padding: 12,
              background: selected === option ? "#3f7a3f" : "#333340",
              color: "white",
              border: "none",
              borderRadius: 4,
            }}
          >
            {option}
          </button>
        ))}
      </div>
    </>
  );
}
