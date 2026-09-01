import type { SeoDocument } from "@annuaire-sante/seo/contracts";
import type { Metadata } from "next";

import type { LocalizedGuideArticle } from "@/domain/editorial";
import { canonicalAbsolute } from "@/seo/document";
import { toNextMetadata } from "@/seo/to-next-metadata";

export function toArticleMetadata(
  document: SeoDocument,
  article: LocalizedGuideArticle,
): Metadata {
  const metadata = toNextMetadata(document);
  const image = canonicalAbsolute(article.image.src);

  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      images: [{ url: image, alt: article.image.alt }],
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      section: article.category.name,
    },
  };
}
