import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import type { PublicProfessionalProfile } from "@/convex/publicDirectory/validators";
import { canonicalAbsolute } from "@/seo/document";

function areaName(
  area: PublicProfessionalProfile["serviceAreas"][number],
) {
  return (
    area.neighborhood?.name ??
    area.city?.name ??
    area.provincePrefecture?.name ??
    area.region.name
  );
}

export function buildProfessionalJsonLd(options: {
  professional: PublicProfessionalProfile;
  canonicalPath: `/${string}`;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  const canonical = canonicalAbsolute(options.canonicalPath);
  const primaryProfession =
    options.professional.professions.find((item) => item.isPrimary)?.name ??
    options.professional.professions.find((item) => item.name)?.name;
  const primaryLocation =
    options.professional.locations.find((item) => item.isPrimary) ??
    options.professional.locations[0];
  const phone = options.professional.contactMethods.find(
    (item) => item.type === "phone",
  )?.value;
  const website = options.professional.contactMethods.find(
    (item) => item.type === "website",
  )?.value;
  const languages = options.professional.languages.flatMap((item) =>
    item.name ? [item.name] : [],
  );
  const areas = options.professional.serviceAreas.flatMap((area) => {
    const name = areaName(area);
    return name ? [{ "@type": "Place", name }] : [];
  });

  return [
    {
      "@context": "https://schema.org",
      "@type": "Person",
      name: options.professional.displayName,
      url: canonical,
      ...(primaryProfession ? { jobTitle: primaryProfession } : {}),
      ...(phone ? { telephone: phone } : {}),
      ...(website ? { sameAs: [website] } : {}),
      ...(primaryLocation
        ? {
            address: {
              "@type": "PostalAddress",
              streetAddress: primaryLocation.addressLine1,
              ...(primaryLocation.postalCode
                ? { postalCode: primaryLocation.postalCode }
                : {}),
              ...(primaryLocation.city.name
                ? { addressLocality: primaryLocation.city.name }
                : {}),
              addressCountry: "MA",
            },
          }
        : {}),
      ...(areas.length > 0 ? { areaServed: areas } : {}),
      ...(languages.length > 0 ? { knowsLanguage: languages } : {}),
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
