// Faithful port of Assets/Attention/GazeCalibrationController.cs's
// calibration/classification algorithm - NOT wired to any live signal yet.
// This is deliberately signal-source-agnostic: Unity's version consumed
// Vector2 samples from whichever IGazeSource adapter was active
// (ARKitGazeAdapter, MLKitFaceGazeAdapter, etc.) without caring which one -
// this port preserves that property, taking plain {x, y} samples from
// whatever the caller provides. It is intentionally NOT hooked up to
// anything here: getting a reliable front-camera eye/face-tracking signal
// running in-browser alongside the rear-camera AR view is a separate,
// higher-risk piece of work (dual simultaneous camera streams + real-time
// ML inference - see the Phase 4 conversation for why that's being spiked
// separately rather than built blind). This module exists so that once a
// real signal is available (or if the existing device-orientation signal
// from WebARView is used as an interim proxy instead), the exact same
// calibration math Unity already validated doesn't need to be re-derived.
//
// All default constants below are Unity's exact values (see
// GazeCalibrationController.cs's [SerializeField] defaults) - kept
// unchanged for "exact replication," not re-tuned for the web.

export interface Point2D {
  x: number;
  y: number;
}

export type GazeRegion = "Away" | "Lips" | "Eyes" | "OtherFace";

export interface GazeCalibrationConfig {
  /** Seconds to wait after an instruction before sampling starts. */
  settleSeconds: number;
  /** Seconds to collect+average samples for each reference point. */
  referenceCollectSeconds: number;
  /** Minimum raw-space distance between the two reference points for a valid calibration. */
  minimumReferenceSeparation: number;
  /** Allowed drift toward EYES, as a fraction of the LIPS-EYES separation. */
  towardEyesRadiusFraction: number;
  /** Allowed drift toward CHIN, as a fraction of the LIPS-EYES separation. */
  towardChinRadiusFraction: number;
  /** Hard ceiling on the chin radius, in raw normalized units. */
  towardChinRadiusAbsoluteCap: number;
  /** Allowed drift anywhere on-face, as a fraction of the LIPS-EYES separation. */
  onFaceRadiusFraction: number;
  /** Hard ceiling on the on-face radius, in raw normalized units. */
  onFaceRadiusAbsoluteCap: number;
  /** Seconds a raw in/out-of-region reading must hold steady before the debounced gate changes. */
  minComplianceStateDurationSeconds: number;
}

export const GAZE_CALIBRATION_DEFAULTS: GazeCalibrationConfig = {
  settleSeconds: 7.5,
  referenceCollectSeconds: 3,
  minimumReferenceSeparation: 0.05,
  towardEyesRadiusFraction: 0.5,
  towardChinRadiusFraction: 2,
  towardChinRadiusAbsoluteCap: 0.5,
  onFaceRadiusFraction: 4,
  onFaceRadiusAbsoluteCap: 0.45,
  minComplianceStateDurationSeconds: 0.5,
};

export interface CalibrationResult {
  succeeded: boolean;
  centerBaseline: Point2D;
  escapedBaseline: Point2D;
  referenceSeparation: number;
}

export interface DwellSummary {
  lipsSeconds: number;
  eyesSeconds: number;
  otherFaceSeconds: number;
  awaySeconds: number;
}

export interface UpdateResult {
  isGazeCompliant: boolean;
  isLookingAtFace: boolean;
  currentRegion: GazeRegion;
}

