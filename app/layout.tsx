import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { RuntimeShield } from "@/components/system/RuntimeShield";
import { ThemeScript } from "@/components/system/ThemeScript";
import { Toaster } from "react-hot-toast";
import { CinematicIntroProvider } from "@/components/system/CinematicIntroProvider";

export const metadata: Metadata = {
  title: "InterviewAI",
  description: "Enterprise AI Hiring OS",
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-icon.png",
  },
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
