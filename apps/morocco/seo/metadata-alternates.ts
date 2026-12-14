import { buildCanonicalUrl } from "@annuaire-sante/seo/canonical";
import type { SeoDocument } from "@annuaire-sante/seo/contracts";

import { defaultLocale, toBcp47Locale } from "../i18n/locales.ts";

export function resolveMetadataAlternates(
  document: Pick<SeoDocument, "canonicalPath" | "hreflang">,
  origin: string,
) {
  const absolute = (path: string) => buildCanonicalUrl({ origin, path });

  const fallback = document.hreflang.find(item => item.locale === toBcp47Locale(defaultLocale)) ?? document.hreflang[0];

  return {
    canonical: absolute(document.canonicalPath),
    languages: {
      ...Object.fromEntries(
        document.hreflang.map((alternate) => [
          alternate.locale,
          absolute(alternate.path),
        ]),
      ),
      ...(fallback ? { "x-default": absolute(fallback.path) } : {}),
    },
  };
}
