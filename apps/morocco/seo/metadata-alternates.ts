import { buildCanonicalUrl } from "@annuaire-sante/seo/canonical";
import type { SeoDocument } from "@annuaire-sante/seo/contracts";

import { defaultLocalePath } from "./hreflang.ts";

export function resolveMetadataAlternates(
  document: Pick<SeoDocument, "canonicalPath" | "hreflang">,
  origin: string,
) {
  const absolute = (path: string) => buildCanonicalUrl({ origin, path });

  return {
    canonical: absolute(document.canonicalPath),
    languages: {
      ...Object.fromEntries(
        document.hreflang.map((alternate) => [
          alternate.locale,
          absolute(alternate.path),
        ]),
      ),
      "x-default": absolute(defaultLocalePath(document.canonicalPath)),
    },
  };
}
