"use client";

import { useEffect, useRef } from "react";
import {
  Mesh,
  MeshBasicMaterial,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
  VideoTexture,
} from "three";
import { createChromaKeyMaterial } from "@/lib/chromaKeyMaterial";

declare global {
  interface Window {
    __debugInfo?: Record<string, unknown>;
  }
}

// Isolated headless-testable harness - no camera, no device orientation, no
// AR compositing. Renders just the video plane against a plain CSS
// background so a real WebGL + DOM compositing pipeline can be inspected
// directly (via Playwright) without needing a phone. Query params:
// ?bg=white|black|magenta, ?keyed=0 for a plain (non-keyed) material for
// A/B comparison, ?t=<seconds> to pick which video frame to freeze on.
export default function DebugChromaPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bg = params.get("bg") ?? "white";
    const keyed = params.get("keyed") !== "0";
    const seekTime = Number(params.get("t") ?? "5");
    // ?v=v06 picks a study clip; ?face=1 frames the face portrait-phone
    // style; ?dpr= sets the render pixel ratio (image-quality checks,
    // 2026-10-14).
    const clip = params.get("v") ?? "v06";
    const faceView = params.get("face") === "1";
    const dpr = Number(params.get("dpr") ?? "1");
    document.body.style.background = bg;
    document.body.style.margin = "0";

    const video = document.createElement("video");
    video.src = `/videos/${clip}.mp4`;
    video.muted = true;
    video.playsInline = true;
    document.body.appendChild(video);
    // NOT display:none - some browsers (confirmed here in headless
    // Chromium) never decode real frames into a GPU-samplable state for a
    // video element that's never actually composited on screen. Zero-size
    // and non-interactive instead, which keeps it out of the visible layout
    // without disabling frame presentation.
    video.style.position = "absolute";
    video.style.width = "1px";
    video.style.height = "1px";
    video.style.opacity = "0";
    video.style.pointerEvents = "none";

    let renderer: WebGLRenderer | null = null;
    let rafId = 0;
    let frameCount = 0;
    let seeked = false;

    const startRenderLoop = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
      const [w, h] = faceView ? [390, 664] : [960, 540];
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
      renderer.setClearColor(0x000000, 0);

      const scene = new Scene();
      const camera = new PerspectiveCamera(60, w / h, 0.1, 100);
      if (faceView) camera.position.set(0, 0.2, 0.42);
      else camera.position.z = 2;

      const texture = new VideoTexture(video);
      texture.colorSpace = NoColorSpace;
      const material = keyed ? createChromaKeyMaterial(texture) : new MeshBasicMaterial({ map: texture });
      const geometry = new PlaneGeometry(1.6, 0.9);
      const plane = new Mesh(geometry, material);
      scene.add(plane);

      const loop = () => {
        // Paused video: newer three.js only re-uploads a VideoTexture on a
        // presented frame callback, which a seeked-and-paused video may
        // never fire. Force it so the frozen frame actually reaches the GPU.
        texture.needsUpdate = true;
        renderer?.render(scene, camera);
        frameCount++;
        window.__debugInfo = {
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          readyState: video.readyState,
          currentTime: video.currentTime,
          paused: video.paused,
          seeked,
          frameCount,
        };
        // Render for 20 frames after seeking (not just 1-2) before
        // declaring ready - generous margin against any texture-upload
        // race, since this harness's whole point is to be a trustworthy
        // ground truth, not a fast one.
        if (frameCount >= 20) {
          document.body.setAttribute("data-ready", "true");
          return;
        }
        rafId = requestAnimationFrame(loop);
      };
      loop();
    };

    video.addEventListener("loadeddata", () => {
      video.currentTime = seekTime;
    });
    video.addEventListener("seeked", () => {
      seeked = true;
      startRenderLoop();
    });
    video.addEventListener("error", () => {
      window.__debugInfo = { error: video.error?.code, errorMessage: video.error?.message };
      document.body.setAttribute("data-ready", "true");
    });
    video.load();

    return () => {
      cancelAnimationFrame(rafId);
      renderer?.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} width={960} height={540} style={{ display: "block" }} />;
}
