"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export function FullscreenGateway() {
  const pathname = usePathname();
  const router = useRouter();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasSkipped, setHasSkipped] = useState(false);
  const [hasAccepted, setHasAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Policy Helper
  const getPolicy = (path: string) => {
    if (path.startsWith("/join") || path.startsWith("/interview")) {
      return "MANDATORY";
    }
    if (
      path.startsWith("/enterprise") ||
      path.startsWith("/dashboard") ||
      path.startsWith("/analytics") ||
      path.startsWith("/reports")
    ) {
      return "STRONGLY_RECOMMENDED";
    }
    return "RECOMMENDED";
  };

  const policy = getPolicy(pathname || "");

  // Check initial fullscreen state
  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkFullscreen = () => {
      const active = !!document.fullscreenElement;
      setIsFullscreen(active);
      if (active) {
        setHasAccepted(true);
        localStorage.fullscreenAccepted = "true";
      }
    };

    checkFullscreen();

    // Listen to changes
    document.addEventListener("fullscreenchange", checkFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", checkFullscreen);
    };
  }, []);

  const handleEnterFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
        setHasAccepted(true);
        localStorage.fullscreenAccepted = "true";
        setErrorMsg(null);
      } else {
        throw new Error("Fullscreen API not supported by browser");
      }
    } catch (err) {
      console.error("Fullscreen request failed:", err);
      setErrorMsg("Fullscreen access is required to continue.");
    }
  };

  const handleSkip = () => {
    setHasSkipped(true);
  };

  const handleExitPlatform = () => {
    router.push("/");
  };

  // If already in fullscreen, don't block anything
  if (isFullscreen) return null;

  // For Recommended / Strongly Recommended: if they skipped, don't show the initial gate
  if ((policy === "RECOMMENDED" || policy === "STRONGLY_RECOMMENDED") && hasSkipped) {
    return null;
  }

  // If they once accepted but are no longer in fullscreen, show the EXITED overlay (mandatory for everyone who accepted)
  const isExitBlocked = hasAccepted && !isFullscreen;

  // Determine if we should show the gateway at all
  // For MANDATORY, we always show it if not in fullscreen
  // For others, we show it unless they skipped
  const shouldShowGateway = policy === "MANDATORY" || !hasSkipped;

  if (isExitBlocked) {
    return (
      <div className="fixed inset-0 z-[99999] flex flex-col items-center justify-center bg-black/95 text-white font-sans p-6 text-center select-none">
        <div className="max-w-md w-full bg-zinc-900 border border-red-500/30 rounded-2xl p-8 shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold mb-2">You have exited fullscreen mode</h2>
          <p className="text-sm text-zinc-400 mb-6">
            {policy === "MANDATORY"
              ? "Access to the interview workspace requires active fullscreen enforcement."
              : "To maintain the workspace shell, return to fullscreen."}
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={handleEnterFullscreen}
              className="w-full bg-[#00FF87] hover:bg-[#00e074] text-black font-semibold py-3 px-6 rounded-xl transition-all"
            >
              Return to Fullscreen
            </button>
            <button
              onClick={handleExitPlatform}
              className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold py-3 px-6 rounded-xl transition-all"
            >
              Exit Platform
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (shouldShowGateway) {
    return (
      <div className="fixed inset-0 z-[99999] flex flex-col items-center justify-center bg-black/90 text-white font-sans p-6 text-center select-none">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-2xl">
          <div className="w-16 h-16 bg-[#00FF87]/10 border border-[#00FF87]/20 text-[#00FF87] rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5" />
            </svg>
          </div>
          <h2 className="text-xl font-bold mb-2">Desktop Application Mode</h2>
          <p className="text-sm text-zinc-400 mb-6">
            InterviewAI works best in fullscreen mode.
          </p>

          {errorMsg && (
            <div className="text-xs text-red-400 bg-red-950/30 border border-red-500/20 rounded-lg p-3 mb-6">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-3">
            <button
              onClick={handleEnterFullscreen}
              className="w-full bg-[#00FF87] hover:bg-[#00e074] text-black font-semibold py-3 px-6 rounded-xl transition-all"
            >
              Enter Fullscreen
            </button>
            {policy !== "MANDATORY" && (
              <button
                onClick={handleSkip}
                className="w-full bg-transparent hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 py-2 rounded-xl transition-all text-sm font-semibold"
              >
                Skip for now
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
