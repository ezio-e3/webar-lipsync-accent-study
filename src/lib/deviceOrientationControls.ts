import { Euler, MathUtils, Quaternion, Vector3, type Camera } from "three";

// Rotation-only camera control from DeviceOrientationEvent - the standard
// approach (originally three.js's own examples/jsm/controls/
// DeviceOrientationControls.js) for turning a phone's alpha/beta/gamma
// sensor angles into a Three.js camera orientation, corrected for the
// device's own coordinate frame and the current screen rotation.
//
// Deliberately rotation-only, no positional tracking: per the Phase 3
// design decision, this project uses ONE camera-passthrough +
// device-orientation approach on every platform rather than real 6DoF SLAM
// via WebXR - iOS Safari has no WebXR support at all, and using true SLAM
// on Android while falling back here on iOS would make AR fidelity a
// device-dependent confound in a controlled comparison study.
const Z_AXIS = new Vector3(0, 0, 1);
const EULER = new Euler();
const SCREEN_ORIENTATION_QUATERNION = new Quaternion();
// A fixed -90 degree rotation about the X axis - aligns the device's "flat
// on a table" reference frame with the camera looking straight ahead.
const WORLD_TO_DEVICE_QUATERNION = new Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));

interface DeviceOrientationSample {
  alpha: number;
  beta: number;
  gamma: number;
}

export class DeviceOrientationControls {
  enabled = true;
  // Lets recenter() re-zero the compass heading without needing to touch
  // the camera's own quaternion directly mid-update.
  alphaOffset = 0;

  private camera: Camera;
  private sample: DeviceOrientationSample | null = null;
  private screenOrientationAngle = 0;

  constructor(camera: Camera) {
    this.camera = camera;
    // YXZ (yaw-pitch-roll) is the order device orientation math expects -
    // Three.js cameras default to XYZ.
    this.camera.rotation.reorder("YXZ");
  }

  // Camera quaternion stays at Three.js's default identity rotation until
  // the first real 'deviceorientation' event arrives (update() early-
  // returns with no sample) - which takes a moment after connect(), since
  // it's an async browser event, not something available synchronously at
  // construction time. A caller that places world content relative to
  // camera.quaternion before checking this will anchor it using a
  // meaningless default orientation instead of where the phone is actually
  // pointed - confirmed live as the root cause of "the AR avatar doesn't
  // show until I press Recenter."
  get hasSample(): boolean {
    return this.sample !== null;
  }

  connect(): void {
    this.updateScreenOrientationAngle();
    window.addEventListener("orientationchange", this.updateScreenOrientationAngle);
    window.addEventListener("deviceorientation", this.handleDeviceOrientation);
    this.enabled = true;
  }

  disconnect(): void {
    window.removeEventListener("orientationchange", this.updateScreenOrientationAngle);
    window.removeEventListener("deviceorientation", this.handleDeviceOrientation);
    this.enabled = false;
  }

  // Re-zeroes the current heading to "forward" - lets a recenter button
  // pull the avatar back in front of the participant if compass drift (or
  // just having turned around) has carried it out of view. Positional
  // placement is unaffected; only the yaw reference point shifts.
  recenter(): void {
    if (this.sample) {
      this.alphaOffset = -this.sample.alpha;
    }
  }

  update(): void {
    if (!this.enabled || !this.sample) {
      return;
    }

    const alpha = MathUtils.degToRad(this.sample.alpha + this.alphaOffset);
    const beta = MathUtils.degToRad(this.sample.beta);
    const gamma = MathUtils.degToRad(this.sample.gamma);
    const screenOrientation = MathUtils.degToRad(this.screenOrientationAngle);

    EULER.set(beta, alpha, -gamma, "YXZ");
    this.camera.quaternion.setFromEuler(EULER);
    this.camera.quaternion.multiply(WORLD_TO_DEVICE_QUATERNION);
    this.camera.quaternion.multiply(
      SCREEN_ORIENTATION_QUATERNION.setFromAxisAngle(Z_AXIS, -screenOrientation)
    );
  }

  private handleDeviceOrientation = (event: DeviceOrientationEvent): void => {
    this.sample = {
      alpha: event.alpha ?? 0,
      beta: event.beta ?? 0,
      gamma: event.gamma ?? 0,
    };
  };

  private updateScreenOrientationAngle = (): void => {
    this.screenOrientationAngle = screen.orientation?.angle ?? 0;
  };
}
