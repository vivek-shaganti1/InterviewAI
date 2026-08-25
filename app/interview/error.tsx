"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

export default function InterviewError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("[INTERVIEW_SEGMENT_ERROR]", error);
    }, [error]);

    return (
        <div className="min-h-screen bg-brand-bg flex items-center justify-center p-6 text-brand-fg flex-col space-y-4">
            <div className="p-4 bg-red-500/20 rounded-full">
                <AlertTriangle size={48} className="text-red-400" />
            </div>
            <h1 className="text-2xl font-bold">Something went wrong</h1>
            <p className="text-sm font-medium opacity-50 text-center max-w-md">
                The interview workspace hit an unexpected error. Your progress is saved on the
                server — press Try Again to reconnect, or reload the page.
            </p>
            <div className="flex gap-3">
                <button
                    onClick={reset}
                    className="mt-4 px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold transition">
                    Try Again
                </button>
                <button
                    onClick={() => window.location.reload()}
                    className="mt-4 px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold transition">
                    Reload Page
                </button>
            </div>
        </div>
    );
}
