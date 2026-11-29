// Faithful port of Assets/Experiment/ExperimentController.cs - same 7
// states, same exact transition table, same guard conditions (calibration
// must pass before leaving Calibration, condition must be non-empty to
// start a trial, can't StartTrial() past the last trial). Kept as a plain,
// framework-agnostic class (no React) so it's independently testable and
// so the calling React code only ever asks it "can I do X" rather than
// duplicating these rules.

import type { ExperimentState } from "@/lib/types";

export type { ExperimentState };

// TrialPaused exists in Unity's enum but nothing in the current Unity
// codebase actually drives it (playback pausing is handled internally by
// gaze-compliance in AvatarVideoPlayback, not an ExperimentController state
// transition) - kept here only for exact structural parity with Unity's
// transition table, not because anything calls pauseTrial()/resumeTrial().
const ALLOWED_TRANSITIONS: Record<ExperimentState, ExperimentState[]> = {
  NotStarted: ["ParticipantRegistration"],
  ParticipantRegistration: ["Calibration"],
  Calibration: ["TrialRunning"],
  TrialRunning: ["TrialPaused", "TrialCompleted"],
  TrialPaused: ["TrialRunning"],
  TrialCompleted: ["TrialRunning", "ExperimentCompleted"],
  ExperimentCompleted: [],
};

export interface StateChangedEvent {
  previousState: ExperimentState;
  currentState: ExperimentState;
  trialIndex: number;
  participantId: string | null;
}

export class ExperimentStateMachine {
  private state: ExperimentState = "NotStarted";
  private totalTrials = 1;
  private trialIndex = -1;
  private participantId: string | null = null;
  private currentCondition: string | null = null;
  private calibrationValid = false;
  private listeners: Array<(event: StateChangedEvent) => void> = [];

  get currentState(): ExperimentState {
    return this.state;
  }

  get trialIndexValue(): number {
    return this.trialIndex;
  }

  get isLastTrial(): boolean {
    return this.trialIndex >= this.totalTrials - 1;
  }

  get isCalibrationValid(): boolean {
    return this.calibrationValid;
  }

  get currentConditionValue(): string | null {
    return this.currentCondition;
  }

  onStateChanged(listener: (event: StateChangedEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  configureTotalTrials(count: number): void {
    this.totalTrials = Math.max(1, count);
  }

  registerParticipant(participantId: string): boolean {
    if (!participantId) {
      return false;
    }
    this.participantId = participantId;
    if (!this.tryTransition("ParticipantRegistration")) {
      this.participantId = null;
      return false;
    }
    return true;
  }

  beginCalibration(): boolean {
    this.calibrationValid = false;
    return this.tryTransition("Calibration");
  }

  setCalibrationValid(valid: boolean): void {
    this.calibrationValid = valid;
  }

  startTrial(condition: string): boolean {
    if (!condition) {
      return false;
    }
    if (this.state === "Calibration" && !this.calibrationValid) {
      return false;
    }
    if (this.state === "TrialCompleted" && this.isLastTrial) {
      return false;
    }

    const previousTrialIndex = this.trialIndex;
    const previousCondition = this.currentCondition;
    this.trialIndex += 1;
    this.currentCondition = condition;

    if (!this.tryTransition("TrialRunning")) {
      this.trialIndex = previousTrialIndex;
      this.currentCondition = previousCondition;
      return false;
    }
    return true;
  }

  pauseTrial(): boolean {
    return this.tryTransition("TrialPaused");
  }

  resumeTrial(): boolean {
    return this.tryTransition("TrialRunning");
  }

  completeTrial(): boolean {
    return this.tryTransition("TrialCompleted");
  }

  completeExperiment(): boolean {
    return this.tryTransition("ExperimentCompleted");
  }

  private tryTransition(next: ExperimentState): boolean {
    const allowed = ALLOWED_TRANSITIONS[this.state];
    if (!allowed.includes(next)) {
      return false;
    }
    const previous = this.state;
    this.state = next;
    const event: StateChangedEvent = {
      previousState: previous,
      currentState: next,
      trialIndex: this.trialIndex,
      participantId: this.participantId,
    };
    this.listeners.forEach((listener) => listener(event));
    return true;
  }
}
