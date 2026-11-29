"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preloadVideo } from "@/lib/videoPreload";

type FileStatus = "pending" | "loading" | "ready" | "error";

interface FileState {
  url: string;
  status: FileStatus;
  percent: number;
  errorMessage?: string;
}

export interface AssetPreloaderProps {
  videoFiles: string[];
  // Fires once every file is fully in Cache Storage. Playback reads them
  // back one at a time (useCachedVideoUrl) instead of this component
  // holding every video in memory.
  onAllReady: () => void;
  // false = download silently in the background (it starts right after the
  // device check, while the participant fills in the questionnaires);
  // true = show progress (only if they reach the download step before it
  // has finished).
  visible?: boolean;
}

// Downloads sequentially, one video at a time: steady progress, and peak
// memory/bandwidth stays at a single file instead of all of them at once.
export function AssetPreloader({ videoFiles, onAllReady, visible = true }: AssetPreloaderProps) {
  const uniqueUrls = Array.from(new Set(videoFiles));
  const [files, setFiles] = useState<Record<string, FileState>>(() =>
    Object.fromEntries(uniqueUrls.map((url) => [url, { url, status: "pending", percent: 0 }]))
  );
  const [retryTick, setRetryTick] = useState(0);
  const hasFiredReady = useRef(false);

  const retryFile = useCallback((url: string) => {
    setFiles((prev) => ({ ...prev, [url]: { url, status: "pending", percent: 0 } }));
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Ask the browser not to evict the cached videos under storage pressure
    // mid-session (best effort; the browser may decline).
    navigator.storage?.persist?.().catch(() => {});
    (async () => {
      for (const url of uniqueUrls) {
        if (cancelled) return;
        setFiles((prev) => ({ ...prev, [url]: { ...prev[url], url, status: "loading" } }));
        try {
          await preloadVideo(url, ({ percent }) => {
            if (!cancelled) setFiles((prev) => ({ ...prev, [url]: { url, status: "loading", percent } }));
          });
          if (!cancelled) setFiles((prev) => ({ ...prev, [url]: { url, status: "ready", percent: 100 } }));
        } catch (err: unknown) {
          if (cancelled) return;
          const errorMessage = err instanceof Error ? err.message : "Unknown download error";
          setFiles((prev) => ({ ...prev, [url]: { url, status: "error", percent: 0, errorMessage } }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryTick]);

  useEffect(() => {
    const allReady = uniqueUrls.every((url) => files[url]?.status === "ready");
    if (allReady && !hasFiredReady.current) {
      hasFiredReady.current = true;
      onAllReady();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  const overallPercent =
    uniqueUrls.length === 0
      ? 100
      : uniqueUrls.reduce((sum, url) => sum + (files[url]?.percent ?? 0), 0) / uniqueUrls.length;

  const hasError = uniqueUrls.some((url) => files[url]?.status === "error");
  const allReady = uniqueUrls.every((url) => files[url]?.status === "ready");

  if (allReady || !visible) {
    return null;
  }

  return (
    <div role="status" aria-live="polite" style={{ maxWidth: 480, margin: "0 auto", padding: 24 }}>
      <h2>Downloading the videos&hellip;</h2>
      <p>
        Please keep this page open and stay connected. The videos are downloaded in full before you start, so they
        play smoothly without buffering.
      </p>

      <div style={{ margin: "16px 0" }}>
        <strong>{Math.round(overallPercent)}% overall</strong>
      </div>

      <ul style={{ listStyle: "none", padding: 0 }}>
        {uniqueUrls.map((url, i) => {
          const file = files[url];
          return (
            <li key={url} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                {/* Never the filename - filenames encode the condition
                    (e.g. "familiar_degraded") and would reveal the
                    manipulation to the participant. */}
                <span>Video {i + 1}</span>
                <span>
                  {file.status === "error" ? "Failed" : `${Math.round(file.percent)}%`}
                </span>
              </div>
              <div style={{ background: "#333", height: 6, borderRadius: 3, overflow: "hidden" }}>
                <div
                  style={{
                    width: `${file.status === "error" ? 0 : file.percent}%`,
                    background: file.status === "ready" ? "#4caf50" : "#4a90d9",
                    height: "100%",
                    transition: "width 150ms ease",
                  }}
                />
              </div>
              {file.status === "error" && (
                <div style={{ color: "#ff6b6b", fontSize: 13, marginTop: 4 }}>
                  Download failed -{" "}
                  <button type="button" onClick={() => retryFile(url)}>
                    Retry
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {hasError && (
        <p style={{ fontSize: 13, color: "#aaa" }}>
          One or more videos failed to download - check your connection and retry the failed
          item(s) above.
        </p>
      )}
    </div>
  );
}
