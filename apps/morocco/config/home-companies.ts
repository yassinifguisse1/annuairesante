import { getLocalizedCompany, listCompanyProfiles } from "@/config/companies";
import {
  companyPreviewCapability,
  isCompanyPubliclyVerified,
} from "@/domain/company";
import type { CompanyPreviewCapability } from "@/domain/company";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

export type CompanyCapability = CompanyPreviewCapability;

export type VerifiedCompany = {
  slug: string;
  name: string;
  city: string;
  category: string;
  href: string;
  image: {
    src: string;
    alt: string;
  };
  logo: {
    initials: string;
    alt: string;
    src?: string;
  };
  verified: boolean;
  services: readonly string[];
  capability: CompanyCapability;
  phone?: string;
};

export function getVerifiedCompanies(
  locale: AppLocale = "fr",
): VerifiedCompany[] {
  return listCompanyProfiles().map((company) => {
    const copy = getLocalizedCompany(company, locale);

    return {
      slug: company.slug,
      name: company.name,
      city: copy.city,
      category: copy.primaryCategory,
      href: pathnames.company(company.slug),
      image: {
        src: company.coverImage.src,
        alt: company.coverImage.alt[locale],
      },
      logo: {
        initials: company.logo.initials,
        alt: company.logo.alt[locale],
        ...(company.logo.src ? { src: company.logo.src } : {}),
      },
      verified: isCompanyPubliclyVerified(company.verificationStatus),
      services: copy.services.map((service) => service.name),
      capability: companyPreviewCapability(company),
      ...(company.phone ? { phone: company.phone } : {}),
    };
  });
}
