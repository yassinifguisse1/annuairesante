import type { SeoDocument } from "@annuaire-sante/seo/contracts";
import type { Metadata } from "next";

import {
  defaultLocalePath,
  localeFromPath,
  toOpenGraphLocale,
} from "@/seo/hreflang";
import { canonicalAbsolute } from "@/seo/document";

export function toNextMetadata(document: SeoDocument): Metadata {
  const canonical = canonicalAbsolute(document.canonicalPath);
  const languages = Object.fromEntries(
    document.hreflang.map((alternate) => [
      alternate.locale,
      canonicalAbsolute(alternate.path),
    ]),
  );
  const currentLocale = localeFromPath(document.canonicalPath);

  return {
    title: document.title,
    description: document.description,
    alternates: {
      canonical,
      languages: {
        ...languages,
        "x-default": canonicalAbsolute(
          defaultLocalePath(document.canonicalPath),
        ),
      },
    },
    robots: {
      index: document.robots.index,
      follow: document.robots.follow,
    },
    openGraph: {
      type: document.openGraphType,
      title: document.title,
      description: document.description,
      url: canonical,
      locale: toOpenGraphLocale(currentLocale),
    },
  };
}
