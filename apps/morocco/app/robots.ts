import type { MetadataRoute } from "next";

import { getSiteOrigin } from "@/routing/site";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/fr/recherche", "/ar/recherche"],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
