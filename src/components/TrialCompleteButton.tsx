"use client";

import { useResearcherMode } from "@/lib/debugVisibilityContext";

// Faithful port of TrialCompleteButtonController.cs - a trial's real end is
// a deliberate participant/researcher action, not a guessed duration
// (Unity's own comment: replaces an earlier fixed-timer auto-completion).
//
// Only shown once the stimulus clip has played to its end (pre-Phase-5
// review §2.1) - before this, a participant could end a trial seconds in and
// nothing recorded how much they had watched. In researcher mode
// (?researcher=1) a separate, clearly labelled "skip" button is shown
// instead until the clip ends, so researcher testing still looks exactly
// like the participant view (the participant button appearing early read
// as a regression in testing).
export function TrialCompleteButton({ enabled, onClick }: { enabled: boolean; onClick: () => void }) {
  const isResearcherMode = useResearcherMode();
  if (!enabled) {
    if (!isResearcherMode) return null;
    return (
      <button
        type="button"
        onClick={onClick}
        style={{
          position: "fixed",
          top: "calc(72px + env(safe-area-inset-top))",
          right: 8,
          padding: "6px 10px",
          background: "rgba(120,40,40,0.85)",
          color: "white",
          border: "1px dashed #fff",
          borderRadius: 4,
          fontSize: 12,
          zIndex: 30,
        }}
      >
        Researcher: skip trial
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        position: "fixed",
        bottom: "calc(96px + env(safe-area-inset-bottom))",
        left: "50%",
        transform: "translateX(-50%)",
        padding: "16px 32px",
        background: "#3f7a3f",
        color: "white",
        border: "none",
        borderRadius: 4,
        fontSize: 18,
        zIndex: 10,
      }}
    >
      Continue to questions
    </button>
  );
}
