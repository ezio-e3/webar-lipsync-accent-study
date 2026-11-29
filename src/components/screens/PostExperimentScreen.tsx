"use client";

import { useState } from "react";
import { enqueue } from "@/lib/offlineQueue";
import {
  ACCENTEDNESS_SCALE,
  ACCENT_LIST,
  COMPREHENSIBILITY_SCALE,
  EXPOSURE_FREQUENCY,
  LIP_SYNC_NOTICED,
} from "@/config/questionnaireConfig";

type Exposure = (typeof EXPOSURE_FREQUENCY)[number];
type StudyAccent = "Familiar" | "Unfamiliar";

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// End-of-study questionnaire (docs/PHASE5_EVALUATION.md §1.2, §3), asked
// from memory (no clip replay - researcher's decision). Four pages:
//  0. Optional open awareness probe FIRST (final review 2026-10-12): funnel
//     debriefing asks the most general question before any specific one
//     (Bargh & Chartrand, 2000). It used to sit after the lip-sync item,
//     which named the manipulation and contaminated the answer.
//  1. "Before today" exposure to each listed accent, concrete frequency
//     anchors (Schaeffer, 1991), study accents hidden among distractors in a
//     shuffled order -> familiarity manipulation check + covariate.
//  2. For each study accent: comprehensibility and accentedness, Munro &
//     Derwing (1995) 9-point scales -> tied to the accent factor by naming
//     the accent. Comes AFTER page 1 so naming the accents can't bias the
//     exposure answers.
//  3. Lip-sync noticing (overall; can't be tied to a condition from memory -
//     a limitation).
export function PostExperimentScreen({ sessionId, onComplete }: { sessionId: string; onComplete: () => void }) {
  const [page, setPage] = useState<0 | 1 | 2 | 3>(0);
  const [accentOrder] = useState(() => shuffled(ACCENT_LIST));
  const [exposure, setExposure] = useState<Record<string, Exposure>>({});
  const [ratings, setRatings] = useState<Record<StudyAccent, { comprehensibility?: number; accentedness?: number }>>({
    Familiar: {},
    Unfamiliar: {},
  });
  const [lipSyncNoticed, setLipSyncNoticed] = useState<(typeof LIP_SYNC_NOTICED)[number] | null>(null);
  const [awareness, setAwareness] = useState("");

  const studyAccents = ACCENT_LIST.filter((a) => a.study) as Array<(typeof ACCENT_LIST)[number] & { study: StudyAccent }>;
  const page1Done = accentOrder.every((a) => exposure[a.key]);
  const page2Done = studyAccents.every((a) => ratings[a.study].comprehensibility && ratings[a.study].accentedness);

  function submit() {
    if (!lipSyncNoticed) return;
    enqueue("/api/post-experiment-responses", {
      session_id: sessionId,
      accent_exposure: exposure,
      accent_list_order: accentOrder.map((a) => a.key),
      accent_ratings: ratings,
      lip_sync_noticed: lipSyncNoticed,
      awareness_probe: awareness.trim() || undefined,
    });
    onComplete();
  }

  if (page === 0) {
    return (
      <Panel title="Last few questions (1 of 4)">
        <p>What do you think this study was testing? (optional)</p>
        <textarea value={awareness} onChange={(e) => setAwareness(e.target.value)} rows={3} style={{ width: "100%" }} />
        <button type="button" onClick={() => setPage(1)} style={{ width: "100%", marginTop: 16 }}>
          Continue
        </button>
      </Panel>
    );
  }

  if (page === 1) {
    return (
      <Panel title="Accents you know (2 of 4)">
        <p>
          <strong>Before today</strong>, how often did you hear English spoken with each of these accents (in person, on
          TV, online, anywhere)?
        </p>
        {accentOrder.map((accent) => (
          <div key={accent.key} style={{ margin: "16px 0" }}>
            <p style={{ margin: "0 0 6px", fontWeight: "bold" }}>{accent.label}</p>
            <Options
              options={EXPOSURE_FREQUENCY}
              selected={exposure[accent.key] ?? null}
              onSelect={(v) => setExposure((prev) => ({ ...prev, [accent.key]: v }))}
            />
          </div>
        ))}
        <button type="button" disabled={!page1Done} onClick={() => setPage(2)} style={{ width: "100%" }}>
          Continue
        </button>
      </Panel>
    );
  }

  if (page === 2) {
    return (
      <Panel title="The speakers (3 of 4)">
        <p>You heard speakers with two different accents. Thinking about each one overall:</p>
        {studyAccents.map((accent) => (
          <div key={accent.key} style={{ margin: "20px 0", paddingTop: 8, borderTop: "1px solid #333" }}>
            <p style={{ fontWeight: "bold" }}>{capitalise(accent.speakerDescription ?? accent.label)}</p>
            <Scale
              prompt="How easy or difficult was this speaker to understand?"
              scale={COMPREHENSIBILITY_SCALE}
              value={ratings[accent.study].comprehensibility ?? null}
              onChange={(v) => setRatings((prev) => ({ ...prev, [accent.study]: { ...prev[accent.study], comprehensibility: v } }))}
            />
            <Scale
              prompt="How strong was this speaker's accent?"
              scale={ACCENTEDNESS_SCALE}
              value={ratings[accent.study].accentedness ?? null}
              onChange={(v) => setRatings((prev) => ({ ...prev, [accent.study]: { ...prev[accent.study], accentedness: v } }))}
            />
          </div>
        ))}
        <button type="button" disabled={!page2Done} onClick={() => setPage(3)} style={{ width: "100%" }}>
          Continue
        </button>
      </Panel>
    );
  }

  return (
    <Panel title="The videos (4 of 4)">
      <p>Did you notice the speaker&apos;s lip movements not matching the speech?</p>
      <Options options={LIP_SYNC_NOTICED} selected={lipSyncNoticed} onSelect={setLipSyncNoticed} />
      {/* Timing review 2026-10-08: the overall 1-7 "how well did the lips
          match" rating was dropped - it overlapped this item, and with half
          the videos degraded an overall average is hard to interpret, while
          "in how many videos" maps directly onto the design. */}
      <button type="button" disabled={!lipSyncNoticed} onClick={submit} style={{ width: "100%", marginTop: 16 }}>
        Finish
      </button>
    </Panel>
  );
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Options<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: readonly T[];
  selected: T | null;
  onSelect: (v: T) => void;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={selected === option}
          onClick={() => onSelect(option)}
          style={{
            flex: "1 1 auto",
            padding: 8,
            background: selected === option ? "#3f7a3f" : "#333340",
            color: "white",
            border: "none",
            borderRadius: 4,
            fontSize: 13,
          }}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function Scale({
  prompt,
  scale,
  value,
  onChange,
}: {
  prompt: string;
  scale: { min: number; max: number; low: string; high: string };
  value: number | null;
  onChange: (v: number) => void;
}) {
  const points = Array.from({ length: scale.max - scale.min + 1 }, (_, i) => scale.min + i);
  return (
    <div style={{ margin: "12px 0" }}>
      <p style={{ margin: "0 0 6px" }}>{prompt}</p>
      <div style={{ display: "flex", gap: 4 }}>
        {points.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={value === p}
            onClick={() => onChange(p)}
            style={{
              flex: 1,
              padding: "10px 0",
              background: value === p ? "#3f7a3f" : "#333340",
              color: "white",
              border: "none",
              borderRadius: 4,
            }}
          >
            {p}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#aaa", marginTop: 4 }}>
        <span>{scale.low}</span>
        <span>{scale.high}</span>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: 24, color: "white" }}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
