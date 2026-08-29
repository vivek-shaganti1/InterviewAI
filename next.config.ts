import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
  serverExternalPackages: ["face-api.js", "@tensorflow/tfjs-core"],
};

export default nextConfig;
