"use client";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  CINEMATIC INTRO PROVIDER — InterviewAI Visual System Orchestrator
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  Manages three layers:
 *    1. R3F Atmosphere — Persistent 3D environment (particles, fog, logo)
 *    2. Cinematic Overlay — Full-screen intro sequence (canvas 2D)
 *    3. Page Content — Fades in after intro completes
 *
 *  The atmosphere is ALWAYS running. The intro is a one-time overlay.
 *  After the intro, the homepage exists INSIDE the atmosphere.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";

const CinematicOverlay = dynamic(
  () => import("./CinematicOverlay").then((mod) => ({ default: mod.CinematicOverlay })),
  { ssr: false }
);

const AIAtmosphere = dynamic(
  () => import("./AIAtmosphere"),
  { ssr: false }
);

interface CinematicContextType {
  isIntroRunning: boolean;
  isTransitioning: boolean;
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
}

const CinematicContext = createContext<CinematicContextType>({
  isIntroRunning: false,
  isTransitioning: false,
  isLoading: false,
  setLoading: () => {},
});

export function CinematicIntroProvider({ children }: { children: React.ReactNode }) {
  const [isIntroRunning, setIsIntroRunning] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  const pathname = usePathname();
  const prevPathname = useRef(pathname);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!mounted) return;
    if (prevPathname.current !== pathname) {
      prevPathname.current = pathname;
      if (isIntroRunning) return;
      setIsTransitioning(true);
      const timer = setTimeout(() => setIsTransitioning(false), 850);
      return () => clearTimeout(timer);
    }
  }, [pathname, isIntroRunning, mounted]);

  const handleIntroComplete = useCallback(() => {
    setIsIntroRunning(false);
  }, []);

  const contextValue = React.useMemo(
    () => ({ isIntroRunning, isTransitioning, isLoading, setLoading: setIsLoading }),
    [isIntroRunning, isTransitioning, isLoading]
  );

  return (
    <CinematicContext.Provider value={contextValue}>
      {/* ═══ LAYER 1: PERSISTENT R3F ATMOSPHERE ═══ */}
      {mounted && (
        <div
          className="fixed inset-0 z-0 pointer-events-none"
          style={{
            opacity: isIntroRunning ? 0 : 1,
            transition: "opacity 2.5s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <AIAtmosphere />
        </div>
      )}

      {/* ═══ LAYER 2: PAGE CONTENT ═══ */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          opacity: isIntroRunning ? 0 : 1,
          transition: "opacity 1.5s cubic-bezier(0.16, 1, 0.3, 1)",
          pointerEvents: isIntroRunning ? "none" : "auto",
        }}
      >
        {children}
      </div>

      {/* ═══ LAYER 3: CINEMATIC OVERLAY (one-time intro) ═══ */}
      <AnimatePresence>
        {mounted && isIntroRunning && (
          <CinematicOverlay onComplete={handleIntroComplete} />
        )}
      </AnimatePresence>
    </CinematicContext.Provider>
  );
}

export function useCinematicLoader() {
  const context = useContext(CinematicContext);
  return { setLoading: context.setLoading, isLoading: context.isLoading };
}
