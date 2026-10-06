import type { MetadataRoute } from "next";

import { getIndexableSitemapEntries } from "@/seo/sitemap-entries";

export default function sitemap(): MetadataRoute.Sitemap {
  return getIndexableSitemapEntries().map((entry) => ({
    url: entry.url,
  }));
}
