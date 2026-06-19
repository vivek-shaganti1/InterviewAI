import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { RuntimeShield } from "@/components/system/RuntimeShield";
import { FullscreenGateway } from "@/components/system/FullscreenGateway";
import { ThemeScript } from "@/components/system/ThemeScript";
import { Toaster } from "react-hot-toast";
import { CinematicIntroProvider } from "@/components/system/CinematicIntroProvider";

export const metadata: Metadata = {
  title: "InterviewAI",
  description: "Enterprise AI Hiring OS",
  icons: {
    icon: [
      { url: "/favicon-v2.ico" },
      { url: "/favicon-32x32-v2.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16-v2.png", sizes: "16x16", type: "image/png" },
      { url: "/icon-v2.png", sizes: "512x512", type: "image/png" }
    ],
    apple: "/apple-icon-v2.png"
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className={`font-sans antialiased text-brand-fg bg-brand-bg relative overflow-x-hidden`} suppressHydrationWarning>
        <RuntimeShield />
        <FullscreenGateway />
        <Providers>
          <CinematicIntroProvider>
            {children}
          </CinematicIntroProvider>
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
      </body>
    </html>
  );
}