function average(points: Point2D[]): Point2D {
  if (points.length === 0) return { x: 0, y: 0 };
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export class GazeCalibrationEngine {
  private config: GazeCalibrationConfig;

  private centerBaseline: Point2D = { x: 0, y: 0 };
  private escapedBaseline: Point2D = { x: 0, y: 0 };
  private towardEyesRadius = 0;
  private towardChinRadius = 0;
  private onFaceRadius = 0;
  // +1 or -1: which Y direction is "toward EYES" from LIPS, derived from
  // calibration data rather than assumed - mirrors Unity's own reasoning
  // (different signal sources aren't guaranteed to agree on sign).
  private towardEyesSign = 1;

  private hasCalibrated = false;

  private isGazeCompliant = true;
  private isLookingAtFace = true;
  private currentRegion: GazeRegion = "Lips";

  private pendingCompliant = true;
  private pendingCompliantSinceSeconds = 0;
  private pendingOnFace = true;
  private pendingOnFaceSinceSeconds = 0;

  private dwell: DwellSummary = { lipsSeconds: 0, eyesSeconds: 0, otherFaceSeconds: 0, awaySeconds: 0 };

  constructor(config: Partial<GazeCalibrationConfig> = {}) {
    this.config = { ...GAZE_CALIBRATION_DEFAULTS, ...config };
  }

  get isCalibrated(): boolean {
    return this.hasCalibrated;
  }

  /** Runs the two-point calibration from already-collected sample sets (one per reference point). */
  calibrate(centerSamples: Point2D[], escapedSamples: Point2D[]): CalibrationResult {
    this.centerBaseline = average(centerSamples);
    this.escapedBaseline = average(escapedSamples);

    const referenceSeparation = distance(this.centerBaseline, this.escapedBaseline);
    const succeeded =
      centerSamples.length > 0 &&
      escapedSamples.length > 0 &&
      referenceSeparation >= this.config.minimumReferenceSeparation;

    this.towardEyesRadius = referenceSeparation * this.config.towardEyesRadiusFraction;
    this.towardChinRadius = Math.min(
      referenceSeparation * this.config.towardChinRadiusFraction,
      this.config.towardChinRadiusAbsoluteCap
    );
    this.onFaceRadius = Math.min(
      referenceSeparation * this.config.onFaceRadiusFraction,
      this.config.onFaceRadiusAbsoluteCap
    );
    this.towardEyesSign =
      this.escapedBaseline.y === this.centerBaseline.y
        ? 1
        : Math.sign(this.escapedBaseline.y - this.centerBaseline.y);

    this.hasCalibrated = succeeded;
    this.isGazeCompliant = true;
    this.pendingCompliant = true;
    this.isLookingAtFace = true;
    this.pendingOnFace = true;
    this.resetDwell();

    return { succeeded, centerBaseline: this.centerBaseline, escapedBaseline: this.escapedBaseline, referenceSeparation };
  }

  /**
   * Call once per sample with the current raw gaze/orientation point, whether the
   * underlying tracking is currently valid, elapsed time (seconds) since the last call, and a
   * monotonically increasing clock reading (seconds) for the debounce timers.
   */
  update(rawPoint: Point2D, hasValidTracking: boolean, deltaTimeSeconds: number, nowSeconds: number): UpdateResult {
    if (!this.hasCalibrated) {
      return { isGazeCompliant: this.isGazeCompliant, isLookingAtFace: this.isLookingAtFace, currentRegion: this.currentRegion };
    }

    const signedOffset = (rawPoint.y - this.centerBaseline.y) * this.towardEyesSign;
    const distanceToCenter = Math.abs(signedOffset);
    const allowedRadius = signedOffset > 0 ? this.towardEyesRadius : this.towardChinRadius;
    const rawCompliant = hasValidTracking && distanceToCenter < allowedRadius;

    if (rawCompliant !== this.pendingCompliant) {
      this.pendingCompliant = rawCompliant;
      this.pendingCompliantSinceSeconds = nowSeconds;
    }
    if (
      this.pendingCompliant !== this.isGazeCompliant &&
      nowSeconds - this.pendingCompliantSinceSeconds >= this.config.minComplianceStateDurationSeconds
    ) {
      this.isGazeCompliant = this.pendingCompliant;
    }

    const distanceFromFaceCenter = distance(rawPoint, this.centerBaseline);
    const rawOnFace = hasValidTracking && distanceFromFaceCenter < this.onFaceRadius;

    if (rawOnFace !== this.pendingOnFace) {
      this.pendingOnFace = rawOnFace;
      this.pendingOnFaceSinceSeconds = nowSeconds;
    }
    if (
      this.pendingOnFace !== this.isLookingAtFace &&
      nowSeconds - this.pendingOnFaceSinceSeconds >= this.config.minComplianceStateDurationSeconds
    ) {
      this.isLookingAtFace = this.pendingOnFace;
    }

    // Region classification and dwell accumulation use the RAW instantaneous
    // readings, not the debounced gates - matches Unity's own reasoning:
    // debounce exists to keep playback/UI stable, but "how long was gaze
    // actually in each region" wants the true raw signal.
    const distanceToEyes = Math.abs((rawPoint.y - this.escapedBaseline.y) * this.towardEyesSign);
    const nearEyes = hasValidTracking && distanceToEyes < this.towardEyesRadius;

    this.currentRegion = !rawOnFace ? "Away" : rawCompliant ? "Lips" : nearEyes ? "Eyes" : "OtherFace";

    switch (this.currentRegion) {
      case "Lips":
        this.dwell.lipsSeconds += deltaTimeSeconds;
        break;
      case "Eyes":
        this.dwell.eyesSeconds += deltaTimeSeconds;
        break;
      case "OtherFace":
        this.dwell.otherFaceSeconds += deltaTimeSeconds;
        break;
      case "Away":
        this.dwell.awaySeconds += deltaTimeSeconds;
        break;
    }

    return { isGazeCompliant: this.isGazeCompliant, isLookingAtFace: this.isLookingAtFace, currentRegion: this.currentRegion };
  }

  getDwellSummary(): DwellSummary {
    return { ...this.dwell };
  }

  resetDwell(): void {
    this.dwell = { lipsSeconds: 0, eyesSeconds: 0, otherFaceSeconds: 0, awaySeconds: 0 };
  }
}
