import type { MetadataRoute } from "next";

import { getSiteOrigin } from "@/routing/site";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/fr/recherche",
        "/ar/recherche",
        "/en/recherche",
        "/fr/espace",
        "/ar/espace",
        "/en/espace",
        "/fr/studio",
        "/ar/studio",
        "/en/studio",
        "/fr/connexion",
        "/ar/connexion",
        "/en/connexion",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
