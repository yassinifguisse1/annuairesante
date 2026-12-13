import type { SeoDocument } from "@annuaire-sante/seo/contracts";
import type { Metadata } from "next";

import {
  localeFromPath,
  toOpenGraphLocale,
} from "./hreflang.ts";
import { resolveMetadataAlternates } from "./metadata-alternates.ts";
import { getSiteOrigin } from "../routing/site.ts";

export function toNextMetadata(
  document: SeoDocument,
  origin = getSiteOrigin(),
): Metadata {
  const { canonical, languages } = resolveMetadataAlternates(document, origin);
  const currentLocale = localeFromPath(document.canonicalPath);

  return {
    title: document.title,
    description: document.description,
    alternates: {
      canonical,
      languages,
    },
    robots: {
      index: document.robots.index,
      follow: document.robots.follow,
    },
    twitter: { card: "summary_large_image" },
    openGraph: {
      type: document.openGraphType,
      title: document.title,
      description: document.description,
      url: canonical,
      locale: toOpenGraphLocale(currentLocale),
      // Pages with their own picture (products, guides) replace this one.
      images: [
        {
          url: new URL(`/images/social/${currentLocale}.png`, origin).href,
          width: 1200,
          height: 630,
          alt: "Annuaire Santé",
        },
      ],
    },
  };
}
