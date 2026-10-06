import { getLocalizedCompany, listCompanyProfiles } from "./companies.ts";
import { isCompanyPubliclyVerified } from "../domain/company.ts";
import type {
  CompanyActivityDefinition,
  CompanyCityDefinition,
  CompanyDirectoryCapability,
  CompanyDirectoryItem,
  CompanyDirectoryQuery,
  CompanyDirectoryResult,
} from "../domain/company-directory.ts";
import type { CompanyProfile } from "../domain/company.ts";
import type { AppLocale } from "../i18n/locales.ts";

export const COMPANY_ACTIVITIES = [
  {
    slug: "materiel-medical",
    name: {
      fr: "Matériel médical",
      ar: "التجهيزات الطبية",
      en: "Medical Equipment",
    },
  },
  {
    slug: "location-materiel",
    name: {
      fr: "Location de matériel",
      ar: "تأجير التجهيزات",
      en: "Medical Equipment Rental",
    },
  },
  {
    slug: "oxygene-respiration",
    name: {
      fr: "Oxygène & respiration",
      ar: "الأكسجين والتنفس",
      en: "Oxygen & Respiratory Equipment",
    },
  },
  {
    slug: "soins-domicile",
    name: { fr: "Soins à domicile", ar: "الرعاية المنزلية", en: "Home Care" },
  },
  {
    slug: "ambulance-transport",
    name: {
      fr: "Ambulance & transport",
      ar: "الإسعاف والنقل الطبي",
      en: "Ambulance & Medical Transport",
    },
  },
  {
    slug: "cliniques-centres",
    name: {
      fr: "Cliniques & centres",
      ar: "المصحات والمراكز",
      en: "Clinics & Health Centers",
    },
  },
] as const satisfies readonly CompanyActivityDefinition[];

export const COMPANY_CITIES = [
  {
    slug: "casablanca",
    name: { fr: "Casablanca", ar: "الدار البيضاء", en: "Casablanca" },
  },
  { slug: "rabat", name: { fr: "Rabat", ar: "الرباط", en: "Rabat" } },
  {
    slug: "marrakech",
    name: { fr: "Marrakech", ar: "مراكش", en: "Marrakech" },
  },
  { slug: "agadir", name: { fr: "Agadir", ar: "أكادير", en: "Agadir" } },
  { slug: "tanger", name: { fr: "Tanger", ar: "طنجة", en: "Tangier" } },
  { slug: "fes", name: { fr: "Fès", ar: "فاس", en: "Fez" } },
] as const satisfies readonly CompanyCityDefinition[];

function normalizeSearchValue(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("fr");
}

function getCapabilities(
  company: CompanyProfile,
): readonly CompanyDirectoryCapability[] {
  const capabilities: CompanyDirectoryCapability[] = [];

  if (company.saleAvailable) capabilities.push("sale");
  if (company.rentalAvailable) capabilities.push("rental");
  if (company.deliveryAvailable) capabilities.push("delivery");
  if (company.installationAvailable) capabilities.push("installation");
  if (company.maintenanceAvailable) capabilities.push("maintenance");
  if (company.homeIntervention) capabilities.push("homeIntervention");

  return capabilities;
}

export function toCompanyDirectoryItem(
  company: CompanyProfile,
  locale: AppLocale,
): CompanyDirectoryItem {
  const copy = getLocalizedCompany(company, locale);
  const services = [...copy.services, ...copy.products]
    .map((item) => item.name)
    .slice(0, 4);

  return {
    id: company.id,
    slug: company.slug,
    name: company.name,
    logo: {
      initials: company.logo.initials,
      alt: company.logo.alt[locale],
      ...(company.logo.src ? { src: company.logo.src } : {}),
    },
    coverImage: {
      src: company.coverImage.src,
      alt: company.coverImage.alt[locale],
    },
    verificationStatus: company.verificationStatus,
    activity: {
      slug: company.primaryCategorySlug,
      name: copy.primaryCategory,
    },
    city: {
      slug: company.citySlug,
      name: copy.city,
    },
    shortDescription: copy.shortDescription,
    services,
    capabilities: getCapabilities(company),
    ...(company.phone ? { phone: company.phone } : {}),
    lastUpdated: company.lastUpdated,
  };
}

function encodeCursor(offset: number): string {
  return `companies_${offset.toString(36)}`;
}

function decodeCursor(cursor: string | undefined): number {
  if (!cursor?.startsWith("companies_")) return 0;

  const offset = Number.parseInt(cursor.slice("companies_".length), 36);
  return Number.isSafeInteger(offset) && offset >= 0 ? offset : 0;
}

export function queryCompanyDirectory(
  query: CompanyDirectoryQuery,
): CompanyDirectoryResult {
  const zone = query.filters.zone
    ? normalizeSearchValue(query.filters.zone)
    : undefined;
  const filtered: CompanyDirectoryItem[] = [];

  for (const company of listCompanyProfiles()) {
    if (
      (query.filters.activity &&
        company.primaryCategorySlug !== query.filters.activity) ||
      (query.filters.city && company.citySlug !== query.filters.city) ||
      (query.filters.verified &&
        !isCompanyPubliclyVerified(company.verificationStatus)) ||
      (query.filters.sale && !company.saleAvailable) ||
      (query.filters.rental && !company.rentalAvailable) ||
      (query.filters.delivery && !company.deliveryAvailable) ||
      (query.filters.installation && !company.installationAvailable) ||
      (query.filters.maintenance && !company.maintenanceAvailable) ||
      (query.filters.homeIntervention && !company.homeIntervention)
    ) {
      continue;
    }

    const copy = getLocalizedCompany(company, query.locale);
    if (
      zone &&
      ![copy.address, ...copy.interventionZones, ...copy.deliveryZones].some(
        (value) => normalizeSearchValue(value).includes(zone),
      )
    ) {
      continue;
    }

    filtered.push(toCompanyDirectoryItem(company, query.locale));
  }

  const collator = new Intl.Collator(query.locale, { sensitivity: "base" });
  const sorted = [...filtered].sort((left, right) => {
    if (query.sort === "newest") {
      return right.lastUpdated.localeCompare(left.lastUpdated);
    }

    if (query.sort === "name") {
      return collator.compare(left.name, right.name);
    }

    return 0;
  });
  const limit = Math.min(Math.max(query.limit, 1), 12);
  const requestedOffset = decodeCursor(query.cursor);
  const offset = requestedOffset < sorted.length ? requestedOffset : 0;
  const items = sorted.slice(offset, offset + limit);
  const nextOffset = offset + items.length;
  const previousOffset = Math.max(0, offset - limit);

  return {
    items,
    total: sorted.length,
    pageInfo: {
      cursor: offset > 0 ? encodeCursor(offset) : null,
      nextCursor: nextOffset < sorted.length ? encodeCursor(nextOffset) : null,
      previousCursor: offset > 0 ? encodeCursor(previousOffset) : null,
      hasNextPage: nextOffset < sorted.length,
      hasPreviousPage: offset > 0,
    },
  };
}

export function findCompanyActivity(slug: string | undefined) {
  return COMPANY_ACTIVITIES.find((activity) => activity.slug === slug);
}

export function findCompanyCity(slug: string | undefined) {
  return COMPANY_CITIES.find((city) => city.slug === slug);
}
