"use client";

import { useState } from "react";
import { useHydrated } from "@/lib/useHydrated";

// Consent as its own first step, before any device checks or data
// collection. Kept short on purpose (researcher's request 2026-10-12: the
// full data/rights text at a glance could overwhelm participants); the full
// information is one tap away under "Terms and conditions", and the consent
// checkbox explicitly refers to it.
//
// The study's hypotheses (lip-sync and accent manipulation) are deliberately
// not described here - they are explained in the debrief (DebriefScreen).

// Shown to participants; keep in line with the measured session length.
const STUDY_MINUTES = "35-40";
const CONTACT_EMAIL = "edinam.ahadzie@gmail.com";

export function ConsentScreen({ onConsent }: { onConsent: () => void }) {
  const [eligible, setEligible] = useState(false);
  const [consent, setConsent] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const hydrated = useHydrated();

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: 24 }}>
      <h2>About this study</h2>
      <p>
        You&apos;ll watch 8 short videos of a speaker through your phone&apos;s camera, tap the screen when a red dot
        appears, and answer a few questions after each one.
      </p>
      <ul style={{ paddingLeft: 20, margin: "8px 0 12px" }}>
        <li>Takes about {STUDY_MINUTES} minutes, with a short break</li>
        <li>You&apos;ll need headphones (wired if you have them) and a quiet place to sit</li>
        <li>About 175 MB of video downloads at the start, so use Wi-Fi if you can</li>
        <li>No name or contact details are collected, and no images or video are recorded</li>
        <li>Taking part is voluntary, and you can stop at any time</li>
      </ul>
      <p>
        <button
          type="button"
          onClick={() => setShowTerms(true)}
          style={{ background: "none", padding: 0, minHeight: 0, color: "#8fc1ff", textDecoration: "underline" }}
        >
          Terms and conditions
        </button>
      </p>

      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "16px 0" }}>
        <input type="checkbox" disabled={!hydrated} checked={eligible} onChange={(e) => setEligible(e.target.checked)} />
        <span>
          I have normal or corrected-to-normal vision and hearing (glasses, contact lenses or a hearing aid are fine).
        </span>
      </label>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "16px 0" }}>
        <input type="checkbox" disabled={!hydrated} checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>I have read the terms and conditions and agree to take part.</span>
      </label>

      <button type="button" disabled={!eligible || !consent} onClick={onConsent} style={{ width: "100%" }}>
        I agree - continue
      </button>

      {showTerms && <TermsDialog onClose={() => setShowTerms(false)} />}
    </div>
  );
}

// Full participant information (formerly shown inline on the consent
// screen). Generic wording approved by the researcher 2026-10-08; replace
// with ethics-board wording if one is mandated.
function TermsDialog({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Terms and conditions"
      style={{
        position: "fixed",
        inset: 0,
        background: "#0a0a0a",
        zIndex: 3000,
        overflowY: "auto",
        padding: "calc(24px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom))",
      }}
    >
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        <h2>Terms and conditions</h2>

        <h3 style={{ marginTop: 16 }}>What you&apos;ll do</h3>
        <p>
          You&apos;ll watch 8 short videos (about 2-3 minutes each) of a virtual speaker shown through your phone&apos;s
          camera, tap the screen when a small red dot appears, and answer a few questions after each video. It takes
          about {STUDY_MINUTES} minutes in total, with a short break halfway. The videos (about 175 MB) download to your
          phone at the start.
        </p>

        <h3 style={{ marginTop: 16 }}>Your data</h3>
        <ul style={{ paddingLeft: 20, margin: "8px 0" }}>
          <li>We don&apos;t ask for your name or contact details. Your answers are stored under a random code.</li>
          <li>
            Only the back camera is used, to show the speaker in your surroundings. Nothing it sees is recorded or
            stored. The direction your phone is pointing is recorded.
          </li>
          <li>
            Like all websites, the server hosting this study automatically logs your IP address. We don&apos;t use it,
            and the hosting provider deletes it automatically.
          </li>
          <li>
            When the study&apos;s findings are complete, anything that could link the data to you (including your
            participant code) is deleted. Only the anonymised research data is kept, and it may be used in
            publications and future research.
          </li>
        </ul>

        <h3 style={{ marginTop: 16 }}>Your rights</h3>
        <p>
          Taking part is voluntary. You can stop at any time without giving a reason. You can ask for your data to be
          withdrawn, using your participant code, until the findings are complete.
        </p>

        <h3 style={{ marginTop: 16 }}>Who can take part</h3>
        <p>
          People with normal or corrected-to-normal vision and hearing, and no condition that affects their ability to
          complete this task.
        </p>

        <h3 style={{ marginTop: 16 }}>Contact</h3>
        <p>
          Questions about the study? Contact the researcher at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "#8fc1ff" }}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>

        <button type="button" onClick={onClose} style={{ width: "100%", marginTop: 16 }}>
          Close
        </button>
      </div>
    </div>
  );
}
