import type { MetadataRoute } from "next";

/** Origin without a trailing slash; falls back to the live domain. */
export function siteUrl(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "").origin;
  } catch {
    return "https://interviewai.qzz.io";
  }
}

const PUBLIC_PATHS = [
  "",
  "/features",
  "/pricing",
  "/demo",
  "/contact",
  "/waitlist",
  "/privacy",
  "/terms",
  "/login",
  "/signup",
  "/network/leaderboard",
  "/docs",
  "/docs/platform-overview",
  "/docs/architecture",
  "/docs/ai-agents",
  "/docs/interview-flow",
  "/docs/telemetry-engine",
  "/docs/replay-engine",
  "/docs/scoring-system",
  "/docs/recruiter-os",
  "/docs/candidate-experience",
  "/docs/enterprise-security",
  "/docs/api",
  "/docs/database-architecture",
  "/docs/deployment",
  "/docs/faq",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  return PUBLIC_PATHS.map((path) => ({ url: `${origin}${path}` }));
}
