import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { activeCategories, liveTools } from "@/lib/tools/registry";

export default function sitemap(): MetadataRoute.Sitemap {
  // No lastModified: every entry would carry the build time, which tells
  // crawlers nothing and can get the field ignored entirely.
  return [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    ...activeCategories().map((category) => ({
      url: `${site.url}/${category.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...liveTools().map((tool) => ({
      url: `${site.url}${tool.route}`,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
    { url: `${site.url}/about`, priority: 0.3 },
    { url: `${site.url}/privacy`, priority: 0.3 },
    { url: `${site.url}/terms`, priority: 0.3 },
    { url: `${site.url}/contact`, priority: 0.3 },
    { url: `${site.url}/security`, priority: 0.3 },
    { url: `${site.url}/accessibility`, priority: 0.3 },
  ];
}
