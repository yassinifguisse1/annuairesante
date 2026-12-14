import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { convexImagePattern } from "./lib/convex-image-host";
import { SLUG_REDIRECTS } from "./routing/redirects";

// Listing photos and logos are served from this country's own Convex storage.
const convexImages = convexImagePattern(process.env.NEXT_PUBLIC_CONVEX_URL);

const PUBLIC_SLUG_SEGMENTS = {
  professional: "professionnel",
  company: "entreprise",
} as const;

const entitySlugRedirects = SLUG_REDIRECTS.flatMap((redirect) => {
  const segment =
    PUBLIC_SLUG_SEGMENTS[
      redirect.entityType as keyof typeof PUBLIC_SLUG_SEGMENTS
    ];

  if (!segment) {
    return [];
  }

  return [
    {
      source: `/:locale/${segment}/${redirect.fromSlug}`,
      destination: `/:locale/${segment}/${redirect.toSlug}`,
      permanent: true,
    },
  ];
});

const nextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    remotePatterns: convexImages ? [convexImages] : [],
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/fr",
        permanent: true,
      },
      ...entitySlugRedirects,
    ];
  },
  transpilePackages: [
    "@annuaire-sante/config",
    "@annuaire-sante/domain",
    "@annuaire-sante/i18n",
    "@annuaire-sante/seo",
    "@annuaire-sante/ui",
  ],
  typedRoutes: true,
} satisfies NextConfig;

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
