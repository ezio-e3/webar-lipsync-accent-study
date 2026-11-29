"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Faithful port of DebugOverlayMarker/DebugOverlayToggle (Unity blueprint):
// a single hidden-by-default flag that every researcher/diagnostic overlay
// checks before rendering, toggled by one persistent button (Unity's "R"
// button) - never shown to participants unless a researcher explicitly
// enables it, since seeing live tracking/compliance feedback could bias the
// natural viewing behavior this experiment measures (Unity's own reasoning,
// carried over unchanged).
const DebugVisibilityContext = createContext<{
  visible: boolean;
  toggle: () => void;
  researcherMode: boolean;
} | null>(null);

export function DebugVisibilityProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  // Researcher tooling (the "R" toggle, diagnostics, always-available
  // Complete button) only exists when the page is opened with
  // ?researcher=1 - participants must not see or be able to trigger it
  // (pre-Phase-5 review §2.9). Read in an effect, not during render, since
  // window is unavailable during the server prerender pass.
  const [researcherMode, setResearcherMode] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResearcherMode(new URLSearchParams(window.location.search).get("researcher") === "1");
  }, []);

  useEffect(() => {
    // Matches Unity's Key.Backquote toggle for keyboard-equipped
    // desktop/dev testing - the always-visible corner button (below) is the
    // real mechanism for touchscreen-only devices, same as Unity's own
    // comment about the Pixel 9 Pro having no keyboard at all.
    const handler = (event: KeyboardEvent) => {
      if (event.key === "`") {
        setVisible((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <DebugVisibilityContext.Provider value={{ visible: visible && researcherMode, toggle: () => setVisible((prev) => !prev), researcherMode }}>
      {children}
    </DebugVisibilityContext.Provider>
  );
}

export function useDebugVisibility(): boolean {
  const ctx = useContext(DebugVisibilityContext);
  return ctx?.visible ?? false;
}

export function useResearcherMode(): boolean {
  const ctx = useContext(DebugVisibilityContext);
  return ctx?.researcherMode ?? false;
}

export function ResearcherToggleButton() {
  const ctx = useContext(DebugVisibilityContext);
  if (!ctx || !ctx.researcherMode) return null;

  return (
    <button
      type="button"
      onClick={ctx.toggle}
      aria-label="Toggle researcher diagnostics"
      style={{
        position: "fixed",
        // Safe-area aware (env(safe-area-inset-*)) - Unity's own
        // DebugOverlayToggle explicitly computes this from Screen.safeArea
        // specifically because a raw screen-corner position clips under a
        // notch/gesture-nav bar/rounded corner on real devices. Requires
        // viewport-fit=cover in the page's viewport meta tag, or
        // env(safe-area-inset-*) resolves to 0 and this just sits at the
        // raw corner - see src/app/layout.tsx.
        right: "calc(16px + env(safe-area-inset-right))",
        bottom: "calc(16px + env(safe-area-inset-bottom))",
        width: 48,
        height: 48,
        borderRadius: "50%",
        background: "rgba(38,38,46,0.55)",
        color: "rgba(255,255,255,0.8)",
        border: "none",
        fontSize: 20,
        // Above every other overlay in the experiment - same reasoning as
        // Unity's sortingOrder=2000 (highest in the project): the button
        // that reveals/hides diagnostics must never itself be obscured by
        // them.
        zIndex: 2000,
      }}
    >
      R
    </button>
  );
}
