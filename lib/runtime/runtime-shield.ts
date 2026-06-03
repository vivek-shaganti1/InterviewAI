"use client";

/**
 * Global Runtime Shield
 * 
 * Prevents Next.js Development Overlay from crashing the screen for 
 * harmless unhandled rejections (like Monaco editor cancellations)
 * or ResizeObserver loop errors from react-resizable-panels.
 */

export function injectRuntimeShield() {
  if (typeof window === "undefined") return;

  // 1. Shield against Monaco unhandled rejections (the infamous [object Object] crash)
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    if (!reason) return;

    // Detect Monaco cancellations or empty objects
    const isCanceled = reason.type === "cancelation" || 
                       reason.name === "CancelationError" || 
                       (reason.message && reason.message.includes("cancel"));
    const isGenericObject = typeof reason === "object" && !reason.message && !reason.stack;
    const isObjectObject = String(reason) === "[object Object]";

    if (isCanceled || isGenericObject || isObjectObject) {
      event.preventDefault(); // Stop Next.js dev overlay from seeing this
      console.warn("🛡️ [Runtime Shield] Suppressed harmless unhandled rejection:", reason);
    }
  });

  // 2. Shield against ResizeObserver loops (benign layout race conditions)
  const originalError = window.console.error;
  window.console.error = (...args) => {
    if (args[0] && typeof args[0] === 'string' && args[0].includes('ResizeObserver loop limit exceeded')) {
        console.warn("🛡️ [Runtime Shield] Suppressed ResizeObserver error");
        return;
    }
    originalError(...args);
  };
  
  window.addEventListener("error", (event) => {
      if (event.message === "ResizeObserver loop limit exceeded" || event.message.includes("ResizeObserver loop")) {
          event.preventDefault();
          event.stopImmediatePropagation();
          console.warn("🛡️ [Runtime Shield] Caught ResizeObserver event error");
      }
  });

  console.log("🛡️ [Runtime Shield] Initialized");
}
