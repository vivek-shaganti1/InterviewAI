import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Report-only: violations show up in the browser console and nothing is
// blocked. Enforce it once a full interview runs with a clean console.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} https://cdn.jsdelivr.net https://*.posthog.com`,
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://cdn.jsdelivr.net https://fonts.gstatic.com",
  "media-src 'self' blob: https://*.supabase.co",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net https://storage.googleapis.com https://*.posthog.com https://*.sentry.io",
  "worker-src 'self' blob:",
  "frame-src 'self' blob: https://*.supabase.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The interview needs the camera, microphone and fullscreen on this site.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), fullscreen=(self), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },

  turbopack: {
    root: __dirname,
  },

  // face-api.js is imported by a single "use client" component
  // (components/ui/WebcamAnalyzer.tsx). It pulls in @tensorflow/tfjs-core,
  // which ships a Node build of node-fetch. Both reach for Node-only modules
  // that cannot exist in a browser bundle:
  //   - face-api.js/build/es6/env  ->  require('fs')
  //   - tfjs-core/.../node-fetch   ->  require('encoding')  (an optional
  //     dependency, only used to transcode non-UTF-8 responses)
  // Both libraries feature-detect at runtime and take their browser path, so
  // resolving these to `false` removes the dead Node branch rather than
  // disabling anything the browser actually runs.
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        encoding: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },

  // Keep the TensorFlow/face-api tree out of the server bundle entirely; it is
  // only ever executed in the browser.
  serverExternalPackages: ["face-api.js", "@tensorflow/tfjs-core", "pdfkit"],
};

export default nextConfig;
