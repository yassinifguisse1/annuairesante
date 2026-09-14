import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import type { PublicCompanyProfile } from "@/convex/publicDirectory/validators";
import { canonicalAbsolute } from "@/seo/document";

function areaName(area: PublicCompanyProfile["serviceAreas"][number]) {
  return (
    area.neighborhood?.name ??
    area.city?.name ??
    area.provincePrefecture?.name ??
    area.region.name
  );
}

export function buildCompanyJsonLd(options: {
  company: PublicCompanyProfile;
  canonicalPath: `/${string}`;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  const canonical = canonicalAbsolute(options.canonicalPath);
  const primaryBranch =
    options.company.branches.find((item) => item.isPrimary) ??
    options.company.branches[0];
  const allContacts = [
    ...options.company.contactMethods,
    ...(primaryBranch?.contactMethods ?? []),
  ];
  const phone = allContacts.find((item) => item.type === "phone")?.value;
  const website = allContacts.find((item) => item.type === "website")?.value;
  const areas = options.company.serviceAreas.flatMap((area) => {
    const name = areaName(area);
    return name ? [{ "@type": "Place", name }] : [];
  });

  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: options.company.displayName,
      url: canonical,
      ...(options.company.description
        ? { description: options.company.description }
        : {}),
      ...(phone ? { telephone: phone } : {}),
      ...(website ? { sameAs: [website] } : {}),
      ...(primaryBranch
        ? {
            address: {
              "@type": "PostalAddress",
              streetAddress: primaryBranch.location.addressLine1,
              ...(primaryBranch.location.postalCode
                ? { postalCode: primaryBranch.location.postalCode }
                : {}),
              ...(primaryBranch.location.city.name
                ? { addressLocality: primaryBranch.location.city.name }
                : {}),
              addressCountry: "MA",
            },
          }
        : {}),
      ...(areas.length > 0 ? { areaServed: areas } : {}),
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
