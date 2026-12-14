import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import { buildCanonicalUrl } from "@annuaire-sante/seo/canonical";

import type { PublicCompanyProfile } from "../convex/publicDirectory/validators.ts";
import { buildOpeningHoursSpecification } from "../lib/opening-hours.ts";
import { getSiteOrigin } from "../routing/site.ts";
import {
  buildProfileBreadcrumbListItems,
  buildPublicPostalAddress,
} from "./json-ld.ts";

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
  const absoluteUrl = (path: `/${string}`) =>
    buildCanonicalUrl({ origin: getSiteOrigin(), path });
  const canonical = absoluteUrl(options.canonicalPath);
  const primaryCategory =
    options.company.categories.find((item) => item.isPrimary)?.name ??
    options.company.categories.find((item) => item.name)?.name;
  const primaryBranch =
    options.company.branches.find((item) => item.isPrimary) ??
    options.company.branches[0];
  const allContacts = [
    ...options.company.contactMethods,
    ...(primaryBranch?.contactMethods ?? []),
  ];
  const phone = allContacts.find((item) => item.type === "phone")?.value;
  const website = allContacts.find((item) => item.type === "website")?.value;
  const hours = primaryBranch?.location.openingHours ?? options.company.openingHours;
  const hoursSpecification = hours ? buildOpeningHoursSpecification(hours.weekly) : [];
  const logo = options.company.profileImage?.url;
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
      ...(options.company.registration.ice
        ? {
            identifier: {
              "@type": "PropertyValue",
              propertyID: "ICE",
              value: options.company.registration.ice,
            },
          }
        : {}),
      ...(options.company.description
        ? { description: options.company.description }
        : {}),
      ...(logo ? { logo, image: logo } : {}),
      ...(phone ? { telephone: phone } : {}),
      ...(website ? { sameAs: [website] } : {}),
      ...(primaryBranch
        ? {
            address: buildPublicPostalAddress(primaryBranch.location),
          }
        : {}),
      // Organization has no opening hours; they belong to the branch (a Place).
      ...(hoursSpecification.length > 0
        ? {
            location: {
              "@type": "Place",
              ...(primaryBranch ? { address: buildPublicPostalAddress(primaryBranch.location) } : {}),
              openingHoursSpecification: hoursSpecification,
            },
          }
        : {}),
      ...(areas.length > 0 ? { areaServed: areas } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: buildProfileBreadcrumbListItems({
        breadcrumbs: options.breadcrumbs,
        unsupportedClassificationName: primaryCategory ?? undefined,
        absoluteUrl,
      }),
    },
  ];
}
