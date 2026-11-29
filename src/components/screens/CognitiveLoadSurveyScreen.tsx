"use client";

import { useState } from "react";
import { enqueue } from "@/lib/offlineQueue";

// Standard Raw NASA-TLX item wording (Hart & Staveland, 1988; NASA's
// published form says "the task"). Unity's controller said "that trial",
// which is researcher jargon to participants; changed back to "the task" in
// the final review (2026-10-12). Performance is
// deliberately the only subscale where low=good/high=bad is reversed from
// the other five (1=Perfect, 7=Failure) - matches the original instrument.
const SUBSCALES = [
  { key: "mental_demand", prompt: "How mentally demanding was the task?", low: "Very Low", high: "Very High" },
  { key: "physical_demand", prompt: "How physically demanding was the task?", low: "Very Low", high: "Very High" },
  {
    key: "temporal_demand",
    prompt: "How hurried or rushed was the pace of the task?",
    low: "Very Low",
    high: "Very High",
  },
  {
    key: "performance",
    prompt: "How successful were you in accomplishing what you were asked to do?",
    low: "Perfect",
    high: "Failure",
  },
  {
    key: "effort",
    prompt: "How hard did you have to work to accomplish your level of performance?",
    low: "Very Low",
    high: "Very High",
  },
  {
    key: "frustration",
    prompt: "How insecure, discouraged, irritated, stressed, and annoyed were you?",
    low: "Very Low",
    high: "Very High",
  },
] as const;

export interface CognitiveLoadSurveyScreenProps {
  trialId: string;
  onComplete: () => void;
}

// All six subscales on ONE screen (timing review 2026-10-08), as on the
// original NASA-TLX paper rating sheet, instead of six sequential screens.
// Saves ~15-20 s per trial; each row is selected independently and can be
// changed, and Continue enables only when all six are rated, so a double
// tap can't answer two subscales.
export function CognitiveLoadSurveyScreen({ trialId, onComplete }: CognitiveLoadSurveyScreenProps) {
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const complete = SUBSCALES.every((sub) => ratings[sub.key] !== undefined);

  function submit() {
    if (!complete) return;
    enqueue("/api/nasa-tlx-scores", { trial_id: trialId, ...ratings });
    onComplete();
  }

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "8px 16px 24px", color: "white" }}>
      <p style={{ fontSize: 14, color: "#999" }}>About the video you just watched</p>
      {SUBSCALES.map((sub) => (
        <div key={sub.key} style={{ margin: "14px 0 18px" }}>
          <p style={{ margin: "0 0 6px", fontWeight: "bold" }}>{sub.prompt}</p>
          <div style={{ display: "flex", gap: 4 }}>
            {[1, 2, 3, 4, 5, 6, 7].map((rating) => (
              <button
                key={rating}
                type="button"
                aria-pressed={ratings[sub.key] === rating}
                aria-label={`${sub.prompt} ${rating}`}
                onClick={() => setRatings((prev) => ({ ...prev, [sub.key]: rating }))}
                style={{
                  flex: 1,
                  padding: 0,
                  height: 44,
                  background: ratings[sub.key] === rating ? "#3f7a3f" : "#333340",
                }}
              >
                {rating}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#aaa", marginTop: 3 }}>
            <span>{sub.low}</span>
            <span>{sub.high}</span>
          </div>
        </div>
      ))}
      <button type="button" disabled={!complete} onClick={submit} style={{ width: "100%" }}>
        Continue
      </button>
    </div>
  );
}
