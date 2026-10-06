import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import type { LocalizedProfessionalCopy } from "@/domain/professional";
import type { ProfessionalProfile } from "@/domain/professional";
import { canonicalAbsolute } from "@/seo/document";

export function buildProfessionalJsonLd(options: {
  professional: ProfessionalProfile;
  copy: LocalizedProfessionalCopy;
  canonicalPath: `/${string}`;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  const canonical = canonicalAbsolute(options.canonicalPath);
  const image = new URL(
    options.professional.profileImage.src,
    canonicalAbsolute("/"),
  ).toString();

  return [
    {
      "@context": "https://schema.org",
      "@type": ["Person", "Physician"],
      name: options.professional.displayName,
      givenName: options.professional.firstName,
      familyName: options.professional.lastName,
      image,
      jobTitle: options.copy.profession,
      medicalSpecialty: options.copy.specialty,
      url: canonical,
      ...(options.professional.phone
        ? { telephone: options.professional.phone }
        : {}),
      ...(options.professional.website
        ? { sameAs: [options.professional.website] }
        : {}),
      address: {
        "@type": "PostalAddress",
        addressLocality: options.copy.city,
        addressCountry: "MA",
      },
      areaServed: options.copy.interventionZones.map((zone) => ({
        "@type": "Place",
        name: zone,
      })),
      availableLanguage: options.copy.languages,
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
