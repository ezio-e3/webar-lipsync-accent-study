"use client";

import { useEffect, useRef, useState } from "react";
import {
  HEADPHONE_SCREEN,
  makeHeadphoneTrials,
  playHeadphoneTrial,
  playLevelSettingTone,
  type HeadphoneTrial,
} from "@/lib/headphoneScreen";
import { highResUnixMs } from "@/lib/highResClock";
import { DRT_CONFIG } from "@/components/DualTaskProbe";
import type { HeadphoneType } from "@/lib/types";
import type { TrackingMode } from "@/lib/compatibilityCheck";

// Pre-session rules, audio setup and task instructions (pre-Phase-5 review
// §2.5, §4). A web page can't silence notifications or read the system
// volume, so the controls are: instruct + attest (each item ticked and
// logged), screen what can be screened (headphones, Woods et al. 2017),
// and detect the rest during the session (useSessionIntegrity) plus a
// post-trial interruption question (TrialSelfReportScreen).

interface ChecklistItem {
  key: string;
  label: string;
  help?: string;
}

// Timing review 2026-10-08: 7 ticks grouped into 4 (same content, less
// reading and tapping). "Hold the phone upright at arm's length" moved to
// the "How the study works" instructions, where it's actually used.
const CHECKLIST: ChecklistItem[] = [
  {
    key: "do_not_disturb",
    label: "Do Not Disturb / Focus is turned ON",
    help: "iPhone: swipe down from the top-right → Focus → Do Not Disturb. Android: swipe down from the top → Do Not Disturb. This stops calls and notifications interrupting the videos.",
  },
  {
    key: "no_switching",
    label: "Other apps are closed, and I'll stay on this page until the end",
    help: "Leaving this page or locking the screen pauses the video and is recorded.",
  },
  { key: "environment", label: "I'm seated in a quiet place, with my face evenly lit from the front" }, // pointing mode: see checklistFor()
  { key: "battery", label: "Battery is at least 50%, or the phone is charging" },
];

// Pointing mode has no face tracking, so the lighting requirement goes.
function checklistFor(mode: TrackingMode): ChecklistItem[] {
  return mode === "pointing"
    ? CHECKLIST.map((item) =>
        item.key === "environment" ? { ...item, label: "I'm seated in a quiet place" } : item
      )
    : CHECKLIST;
}

const HEADPHONE_OPTIONS: { value: HeadphoneType; label: string }[] = [
  { value: "Wired", label: "Wired headphones (preferred)" },
  { value: "Bluetooth", label: "Bluetooth / wireless headphones" },
  { value: "None", label: "No headphones (phone speaker)" },
];

type Step = "rules" | "headphones" | "volume" | "screen" | "screenFailed" | "instructions";

interface ScreeningAttempt {
  attempt: number;
  score: number;
  passed: boolean;
  responses: { order: string[]; correctIndex: number; selectedIndex: number; correct: boolean; replays: number }[];
}

export interface PreSessionChecklistScreenProps {
  trackingMode: TrackingMode;
  sessionId: string;
  logEvent: (eventType: string, detail?: Record<string, unknown>) => void;
  // Must run inside the final button's tap handler (user gesture).
  requestFullscreenAndLock: () => Promise<void>;
  onComplete: () => void;
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
}

