"use client";

import { useState } from "react";
import { CEFR_LEVELS, type StimulusSlot } from "@/lib/types";
import { FACE_MODEL_INFO } from "@/lib/mediaPipeGazeAdapter";
import { generateParticipantCode } from "@/lib/participantCode";
import type { TrackingMode } from "@/lib/compatibilityCheck";
import { postWithRetry } from "@/lib/resilientFetch";
import {
  AR_VR_EXPERIENCE,
  CURRENT_STATUS,
  GENDER,
  HIGHEST_QUALIFICATION,
} from "@/config/questionnaireConfig";

export interface ParticipantSetupResult {
  participantId: string;
  participantCode: string;
  sessionId: string;
  conditionOrder: StimulusSlot[];
}

export interface ParticipantSetupScreenProps {
  trackingMode: TrackingMode;
  faceZoom: number;
  onSubmitted: (result: ParticipantSetupResult) => void;
}

// Background questionnaire, redesigned in Phase 5 - every field maps to an
// analysis or reporting use (docs/PHASE5_EVALUATION.md §2):
// - English first language (Y/N): L1 vs L2 listener, a major moderator of
//   accented-speech processing. If No, which language(s): listeners who
//   share the speaker's L1 understand that accent better (Bent & Bradlow,
//   2003), which only the L1 name can reveal.
// - CEFR self-assessment: only for L2 English speakers (comprehension is a
//   DV and depends on proficiency).
// - Status, highest qualification, age, gender: sample description (APA
//   JARS); age also affects audiovisual speech integration and hearing.
// - AR/VR experience (3 levels): novelty can inflate workload ratings.
// Accent familiarity moved to the end-of-study questionnaire; subject area
// was dropped (no analysis used it). Consent is its own earlier screen.
// English level in plain words, Fluent first (researcher's request,
// 2026-10-14). Still stored as the CEFR level it corresponds to
// (english_proficiency_cefr), using the common CEFR names: C2 proficient
// ("fluent"), C1 advanced, B2 upper intermediate, B1 intermediate, A2
// elementary, A1 beginner (Council of Europe, 2020).
const ENGLISH_LEVEL_ORDER = [...CEFR_LEVELS].reverse();
const ENGLISH_LEVEL_LABELS: Record<(typeof CEFR_LEVELS)[number], string> = {
  C2: "Fluent",
  C1: "Advanced",
  B2: "Upper intermediate",
  B1: "Intermediate",
  A2: "Elementary",
  A1: "Beginner",
};

