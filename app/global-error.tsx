"use client";

import * as Sentry from "@sentry/nextjs";
import Error from "next/error";
import { useEffect } from "react";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html>
      <body>
        <div style={{ padding: "50px", textAlign: "center", fontFamily: "sans-serif" }}>
          <h2>Something went wrong in the InterviewOS Runtime.</h2>
          <p>Our engineers have been notified. Please refresh the page to safely resume your session.</p>
          <button 
            onClick={() => window.location.reload()}
            style={{ marginTop: "20px", padding: "10px 20px", background: "#4ade80", color: "black", border: "none", borderRadius: "5px", cursor: "pointer" }}
          >
            Refresh Interview Environment
          </button>
        </div>
      </body>
    </html>
  );
}
