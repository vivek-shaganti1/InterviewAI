'use client';

import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => {
        console.error('Enterprise error:', error);
    }, [error]);

    return (
        <div className="flex items-center justify-center min-h-[50vh]">
            <div className="text-center space-y-4">
                <div className="text-6xl">⚠️</div>
                <h2 className="text-xl font-black text-white">Something went wrong</h2>
                <p className="text-sm text-white/40 max-w-md">{error.message || 'An unexpected error occurred'}</p>
                <button onClick={reset} className="px-6 py-2.5 bg-accent-green text-black font-bold rounded-xl hover:bg-accent-emerald transition-all">
                    Try Again
                </button>
            </div>
        </div>
    );
}