export function ParticipantSetupScreen({ trackingMode, faceZoom, onSubmitted }: ParticipantSetupScreenProps) {
  // Generated once per form, with stable idempotency keys, so a retried
  // submit (lost response, double tap, flaky connection) is a no-op rather
  // than a duplicate participant or a "code already exists" dead end.
  const [participantCode, setParticipantCode] = useState(generateParticipantCode);
  const [participantKey, setParticipantKey] = useState(() => crypto.randomUUID());
  const [sessionKey] = useState(() => crypto.randomUUID());
  const [englishL1, setEnglishL1] = useState<"Yes" | "No" | null>(null);
  const [firstLanguages, setFirstLanguages] = useState("");
  const [cefr, setCefr] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [qualification, setQualification] = useState<string | null>(null);
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<string | null>(null);
  const [arVr, setArVr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (submitting) return;
    const ageNumber = Number(age);
    if (!Number.isInteger(ageNumber) || ageNumber < 16 || ageNumber > 100) return setError("Please enter your age in years.");
    if (!englishL1) return setError("Please say whether English is your first language.");
    if (englishL1 === "No" && !cefr) return setError("Please select your English level.");
    if (!status) return setError("Please select your current status.");
    if (!qualification) return setError("Please select your highest completed qualification.");
    if (!arVr) return setError("Please answer the AR/VR experience question.");

    setError(null);
    setSubmitting(true);
    try {
      const participantBody = {
        idempotency_key: participantKey,
        pseudonymous_id: participantCode,
        english_first_language: englishL1 === "Yes",
        first_languages: englishL1 === "No" ? firstLanguages.trim() || undefined : undefined,
        english_proficiency_cefr: englishL1 === "No" ? cefr : undefined,
        current_status: status,
        highest_qualification: qualification,
        age: ageNumber,
        gender: gender ?? undefined,
        ar_vr_experience: arVr,
        // Given on the ConsentScreen, which must be completed to get here.
        consent_given: true,
      };
      type ParticipantResponse = { participant?: { id: string }; error?: string };
      let finalCode = participantCode;
      let participantRes = await postWithRetry<ParticipantResponse>("/api/participants", participantBody);
      if (participantRes.status === 409) {
        // Code collision with an existing participant (vanishingly rare):
        // new code + new key, once.
        const newCode = generateParticipantCode();
        const newKey = crypto.randomUUID();
        finalCode = newCode;
        setParticipantCode(newCode);
        setParticipantKey(newKey);
        participantRes = await postWithRetry<ParticipantResponse>("/api/participants", {
          ...participantBody,
          idempotency_key: newKey,
          pseudonymous_id: newCode,
        });
      }
      const participantJson = participantRes.json;
      if (!participantRes.ok || !participantJson?.participant) {
        setError(participantJson?.error ?? "Couldn't connect. Check your internet connection and tap Continue again.");
        return;
      }

      type SessionResponse = { session?: { id: string; condition_order: StimulusSlot[] }; error?: string };
      const sessionRes = await postWithRetry<SessionResponse>("/api/sessions", {
          idempotency_key: sessionKey,
          participant_id: participantJson.participant.id,
          // Device/browser snapshot used as covariates / random effects in
          // the GLMM (online RT lag and variance are device-dependent -
          // Anwyl-Irvine et al., 2021), plus the exact gaze model used.
          device_info: {
            userAgent: navigator.userAgent,
            platform: (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? null,
            languages: navigator.languages,
            screen: { width: window.screen.width, height: window.screen.height },
            viewport: { width: window.innerWidth, height: window.innerHeight },
            devicePixelRatio: window.devicePixelRatio,
            hardwareConcurrency: navigator.hardwareConcurrency ?? null,
            deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
            faceModel: FACE_MODEL_INFO,
            // full = gaze + aim tracking; pointing = aim only (one camera at a time)
            trackingMode,
            faceZoom,
          },
          // Only reachable after CompatibilityGate passed.
          device_checks_passed: true,
      });
      const sessionJson = sessionRes.json;
      if (!sessionRes.ok || !sessionJson?.session) {
        setError(sessionJson?.error ?? "Couldn't connect. Check your internet connection and tap Continue again.");
        return;
      }

      onSubmitted({
        participantId: participantJson.participant.id,
        participantCode: finalCode,
        sessionId: sessionJson.session.id,
        conditionOrder: sessionJson.session.condition_order,
      });
    } catch {
      setError("Network error - check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white" }}>
      <h2>About you</h2>

      <div style={{ marginBottom: 20, padding: 12, background: "#1c1c26", borderRadius: 6 }}>
        <div style={{ fontSize: 13, color: "#aaa" }}>Your participant code</div>
        <div style={{ fontSize: 22, fontWeight: "bold", letterSpacing: 2 }}>{participantCode}</div>
        <div style={{ fontSize: 12, color: "#aaa" }}>
          Generated automatically. You&apos;ll see it again at the end; keep it if you may want to withdraw your data.
        </div>
      </div>

      <Field label="Age (years)">
        <input inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))} style={{ width: 80 }} />
      </Field>

      <Field label="Gender (optional)">
        <SelectableRow options={GENDER} selected={gender} onSelect={setGender} />
      </Field>

      <Field label="Is English your first language?">
        <SelectableRow options={["Yes", "No"] as const} selected={englishL1} onSelect={(v) => setEnglishL1(v as "Yes" | "No")} />
      </Field>

      {englishL1 === "No" && (
        <>
          <Field label="Which language(s) did you grow up speaking? (optional)">
            <input value={firstLanguages} onChange={(e) => setFirstLanguages(e.target.value)} placeholder="e.g. Twi, French" />
          </Field>
          <Field label="Your English level">
            <SelectableRow
              options={ENGLISH_LEVEL_ORDER}
              labels={ENGLISH_LEVEL_LABELS}
              selected={cefr}
              onSelect={setCefr}
            />
          </Field>
        </>
      )}

      <Field label="What best describes you right now?">
        <SelectableRow options={CURRENT_STATUS} selected={status} onSelect={setStatus} />
      </Field>

      <Field label="Highest qualification you have completed">
        <SelectableRow options={HIGHEST_QUALIFICATION} selected={qualification} onSelect={setQualification} />
      </Field>

      <Field label="How often have you used AR or VR before?">
        <SelectableRow options={AR_VR_EXPERIENCE} selected={arVr} onSelect={setArVr} />
      </Field>

      {error && <p style={{ color: "#ff6b6b", fontSize: 13, marginTop: 12 }}>{error}</p>}

      <button type="button" onClick={handleSubmit} disabled={submitting} style={{ marginTop: 16, width: "100%" }}>
        {submitting ? "Please wait..." : "Continue"}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: "block", fontSize: 14, marginBottom: 6, color: "#ccc" }}>{label}</label>
      {children}
    </div>
  );
}

function SelectableRow({
  options,
  labels,
  selected,
  onSelect,
}: {
  options: readonly string[];
  // Shown text per option, when it differs from the stored value.
  labels?: Readonly<Record<string, string>>;
  selected: string | null;
  onSelect: (value: string) => void;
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
          }}
        >
          {labels?.[option] ?? option}
        </button>
      ))}
    </div>
  );
}
