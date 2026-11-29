// Headphone screening test - Woods, Siegel, Traer & McDermott (2017),
// "Headphone screening to facilitate web-based auditory experiments",
// Attention, Perception, & Psychophysics 79(7), 2064-2072.
//
// Each trial plays three 200 Hz tones; the listener picks the QUIETEST.
// One tone is genuinely 6 dB quieter (the correct answer). Another is at
// full level but phase-inverted between the left and right channels
// ("antiphase"). Over headphones, antiphase is inaudible as a difference, so
// the -6 dB tone is clearly quietest. Over loudspeakers the two channels
// partially cancel in the air, making the antiphase tone sound quietest, so
// speaker listeners pick it and fail. Six trials, pass = at least 5 correct.
// In the original validation 100% of headphone users passed versus 18% of
// loudspeaker users.
//
// This screens for headphones vs. speakers, NOT wired vs. Bluetooth - both
// pass. Bluetooth audio latency is handled by asking for wired headphones and
// logging the self-reported headphone type (pre-Phase-5 review §2.5).

export const HEADPHONE_SCREEN = {
  trials: 6,
  passThreshold: 5,
  toneHz: 200,
  toneDurationS: 1.0,
  rampS: 0.1,
  interToneGapS: 0.5,
  quietAttenuationDb: -6,
  maxAttempts: 2, // engineering choice: one retry for a mis-tap; not from Woods et al.
} as const;

export type ToneKind = "standard" | "quiet" | "antiphase";

export interface HeadphoneTrial {
  order: ToneKind[]; // the three tones in presentation order
  correctIndex: number; // position of the "quiet" tone
}

export function makeHeadphoneTrials(): HeadphoneTrial[] {
  return Array.from({ length: HEADPHONE_SCREEN.trials }, () => {
    const order: ToneKind[] = ["standard", "quiet", "antiphase"];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return { order, correctIndex: order.indexOf("quiet") };
  });
}

// Schedules one tone into the context: left/right gains are set separately
// so the antiphase tone can invert one channel.
function scheduleTone(ctx: AudioContext, kind: ToneKind, startAt: number, baseGain: number) {
  const { toneHz, toneDurationS, rampS, quietAttenuationDb } = HEADPHONE_SCREEN;
  const level = kind === "quiet" ? baseGain * Math.pow(10, quietAttenuationDb / 20) : baseGain;

  const osc = ctx.createOscillator();
  osc.frequency.value = toneHz;

  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0, startAt);
  envelope.gain.linearRampToValueAtTime(level, startAt + rampS);
  envelope.gain.setValueAtTime(level, startAt + toneDurationS - rampS);
  envelope.gain.linearRampToValueAtTime(0, startAt + toneDurationS);

  const left = ctx.createGain();
  const right = ctx.createGain();
  left.gain.value = 1;
  right.gain.value = kind === "antiphase" ? -1 : 1;

  const merger = ctx.createChannelMerger(2);
  osc.connect(envelope);
  envelope.connect(left);
  envelope.connect(right);
  left.connect(merger, 0, 0);
  right.connect(merger, 0, 1);
  merger.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(startAt + toneDurationS);
}

const BASE_GAIN = 0.5;

/** Plays one trial's three tones; resolves when the last one has finished. */
export function playHeadphoneTrial(ctx: AudioContext, trial: HeadphoneTrial): Promise<void> {
  const { toneDurationS, interToneGapS } = HEADPHONE_SCREEN;
  const t0 = ctx.currentTime + 0.1;
  trial.order.forEach((kind, i) => scheduleTone(ctx, kind, t0 + i * (toneDurationS + interToneGapS), BASE_GAIN));
  const totalS = 0.1 + 3 * toneDurationS + 2 * interToneGapS;
  return new Promise((resolve) => window.setTimeout(resolve, totalS * 1000));
}

/** Level-setting tone (Woods et al. also had listeners set a comfortable level first). */
export function playLevelSettingTone(ctx: AudioContext): Promise<void> {
  const t0 = ctx.currentTime + 0.1;
  for (let i = 0; i < 3; i++) {
    scheduleTone(ctx, "standard", t0 + i * 1.5, BASE_GAIN);
  }
  return new Promise((resolve) => window.setTimeout(resolve, (0.1 + 3 * 1.5) * 1000));
}
