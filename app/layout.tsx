import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { RuntimeShield } from "@/components/system/RuntimeShield";
import { Toaster } from "react-hot-toast";
import { PostHogProvider } from "@/lib/analytics/PostHogProvider";

export const metadata: Metadata = {
  title: "InterviewAI | The Next-Generation Technical Interview Platform",
  description: "AI-driven technical interviews with enterprise observability, cheating detection, and deep semantic analysis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`font-sans antialiased text-brand-fg bg-brand-bg relative overflow-x-hidden`} suppressHydrationWarning>
        <RuntimeShield />
        <PostHogProvider>
            <Providers>
                {children}
            </Providers>
            <Toaster position="bottom-right" toastOptions={{
              style: {
                background: '#1a1a1a',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.1)',
                fontSize: '12px',
                fontFamily: 'monospace'
              }
            }} />
        </PostHogProvider>
      </body>
    </html>
  );
}
