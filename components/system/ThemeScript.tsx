"use client";

import Script from "next/script";

export function ThemeScript() {
  return (
    <Script
      id="theme-script"
      strategy="beforeInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          try {
            document.documentElement.classList.add('dark');
            document.documentElement.style.colorScheme = 'dark';
          } catch (e) {}
        `,
      }}
    />
  );
}
