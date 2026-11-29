"use client";

import { useEffect, useRef, useState } from "react";
import { BoxGeometry, Mesh, MeshNormalMaterial, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { MediaPipeGazeAdapter, type GazeSample } from "@/lib/mediaPipeGazeAdapter";

interface Diagnostics {
  dualCameraStatus: string;
  renderFps: number;
  gaze: GazeSample | null;
  mediaPipeStatus: string;
  error: string | null;
}

// Feasibility spike, NOT a production page: can a phone browser (1) hold
// front AND rear camera streams open simultaneously, (2) run real-time
// MediaPipe Face Landmarker inference on the front feed, and (3) run a
// live Three.js render loop (standing in for the actual AR view's cost) -
// all at the same time, without one starving the others? This answers that
// empirically instead of guessing. See the Phase 4 conversation for why
// this was split out from the main build as a separate, higher-risk piece
// rather than built blind into the real experiment flow.
export default function GazeSpikePage() {
  const frontVideoRef = useRef<HTMLVideoElement>(null);
  const rearVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [diagnostics, setDiagnostics] = useState<Diagnostics>({
    dualCameraStatus: "Requesting camera access...",
    renderFps: 0,
    gaze: null,
    mediaPipeStatus: "Not started",
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    let frontStream: MediaStream | null = null;
    let rearStream: MediaStream | null = null;
    let renderer: WebGLRenderer | null = null;
    let animationFrameId = 0;
    const gazeAdapter = new MediaPipeGazeAdapter();

    async function setup() {
      // Step 1: can both streams even be acquired at once? Sequential
      // requests (not Promise.all) so a failure on the second stream is
      // distinguishable from a failure on the first.
      try {
        frontStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "user" } },
          audio: false,
        });
      } catch (err) {
        setDiagnostics((prev) => ({
          ...prev,
          dualCameraStatus: "FAILED at front camera",
          error: err instanceof Error ? err.message : String(err),
        }));
        return;
      }

      try {
        rearStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch (err) {
        setDiagnostics((prev) => ({
          ...prev,
          dualCameraStatus: "Front camera OK, FAILED at rear camera (dual-stream not supported?)",
          error: err instanceof Error ? err.message : String(err),
        }));
        return;
      }

      if (cancelled || !frontVideoRef.current || !rearVideoRef.current || !canvasRef.current) {
        frontStream?.getTracks().forEach((t) => t.stop());
        rearStream?.getTracks().forEach((t) => t.stop());
        return;
      }

      setDiagnostics((prev) => ({ ...prev, dualCameraStatus: "Both streams acquired successfully" }));

      const frontVideo = frontVideoRef.current;
      frontVideo.srcObject = frontStream;
      await frontVideo.play().catch(() => {});

      const rearVideo = rearVideoRef.current;
      rearVideo.srcObject = rearStream;
      await rearVideo.play().catch(() => {});

      // Step 2: representative AR render workload - a continuously
      // rotating cube, standing in for WebARView's actual per-frame cost
      // (device-orientation update + chroma-key shader render). Not the
      // real AR view itself, to keep this spike self-contained.
      const canvas = canvasRef.current;
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      const scene = new Scene();
      const camera = new PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
      camera.position.z = 3;
      const cube = new Mesh(new BoxGeometry(1, 1, 1), new MeshNormalMaterial());
      scene.add(cube);

      // Step 3: load MediaPipe Face Landmarker - this fetches WASM + a
      // multi-MB model file over the network on first run.
      setDiagnostics((prev) => ({ ...prev, mediaPipeStatus: "Loading MediaPipe Face Landmarker..." }));
      try {
        await gazeAdapter.initialize();
        setDiagnostics((prev) => ({ ...prev, mediaPipeStatus: "Loaded - running detection" }));
      } catch (err) {
        setDiagnostics((prev) => ({
          ...prev,
          mediaPipeStatus: "FAILED to load",
          error: err instanceof Error ? err.message : String(err),
        }));
        return;
      }

      let frameCount = 0;
      let lastFpsSampleTime = performance.now();

      function animate() {
        cube.rotation.x += 0.01;
        cube.rotation.y += 0.013;
        renderer?.render(scene, camera);

        const nowMs = performance.now();
        const gaze = gazeAdapter.detect(frontVideo, nowMs);

        frameCount++;
        if (nowMs - lastFpsSampleTime >= 1000) {
          const fps = (frameCount * 1000) / (nowMs - lastFpsSampleTime);
          frameCount = 0;
          lastFpsSampleTime = nowMs;
          setDiagnostics((prev) => ({ ...prev, renderFps: Math.round(fps), gaze }));
        }

        animationFrameId = requestAnimationFrame(animate);
      }
      animate();
    }

    setup();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrameId);
      frontStream?.getTracks().forEach((t) => t.stop());
      rearStream?.getTracks().forEach((t) => t.stop());
      renderer?.dispose();
      gazeAdapter.dispose();
    };
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000", color: "#0f0", fontFamily: "monospace" }}>
      <video
        ref={rearVideoRef}
        playsInline
        muted
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
      />
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <video
        ref={frontVideoRef}
        playsInline
        muted
        style={{ position: "absolute", top: 8, right: 8, width: 120, height: 90, border: "2px solid #0f0" }}
      />
      <pre
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          background: "rgba(0,0,0,0.8)",
          padding: 12,
          fontSize: 12,
          margin: 0,
          whiteSpace: "pre-wrap",
        }}
      >
{`Dual camera: ${diagnostics.dualCameraStatus}
MediaPipe: ${diagnostics.mediaPipeStatus}
Render FPS: ${diagnostics.renderFps}
Face found: ${diagnostics.gaze?.faceFound ?? "-"}
Gaze (x,y): ${diagnostics.gaze ? `${diagnostics.gaze.x.toFixed(2)}, ${diagnostics.gaze.y.toFixed(2)}` : "-"}
Detection time: ${diagnostics.gaze?.lastDetectionDurationMs.toFixed(1) ?? "-"} ms
Raw blendshapes: ${diagnostics.gaze ? JSON.stringify(diagnostics.gaze.raw) : "-"}
${diagnostics.error ? `ERROR: ${diagnostics.error}` : ""}`}
      </pre>
    </div>
  );
}