export function PreSessionChecklistScreen({
  trackingMode,
  sessionId,
  logEvent,
  requestFullscreenAndLock,
  onComplete,
}: PreSessionChecklistScreenProps) {
  const [step, setStep] = useState<Step>("rules");
  const [ticked, setTicked] = useState<Record<string, number>>({});
  const [battery, setBattery] = useState<BatteryManagerLike | null>(null);
  const [headphoneType, setHeadphoneType] = useState<HeadphoneType | null>(null);
  const [volumeConfirmedAt, setVolumeConfirmedAt] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trials, setTrials] = useState<HeadphoneTrial[]>(() => makeHeadphoneTrials());
  const [trialIndex, setTrialIndex] = useState(0);
  const [hasPlayedCurrent, setHasPlayedCurrent] = useState(false);
  // Replays of the current trial (logged per trial). Allowed because a
  // replay can't help a loudspeaker listener pass: the antiphase tone's
  // cancellation in the air happens on every play, so it keeps sounding
  // quietest - a replay only helps someone who genuinely missed the sound.
  const [replaysCurrent, setReplaysCurrent] = useState(0);
  const [responses, setResponses] = useState<ScreeningAttempt["responses"]>([]);
  const [attempts, setAttempts] = useState<ScreeningAttempt[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Battery Status API exists on Android Chrome only - used to show the
  // actual level next to the self-attested item, and logged.
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    nav.getBattery?.().then(setBattery).catch(() => {});
  }, []);

  function audioCtx(): AudioContext {
    // Created lazily on the first tap - audio contexts need a user gesture.
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
    audioCtxRef.current.resume().catch(() => {});
    return audioCtxRef.current;
  }

  // Plays one headphone-screen trial (auto-played; can be replayed).
  async function playTrial(trial: HeadphoneTrial) {
    setIsPlaying(true);
    await playHeadphoneTrial(audioCtx(), trial);
    setIsPlaying(false);
    setHasPlayedCurrent(true);
  }

  function persist(extra: { blocked?: string } = {}) {
    const checklist = {
      items: ticked,
      battery: battery ? { level: battery.level, charging: battery.charging, source: "battery_api" } : { source: "self_report" },
      blocked: extra.blocked ?? null,
      completed_at_unix_ms: Math.round(highResUnixMs()),
    };
    const audio = {
      headphone_type: headphoneType,
      volume_confirmed_at_unix_ms: volumeConfirmedAt,
      screening: {
        test: "Woods et al. 2017 antiphase",
        pass_threshold: `${HEADPHONE_SCREEN.passThreshold}/${HEADPHONE_SCREEN.trials}`,
        attempts,
        passed: attempts.some((a) => a.passed),
      },
    };
    // Logged twice on purpose: the session-event goes through the durable
    // offline queue; the PATCH puts it on the session row for analysis.
    logEvent("pre_session_checklist", { checklist, audio });
    fetch(`/api/sessions/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pre_session_checklist: checklist, audio_setup: audio }),
    }).catch(() => {});
  }

  const checklist = checklistFor(trackingMode);
  const allTicked = checklist.every((item) => ticked[item.key]);

  if (step === "rules") {
    return (
      <Panel title="Before you start">
        <p>Please set up the following. Tick each item once it&apos;s done.</p>
        {checklist.map((item) => (
          <label key={item.key} style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "12px 0" }}>
            <input
              type="checkbox"
              checked={Boolean(ticked[item.key])}
              onChange={(e) =>
                setTicked((prev) => {
                  const next = { ...prev };
                  if (e.target.checked) next[item.key] = Math.round(highResUnixMs());
                  else delete next[item.key];
                  return next;
                })
              }
            />
            <div>
            <strong>{item.label}</strong>
            {item.key === "battery" && battery && (
              <span style={{ color: battery.level < 0.5 && !battery.charging ? "#ff6b6b" : "#8cffa0" }}>
                {" "}
                (now {Math.round(battery.level * 100)}%{battery.charging ? ", charging" : ""})
              </span>
            )}
            {item.help && <div style={{ fontSize: 13, color: "#aaa" }}>{item.help}</div>}
            </div>
          </label>
        ))}
        <button type="button" disabled={!allTicked} onClick={() => setStep("headphones")}>
          Continue
        </button>
      </Panel>
    );
  }

  if (step === "headphones") {
    return (
      <Panel title="Headphones">
        <p>
          {/* Must not mention lip-sync or audio-video timing: that would reveal
              the manipulation before the task (it's explained in the debrief). */}
          Good, consistent sound matters for this study, so please use <strong>wired headphones</strong> if you have
          them. Wireless (Bluetooth) headphones can slightly delay the sound. They&apos;re allowed if you don&apos;t
          have wired ones, and your choice is recorded.
        </p>
        {HEADPHONE_OPTIONS.map((option) => (
          <label key={option.value} style={{ display: "block", margin: "10px 0" }}>
            <input
              type="radio"
              name="headphones"
              checked={headphoneType === option.value}
              onChange={() => setHeadphoneType(option.value)}
            />{" "}
            {option.label}
          </label>
        ))}
        {headphoneType === "None" && (
          <p style={{ color: "#ff6b6b" }}>
            Headphones are required: the phone speaker can&apos;t give everyone the same listening conditions. Please
            connect headphones, then choose wired or wireless above.
          </p>
        )}
        <button
          type="button"
          disabled={!headphoneType || headphoneType === "None"}
          onClick={() => {
            logEvent("headphone_type_selected", { headphone_type: headphoneType });
            setStep("volume");
          }}
        >
          Continue
        </button>
      </Panel>
    );
  }

  if (step === "volume") {
    return (
      <Panel title="Set your volume">
        <p>
          Put your headphones on and tap <strong>Play tone</strong>. Adjust your phone&apos;s volume until the tone is
          clearly audible and comfortable. Play it again as often as you like.
        </p>
        <p>
          <strong>After this step, please don&apos;t change the volume until the study ends.</strong>
        </p>
        <button
          type="button"
          disabled={isPlaying}
          onClick={async () => {
            setIsPlaying(true);
            await playLevelSettingTone(audioCtx());
            setIsPlaying(false);
          }}
        >
          {isPlaying ? "Playing..." : "Play tone"}
        </button>{" "}
        <button
          type="button"
          disabled={isPlaying}
          onClick={() => {
            setVolumeConfirmedAt(Math.round(highResUnixMs()));
            setStep("screen");
          }}
        >
          The volume is comfortable - continue
        </button>
      </Panel>
    );
  }

  if (step === "screen") {
    const trial = trials[trialIndex];
    const attemptNumber = attempts.length + 1;
    const answer = (selectedIndex: number) => {
      const nextResponses = [
        ...responses,
        {
          order: trial.order,
          correctIndex: trial.correctIndex,
          selectedIndex,
          correct: selectedIndex === trial.correctIndex,
          replays: replaysCurrent,
        },
      ];
      setHasPlayedCurrent(false);
      setReplaysCurrent(0);
      if (trialIndex + 1 < trials.length) {
        setResponses(nextResponses);
        setTrialIndex(trialIndex + 1);
        // Timing review 2026-10-08: the next trial plays automatically
        // instead of needing another "Play" tap (6 trials kept - that is the
        // validated Woods et al. version; only the dead time is removed).
        const nextTrial = trials[trialIndex + 1];
        window.setTimeout(() => playTrial(nextTrial), 600);
        return;
      }
      const score = nextResponses.filter((r) => r.correct).length;
      const passed = score >= HEADPHONE_SCREEN.passThreshold;
      const nextAttempts = [...attempts, { attempt: attemptNumber, score, passed, responses: nextResponses }];
      setAttempts(nextAttempts);
      logEvent("headphone_screen_attempt", { attempt: attemptNumber, score, passed });
      setResponses([]);
      setTrialIndex(0);
      setTrials(makeHeadphoneTrials());
      if (passed) {
        setStep("instructions");
      } else if (nextAttempts.length >= HEADPHONE_SCREEN.maxAttempts) {
        setStep("screenFailed");
      }
    };

    return (
      <Panel title={`Headphone check (${trialIndex + 1} of ${trials.length})`}>
        {attempts.length > 0 && trialIndex === 0 && !hasPlayedCurrent && (
          <p style={{ color: "#ffcc66" }}>
            That didn&apos;t pass. Make sure your headphones are on properly (left and right), then try once more.
          </p>
        )}
        <p>
          You&apos;ll hear three tones. Pick the one that was <strong>quietest</strong>. It&apos;s meant to be
          subtle, so listen carefully. After each answer the next set plays by itself. Missed it? Tap{" "}
          <strong>Play again</strong>.
        </p>
        <button
          type="button"
          disabled={isPlaying}
          onClick={() => {
            if (hasPlayedCurrent) setReplaysCurrent((n) => n + 1);
            playTrial(trial);
          }}
        >
          {isPlaying ? "Playing..." : hasPlayedCurrent ? "Play again" : "Play the three tones"}
        </button>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          {[0, 1, 2].map((i) => (
            <button key={i} type="button" disabled={!hasPlayedCurrent || isPlaying} onClick={() => answer(i)} style={{ flex: 1 }}>
              Tone {i + 1}
            </button>
          ))}
        </div>
      </Panel>
    );
  }

  if (step === "screenFailed") {
    return (
      <Panel title="Headphone check not passed">
        <p>
          This study needs headphones to give every participant the same listening conditions, and the check
          didn&apos;t detect them. Thank you for your time. Please contact the researcher if you think this is a
          mistake.
        </p>
        <PersistOnMount onMount={() => persist({ blocked: "headphone_screen_failed" })} />
      </Panel>
    );
  }

  // instructions
  return (
    <Panel title="How the study works">
      <ol style={{ paddingLeft: 20, lineHeight: 1.5 }}>
        {/* Describes what WILL happen: nothing is on screen yet (iPhone
            tester, 2026-10-12, was confused by "the speaker" before one
            appeared). */}
        {/* Elbows on a table (researcher's request, 2026-10-14): supported
            arms tire far less than raised, unsupported ones (consumed
            endurance, Hincapie-Ramos et al., 2014), and it gives a fairly
            consistent viewing distance of about a forearm's length. */}
        <li>
          If you can, <strong>sit at a table and rest your elbows on it</strong> while you hold the phone up. It&apos;s
          much less tiring for your arms.
        </li>
        <li>
          Next, your phone&apos;s back camera turns on. <strong>Hold the phone upright in front of you</strong>, about a
          forearm&apos;s length from your face, and a virtual speaker will appear on your screen, as if standing in front
          of you.
        </li>
        {trackingMode === "full" && (
          <li>First there&apos;s a short check (about 30 seconds) where you look at the speaker&apos;s mouth, then their eyes.</li>
        )}
        <li>
          <strong>Keep the phone pointed at the speaker and look at their face.</strong>{" "}
          {/* Same rule for every phone: gaze is recorded but never pauses
              the video (GAZE_PAUSES_PLAYBACK, TECHNICAL_DECISIONS §27). */}
          If you point the phone away, the video pauses until you point it back.{" "}
          An arrow shows you which way to turn.
        </li>
        <li>
          From time to time a small <span style={{ color: "#e00000", fontWeight: "bold" }}>red dot</span> appears near
          the top-left corner. <strong>As soon as you see it, tap anywhere on the screen</strong>, as quickly as you
          can. Keep watching the speaker while you do this.
        </li>
        <li>You&apos;ll do a short practice first. After each real video you&apos;ll answer a few quick questions.</li>
      </ol>
      <p style={{ fontSize: 13, color: "#aaa" }}>
        The dot appears every {DRT_CONFIG.minIntervalMs / 1000}-{DRT_CONFIG.maxIntervalMs / 1000} seconds. Tapping when
        there&apos;s no dot is recorded too, so only tap when you see it.
      </p>
      <button
        type="button"
        onClick={async () => {
          persist();
          await requestFullscreenAndLock();
          onComplete();
        }}
      >
        I understand - start
      </button>
    </Panel>
  );
}

function PersistOnMount({ onMount }: { onMount: () => void }) {
  const doneRef = useRef(false);
  useEffect(() => {
    if (!doneRef.current) {
      doneRef.current = true;
      onMount();
    }
  }, [onMount]);
  return null;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: 24 }}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
