import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import type { CompanyProfile } from "@/domain/company";
import type { LocalizedCompanyCopy } from "@/domain/company";
import { canonicalAbsolute } from "@/seo/document";

export function buildCompanyJsonLd(options: {
  company: CompanyProfile;
  copy: LocalizedCompanyCopy;
  canonicalPath: `/${string}`;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  const canonical = canonicalAbsolute(options.canonicalPath);
  const image = new URL(
    options.company.coverImage.src,
    canonicalAbsolute("/"),
  ).toString();
  const sameAs = [
    ...(options.company.website ? [options.company.website] : []),
    ...options.company.socialLinks
      .map((link) => link.url)
      .filter((url) => url !== options.company.website),
  ];

  return [
    {
      "@context": "https://schema.org",
      "@type": options.company.schemaType,
      name: options.company.name,
      description: options.copy.shortDescription,
      image,
      url: canonical,
      ...(options.company.phone ? { telephone: options.company.phone } : {}),
      ...(sameAs.length > 0 ? { sameAs } : {}),
      address: {
        "@type": "PostalAddress",
        streetAddress: options.copy.address,
        addressLocality: options.copy.city,
        addressCountry: "MA",
      },
      areaServed: options.copy.interventionZones.map((zone) => ({
        "@type": "Place",
        name: zone,
      })),
      ...(options.copy.openingHours.length > 0
        ? {
            openingHours: options.copy.openingHours.map(
              (slot) => `${slot.days} ${slot.hours}`,
            ),
          }
        : {}),
    },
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
  ];
}
