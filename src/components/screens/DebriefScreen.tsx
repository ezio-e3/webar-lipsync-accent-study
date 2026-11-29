"use client";

import { useEffect, useState } from "react";
import { syncQueue } from "@/lib/backgroundSync";
import { exportQueue, getQueueStats, type QueueStats } from "@/lib/offlineQueue";
import { useResearcherMode } from "@/lib/debugVisibilityContext";

// Final screen. The study's manipulations (lip-sync quality and speaker
// accent) aren't described before the task, to avoid participants watching
// for them, so they're explained here - standard debriefing practice when
// the hypothesis is withheld. Replaces Unity's one-line "experiment is
// complete" screen.
//
// Also the last data-safety point: everything is logged locally first
// (offline queue), so this screen keeps syncing and tells the participant
// to keep the page open until the server has confirmed every item. Closing
// early is still safe-ish (the data stays on the phone and uploads next
// time the study page is opened) but that may never happen.
//
// Generic debrief wording (researcher-approved 2026-10-08).
export function DebriefScreen({ participantCode }: { participantCode: string | null }) {
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [online, setOnline] = useState(true);
  const isResearcherMode = useResearcherMode();

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      await syncQueue().catch(() => {});
      const next = await getQueueStats().catch(() => null);
      if (!cancelled) {
        setStats(next);
        setOnline(navigator.onLine);
      }
    };
    tick();
    const id = window.setInterval(tick, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const unsent = stats ? stats.pending + stats.syncing : null;
  const allSaved = unsent === 0;

  // Keep the browser's "leave page?" prompt while anything is still unsent.
  useEffect(() => {
    if (allSaved) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [allSaved]);

  async function downloadBackup() {
    const items = await exportQueue();
    const blob = new Blob([JSON.stringify({ participantCode, exportedAt: new Date().toISOString(), items }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `webar-backup-${participantCode ?? "unknown"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: 24, color: "white" }}>
      <h2>Thank you - you&apos;re finished</h2>

      <div
        role="status"
        aria-live="polite"
        style={{
          margin: "12px 0 20px",
          padding: 12,
          borderRadius: 6,
          background: allSaved ? "#1f3a24" : "#3a331f",
        }}
      >
        {allSaved ? (
          <strong>All your responses are saved. You can close this page.</strong>
        ) : (
          <>
            <strong>Saving your responses{unsent !== null ? ` (${unsent} left)` : ""}...</strong>
            <div style={{ fontSize: 14, marginTop: 4 }}>
              {online
                ? "Please keep this page open until this says everything is saved."
                : "You're offline. Please reconnect to the internet and keep this page open."}
            </div>
          </>
        )}
      </div>

      {participantCode && (
        <p>
          Your participant code is <strong style={{ letterSpacing: 1 }}>{participantCode}</strong>. Keep it if you might
          want to withdraw your data later.
        </p>
      )}

      <p>
        <strong>What we were studying.</strong> We are investigating how the quality of lip-sync on a virtual speaker in
        augmented reality, and the speaker&apos;s accent, affect how hard people have to work to understand them
        (cognitive load) and how much they understand.
      </p>
      <p>
        Some videos had lip movements that were deliberately less well matched to the speech, and the speakers had
        either a Ghanaian or a French accent. We didn&apos;t mention this at the start because knowing it could have
        changed how you watched.
      </p>
      <p>
        The red dot you responded to measures how much attention you had to spare while listening: when listening is
        harder, people usually respond a little more slowly.
      </p>
      <p>
        Please don&apos;t discuss the details of the study with anyone who might take part. If you have questions, or
        want to withdraw your data, contact the researcher at{" "}
        <a href="mailto:edinam.ahadzie@gmail.com" style={{ color: "#8fc1ff" }}>
          edinam.ahadzie@gmail.com
        </a>{" "}
        and quote your participant code.
        You can withdraw until the findings are complete. After that, anything linking the data to you, including
        your code, is deleted, and only the anonymised research data is kept.
      </p>

      {/* Required by the CC BY 4.0 licence of the lecture content. */}
      <p style={{ fontSize: 12, color: "#999", marginTop: 20 }}>
        The lecture content is adapted from <em>Psychology 2e</em> (Section 2.2) by OpenStax, Rice University, licensed
        under CC BY 4.0 (creativecommons.org/licenses/by/4.0). Access the original for free at openstax.org.
      </p>

      {isResearcherMode && stats && (
        <div style={{ marginTop: 24, padding: 12, border: "1px dashed #888", fontSize: 13 }}>
          <div>
            Researcher - local queue: {stats.pending} pending, {stats.syncing} syncing, {stats.failed} failed (rejected
            by server)
          </div>
          <button type="button" onClick={downloadBackup} style={{ marginTop: 8 }}>
            Download local data backup (JSON)
          </button>
        </div>
      )}
    </div>
  );
}
