import type { MetadataRoute } from "next";

import { getIndexableSitemapEntries } from "@/seo/sitemap-entries";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await getIndexableSitemapEntries()).map((entry) => ({
    url: entry.url,
  }));
}
