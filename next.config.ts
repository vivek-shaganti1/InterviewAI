import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercel deployment optimization
  reactStrictMode: true,
  
  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },

  // Production build optimization
  experimental: {
    // Optimize package imports for faster builds
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "@radix-ui/react-dialog",
      "@radix-ui/react-popover",
    ],
  },

  // Suppress the lockfile warning
  turbopack: {
    root: ".",
  },
};

export default nextConfig;
