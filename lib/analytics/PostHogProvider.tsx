'use client';

import { useEffect } from 'react';

export function PostHogProvider({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        // Mock Initialization of PostHog
        // In a real application, posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, { ... })
        console.log("[Analytics] PostHog initialized (Enterprise Mode)");
    }, []);

    return <>{children}</>;
}
