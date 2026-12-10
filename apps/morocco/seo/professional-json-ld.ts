import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import { buildCanonicalUrl } from "@annuaire-sante/seo/canonical";

import type { PublicProfessionalProfile } from "../convex/publicDirectory/validators.ts";
import { buildOpeningHoursSpecification } from "../lib/opening-hours.ts";
import { getSiteOrigin } from "../routing/site.ts";
import {
  buildProfileBreadcrumbListItems,
  buildPublicPostalAddress,
} from "./json-ld.ts";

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
  const absoluteUrl = (path: `/${string}`) =>
    buildCanonicalUrl({ origin: getSiteOrigin(), path });
  const canonical = absoluteUrl(options.canonicalPath);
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
  const hours = primaryLocation?.openingHours ?? null;
  const hoursSpecification = hours ? buildOpeningHoursSpecification(hours.weekly) : [];
  const image = options.professional.profileImage?.url;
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
      ...(options.professional.registration.inpe
        ? {
            identifier: {
              "@type": "PropertyValue",
              propertyID: "INPE",
              value: options.professional.registration.inpe,
            },
          }
        : {}),
      ...(primaryProfession ? { jobTitle: primaryProfession } : {}),
      ...(image ? { image } : {}),
      ...(phone ? { telephone: phone } : {}),
      ...(website ? { sameAs: [website] } : {}),
      ...(primaryLocation
        ? {
            address: buildPublicPostalAddress(primaryLocation),
          }
        : {}),
      // Person has no opening hours; they belong to the practice location.
      ...(primaryLocation && hoursSpecification.length > 0
        ? {
            workLocation: {
              "@type": "Place",
              address: buildPublicPostalAddress(primaryLocation),
              openingHoursSpecification: hoursSpecification,
            },
          }
        : {}),
      ...(areas.length > 0 ? { areaServed: areas } : {}),
      ...(languages.length > 0 ? { knowsLanguage: languages } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: buildProfileBreadcrumbListItems({
        breadcrumbs: options.breadcrumbs,
        unsupportedClassificationName: primaryProfession ?? undefined,
        absoluteUrl,
      }),
    },
  ];
}
