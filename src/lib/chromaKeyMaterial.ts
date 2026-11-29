import { DoubleSide, ShaderMaterial, VideoTexture } from "three";

// GLSL port of Assets/Streaming/ChromaKeyUnlit.shader (Unity blueprint) -
// same algorithm, faithfully ported rather than re-derived, including its
// exact quirk: _KeyColor is declared as a parameter but never actually used
// in the math below (the algorithm hardcodes green-channel dominance, not a
// distance-to-arbitrary-key-color check). Preserved as-is for exact
// replication rather than "fixed" into a more generic version - see the
// Unity source's own comment for why green dominance (vs. fixed-color
// distance) was chosen: it tracks real footage better across brightness/
// lighting variation and produces a tighter matte with less edge fringing.
const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D map;
  uniform float threshold;
  uniform float smoothing;
  uniform float spillSuppression;
  uniform float minLuminance;
  uniform float minLuminanceSmoothing;
  varying vec2 vUv;

  void main() {
    vec4 color = texture2D(map, vUv);

    // Green dominance (how far G exceeds max(R,B)) rather than distance to a
    // fixed pure-green triplet - tracks real green-screen footage better
    // since fabric/lighting varies in brightness.
    float greenDominance = color.g - max(color.r, color.b);
    float alpha = 1.0 - smoothstep(threshold, threshold + smoothing, greenDominance);

    // Luminance guard - NOT part of Unity's original ChromaKeyUnlit.shader,
    // added specifically for the web port. A real lit green screen is always
    // bright; a near-black pixel should never be keyed as background
    // regardless of its green-channel reading. This matters because a
    // browser's hardware video decoder can produce very slightly different
    // RGB values than Unity's own video decode pipeline for the same source
    // file - normally invisible to the eye, but this shader's hard
    // threshold turns a tiny numeric difference into a binary transparent/
    // opaque decision, and shadowed skin sits closest to that boundary.
    // Confirmed live: a plain (non-keyed) render of the same video showed no
    // defect, isolating the fault to exactly this threshold's sensitivity,
    // not the video/decode pipeline itself. Smoothstep (not a hard cutoff)
    // avoids introducing a new visible seam at the luminance boundary.
    float luminance = max(color.r, max(color.g, color.b));
    float luminanceGuard = smoothstep(minLuminance, minLuminance + minLuminanceSmoothing, luminance);
    alpha = mix(1.0, alpha, luminanceGuard);

    // Despill: pull green toward the red/blue average, scaled by how much
    // this pixel was affected by the key, so edge fringing is desaturated
    // rather than left visibly green.
    float spillAmount = clamp(greenDominance / max(threshold, 0.0001), 0.0, 1.0) * spillSuppression;
    float neutral = (color.r + color.b) * 0.5;
    color.g = mix(color.g, neutral, spillAmount);

    color.a *= alpha;

    // Premultiply - required because this material's WebGLRenderer uses the
    // (three.js default) premultipliedAlpha:true drawing buffer. Without
    // this, every partial-alpha pixel (the smoothstep transition band right
    // at the green-screen edge - hairline, ear) gets misinterpreted by the
    // browser's canvas compositor and renders dark REGARDLESS of what's
    // actually behind it in the real-world camera feed - confirmed live:
    // the defect appeared as a dark void against both a light wall and a
    // dark floor, which only makes sense if the affected pixels weren't
    // correctly compositing with the background at all. At alpha=1 (solid
    // skin) or alpha=0 (fully keyed background) this is a no-op, which is
    // exactly why toggling chroma-key OFF entirely (alpha always 1) never
    // showed the defect.
    color.rgb *= color.a;

    gl_FragColor = color;
  }
`;

// threshold/smoothing/spillSuppression are Unity's exact defaults
// (Assets/Streaming/ArAvatarDisplay.cs [Header("Chroma Key")] block) - kept
// identical so the composited look matches the paused Unity prototype.
// minLuminance/minLuminanceSmoothing have no Unity equivalent (see the
// luminance guard comment above) - 0.12 was chosen as comfortably above the
// darkest legitimate shadow tones observed on the placeholder clip's face
// while staying far below any real green-screen brightness.
export const CHROMA_KEY_DEFAULTS = {
  threshold: 0.1,
  smoothing: 0.05,
  spillSuppression: 1.0,
  minLuminance: 0.12,
  minLuminanceSmoothing: 0.06,
};

export function createChromaKeyMaterial(videoTexture: VideoTexture): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      map: { value: videoTexture },
      threshold: { value: CHROMA_KEY_DEFAULTS.threshold },
      smoothing: { value: CHROMA_KEY_DEFAULTS.smoothing },
      spillSuppression: { value: CHROMA_KEY_DEFAULTS.spillSuppression },
      minLuminance: { value: CHROMA_KEY_DEFAULTS.minLuminance },
      minLuminanceSmoothing: { value: CHROMA_KEY_DEFAULTS.minLuminanceSmoothing },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    // Explicit, not relying on three.js's default: many mobile GPUs default
    // fragment shaders to mediump float precision unless told otherwise.
    // `color.g - max(color.r, color.b)` loses meaningful accuracy at
    // mediump specifically where it matters most for this algorithm - dark/
    // shadowed pixels where R, G, and B are all small and close together -
    // which can flip a should-be-negative (opaque) result slightly positive
    // (falsely keyed as background). highp avoids that regardless of what a
    // given device's default would otherwise be.
    precision: "highp",
  });
}
