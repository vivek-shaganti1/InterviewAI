import type { MetadataRoute } from "next";
import { siteUrl } from "./sitemap";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/auth/",
        "/dashboard",
        "/enterprise",
        "/interview",
        "/join",
        "/network/dashboard",
        "/onboarding",
        "/portal",
        "/reset-password",
        "/signup/invite",
        "/system",
        "/update-password",
      ],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
