import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import type { PublicGroupedCatalog } from "@/lib/public-directory";
import { canonicalAbsolute } from "@/seo/document";

export type CatalogLandingFaqEntry = {
  question: string;
  answer: string;
};

/**
 * Structured data for a catalog hub (home-care services, medical equipment):
 * breadcrumbs, a CollectionPage whose ItemList mirrors the visible category
 * links, and an FAQPage mirroring the visible FAQ. Everything emitted here must
 * also be rendered on the page.
 */
export function buildCatalogLandingJsonLd(options: {
  breadcrumbs: readonly BreadcrumbItem[];
  canonicalPath: string;
  name: string;
  description: string;
  inLanguage: string;
  catalog: PublicGroupedCatalog;
  itemPath: (slug: string) => string;
  faq: readonly CatalogLandingFaqEntry[];
}) {
  const pageUrl = canonicalAbsolute(options.canonicalPath);
  const items = options.catalog.groups.flatMap((group) => group.items);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: options.breadcrumbs.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: canonicalAbsolute(item.path),
        })),
      },
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: options.name,
        description: options.description,
        inLanguage: options.inLanguage,
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            url: canonicalAbsolute(options.itemPath(item.slug)),
          })),
        },
      },
      ...(options.faq.length > 0
        ? [
            {
              "@type": "FAQPage",
              "@id": `${pageUrl}#faq`,
              mainEntity: options.faq.map((entry) => ({
                "@type": "Question",
                name: entry.question,
                acceptedAnswer: { "@type": "Answer", text: entry.answer },
              })),
            },
          ]
        : []),
    ],
  };
}
