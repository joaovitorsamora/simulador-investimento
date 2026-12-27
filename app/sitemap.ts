import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const classes = ["acoes", "fiis", "etfs", "renda-fixa", "tesouro", "indices"];
  return [{ url: base, changeFrequency: "daily", priority: 1 }, ...classes.map((c) => ({ url: base + "/classe/" + c, changeFrequency: "weekly" as const, priority: 0.7 }))];
}
