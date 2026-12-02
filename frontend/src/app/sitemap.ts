import { MetadataRoute } from "next";

const BASE = "https://driplink.in";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const routes = [
    // Core — highest priority
    { url: "/", priority: 1.0, changeFrequency: "weekly" as const },
    { url: "/pricing", priority: 0.95, changeFrequency: "weekly" as const },
    { url: "/blog", priority: 0.9, changeFrequency: "daily" as const },
    { url: "/compare", priority: 0.9, changeFrequency: "monthly" as const },

    // Feature pages
    { url: "/features/autodm", priority: 0.85, changeFrequency: "monthly" as const },
    { url: "/features/ai-dm", priority: 0.85, changeFrequency: "monthly" as const },
    { url: "/features/link-in-bio", priority: 0.8, changeFrequency: "monthly" as const },
    { url: "/features/analytics", priority: 0.8, changeFrequency: "monthly" as const },

    // Compare pages
    { url: "/compare/manychat-vs-driplink", priority: 0.85, changeFrequency: "monthly" as const },
    { url: "/compare/linkdm-vs-driplink", priority: 0.8, changeFrequency: "monthly" as const },
    { url: "/compare/superprofile-vs-driplink", priority: 0.75, changeFrequency: "monthly" as const },
    { url: "/compare/instagram-dm-automation", priority: 0.85, changeFrequency: "monthly" as const },

    // Trust / company
    { url: "/about", priority: 0.6, changeFrequency: "monthly" as const },
    { url: "/case-studies", priority: 0.75, changeFrequency: "monthly" as const },
    { url: "/docs", priority: 0.7, changeFrequency: "weekly" as const },
    { url: "/privacy", priority: 0.3, changeFrequency: "yearly" as const },
    { url: "/terms", priority: 0.3, changeFrequency: "yearly" as const },
  ];

  return routes.map((r) => ({
    url: `${BASE}${r.url}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}
