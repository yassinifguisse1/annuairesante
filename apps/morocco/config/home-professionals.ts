import {
  getLocalizedProfessional,
  listProfessionalProfiles,
} from "@/config/professionals";
import { isPubliclyVerified } from "@/domain/professional";
import type { ProfessionalAvailability } from "@/domain/professional";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

export type { ProfessionalAvailability };

export type VerifiedProfessional = {
  slug: string;
  name: string;
  profession: string;
  city: string;
  href: string;
  portrait: {
    src: string;
    alt: string;
  };
  verified: boolean;
  specialties: readonly string[];
  availability: ProfessionalAvailability;
};

export function getVerifiedProfessionals(
  locale: AppLocale = "fr",
): VerifiedProfessional[] {
  return listProfessionalProfiles().map((professional) => {
    const copy = getLocalizedProfessional(professional, locale);

    return {
      slug: professional.slug,
      name: professional.displayName,
      profession: copy.profession,
      city: copy.city,
      href: pathnames.professional(professional.slug),
      portrait: {
        src: professional.profileImage.src,
        alt: professional.profileImage.alt[locale],
      },
      verified: isPubliclyVerified(professional.verificationStatus),
      specialties: copy.services.map((service) => service.name),
      availability: professional.previewAvailability,
    };
  });
}
