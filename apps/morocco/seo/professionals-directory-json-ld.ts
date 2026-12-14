import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import type { PublicProfessionalCard } from "@/domain/public-directory";
import { createRoutes } from "@/routing/routes";
import { canonicalAbsolute } from "@/seo/document";

export function buildProfessionalsDirectoryJsonLd(options: {
  locale: string;
  canonicalPath: `/${string}`;
  name: string;
  breadcrumbs: readonly BreadcrumbItem[];
  professionals: readonly PublicProfessionalCard[];
}) {
  const routes = createRoutes(options.locale);

  return [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: options.breadcrumbs.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: canonicalAbsolute(item.path),
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: options.name,
      url: canonicalAbsolute(options.canonicalPath),
      numberOfItems: options.professionals.length,
      itemListElement: options.professionals.map((professional, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: canonicalAbsolute(routes.professional(professional.slug)),
        item: {
          "@type": "Person",
          name: professional.displayName,
          ...(professional.primaryProfession?.name
            ? { jobTitle: professional.primaryProfession.name }
            : {}),
          ...(professional.primaryLocationCity?.name
            ? {
                address: {
                  "@type": "PostalAddress",
                  addressLocality: professional.primaryLocationCity.name,
                  addressCountry: "MA",
                },
              }
            : {}),
        },
      })),
    },
  ];
}
