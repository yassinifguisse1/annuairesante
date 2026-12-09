import { evaluateIndexability } from "@annuaire-sante/seo/indexability";

import {
  getLocalizedProfessional,
  listProfessionalProfiles,
} from "./professionals.ts";
import {
  isPubliclyVerified,
  type ProfessionalProfile,
} from "../domain/professional.ts";
import type {
  ProfessionalCityDefinition,
  ProfessionalDirectoryIndexability,
  ProfessionalDirectoryItem,
  ProfessionalDirectoryQuery,
  ProfessionalDirectoryResult,
  ProfessionalLanguageCode,
  ProfessionalSpecialtyDefinition,
} from "../domain/professional-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";

export const PROFESSIONAL_SPECIALTIES = [
  {
    slug: "cardiologue",
    name: { fr: "Cardiologue", ar: "طبيب القلب", en: "Cardiologist" },
    pluralName: { fr: "Cardiologues", ar: "أطباء القلب", en: "Cardiologists" },
    intro: {
      fr: "Le cardiologue accompagne la prévention, le diagnostic et le suivi des maladies du cœur et de la circulation.",
      ar: "يرافق طبيب القلب الوقاية من أمراض القلب والدورة الدموية وتشخيصها ومتابعتها.",
      en: "The cardiologist supports prevention, diagnosis, and follow-up of heart and circulatory conditions.",
    },
    popular: true,
  },
  {
    slug: "medecin-generaliste",
    name: {
      fr: "Médecin généraliste",
      ar: "طبيب عام",
      en: "General Practitioner",
    },
    pluralName: {
      fr: "Médecins généralistes",
      ar: "أطباء عامون",
      en: "General Practitioners",
    },
    intro: {
      fr: "Le médecin généraliste assure le premier recours, le suivi courant et l’orientation vers un spécialiste lorsque cela est nécessaire.",
      ar: "يوفر الطبيب العام الرعاية الأولية والمتابعة اليومية والتوجيه إلى طبيب مختص عند الحاجة.",
      en: "The general practitioner provides first-line care, routine follow-up, and referral to a specialist when needed.",
    },
    popular: true,
  },
  {
    slug: "infirmier",
    name: { fr: "Infirmier", ar: "ممرض", en: "Nurse" },
    pluralName: { fr: "Infirmiers", ar: "ممرضون", en: "Nurses" },
    intro: {
      fr: "Les infirmiers assurent des soins, des pansements et des suivis prescrits, en cabinet ou à domicile selon leur activité.",
      ar: "يقدم الممرضون الرعاية وتغيير الضمادات والمتابعة الموصوفة في العيادة أو المنزل حسب نشاطهم.",
      en: "Nurses provide care, dressings, and prescribed follow-up, in a practice or at home depending on their activity.",
    },
    popular: true,
  },
  {
    slug: "kinesitherapeute",
    name: { fr: "Kinésithérapeute", ar: "أخصائي علاج طبيعي", en: "Physiotherapist" },
    pluralName: {
      fr: "Kinésithérapeutes",
      ar: "أخصائيو العلاج الطبيعي",
      en: "Physiotherapists",
    },
    intro: {
      fr: "Le kinésithérapeute intervient pour la mobilité, la rééducation fonctionnelle et la récupération après une blessure ou une intervention.",
      ar: "يتدخل أخصائي العلاج الطبيعي لتحسين الحركة وإعادة التأهيل الوظيفي والتعافي بعد الإصابة أو الجراحة.",
      en: "The physiotherapist works on mobility, functional rehabilitation, and recovery after an injury or procedure.",
    },
    popular: true,
  },
] as const satisfies readonly ProfessionalSpecialtyDefinition[];

export const PROFESSIONAL_CITIES = [
  {
    slug: "casablanca",
    name: { fr: "Casablanca", ar: "الدار البيضاء", en: "Casablanca" },
    popular: true,
  },
  {
    slug: "rabat",
    name: { fr: "Rabat", ar: "الرباط", en: "Rabat" },
    popular: true,
  },
  {
    slug: "marrakech",
    name: { fr: "Marrakech", ar: "مراكش", en: "Marrakech" },
    popular: true,
  },
  {
    slug: "agadir",
    name: { fr: "Agadir", ar: "أكادير", en: "Agadir" },
    popular: true,
  },
  {
    slug: "tanger",
    name: { fr: "Tanger", ar: "طنجة", en: "Tangier" },
    popular: true,
  },
  { slug: "fes", name: { fr: "Fès", ar: "فاس", en: "Fez" }, popular: true },
] as const satisfies readonly ProfessionalCityDefinition[];

const LANGUAGE_CODES_BY_FRENCH_LABEL: Record<string, ProfessionalLanguageCode> =
  {
    Français: "fr",
    Arabe: "ar",
    Anglais: "en",
  };

function normalizeSearchValue(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("fr");
}

function getLanguageCodes(
  professional: ProfessionalProfile,
): readonly ProfessionalLanguageCode[] {
  return professional.translations.fr.languages.flatMap((language) => {
    const code = LANGUAGE_CODES_BY_FRENCH_LABEL[language];
    return code ? [code] : [];
  });
}

export function toProfessionalDirectoryItem(
  professional: ProfessionalProfile,
  locale: AppLocale,
): ProfessionalDirectoryItem {
  const copy = getLocalizedProfessional(professional, locale);

  return {
    id: professional.id,
    slug: professional.slug,
    displayName: professional.displayName,
    profession: copy.profession,
    specialty: copy.specialty,
    ...(professional.specialtySlug
      ? { specialtySlug: professional.specialtySlug }
      : {}),
    profileImage: {
      src: professional.profileImage.src,
      alt: professional.profileImage.alt[locale],
    },
    verificationStatus: professional.verificationStatus,
    city: {
      slug: professional.citySlug,
      name: copy.city,
    },
    interventionZones: copy.interventionZones,
    languages: copy.languages,
    languageCodes: getLanguageCodes(professional),
    homeVisit: professional.homeVisit,
    cabinetAvailable: professional.cabinetAvailable,
    availability: professional.previewAvailability,
    isAvailable:
      professional.previewAvailability === "this-week" ||
      professional.previewAvailability === "home-visit",
    ...(copy.indicativePrice ? { indicativePrice: copy.indicativePrice } : {}),
    services: copy.services.map((service) => service.name),
    shortBio: copy.bio,
  };
}

function encodeCursor(offset: number): string {
  return `directory_${offset.toString(36)}`;
}

function decodeCursor(cursor: string | undefined): number {
  if (!cursor?.startsWith("directory_")) {
    return 0;
  }

  const offset = Number.parseInt(cursor.slice("directory_".length), 36);
  return Number.isSafeInteger(offset) && offset >= 0 ? offset : 0;
}

export function queryProfessionalDirectory(
  query: ProfessionalDirectoryQuery,
): ProfessionalDirectoryResult {
  const zone = query.filters.zone
    ? normalizeSearchValue(query.filters.zone)
    : undefined;
  const profiles = listProfessionalProfiles();
  const filtered: ProfessionalDirectoryItem[] = [];

  for (const professional of profiles) {
    if (
      query.specialtySlug &&
      professional.specialtySlug !== query.specialtySlug
    ) {
      continue;
    }

    if (query.citySlug && professional.citySlug !== query.citySlug) {
      continue;
    }

    const item = toProfessionalDirectoryItem(professional, query.locale);

    if (
      (query.filters.verified &&
        !isPubliclyVerified(item.verificationStatus)) ||
      (query.filters.homeVisit && !item.homeVisit) ||
      (query.filters.cabinet && !item.cabinetAvailable) ||
      (query.filters.available && !item.isAvailable) ||
      (query.filters.language &&
        !item.languageCodes.includes(query.filters.language)) ||
      (zone &&
        !item.interventionZones.some((itemZone) =>
          normalizeSearchValue(itemZone).includes(zone),
        ))
    ) {
      continue;
    }

    filtered.push(item);
  }

  const sorted = [...filtered].sort((left, right) => {
    if (query.sort === "verified") {
      return (
        Number(isPubliclyVerified(right.verificationStatus)) -
        Number(isPubliclyVerified(left.verificationStatus))
      );
    }

    if (query.sort === "availability") {
      return Number(right.isAvailable) - Number(left.isAvailable);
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

export function findProfessionalSpecialty(slug: string) {
  return PROFESSIONAL_SPECIALTIES.find((specialty) => specialty.slug === slug);
}

export function findProfessionalCity(slug: string) {
  return PROFESSIONAL_CITIES.find((city) => city.slug === slug);
}

export function getDirectoryIndexability(options: {
  kind: "hub" | "specialty" | "specialty-city";
  resultCount: number;
}): ProfessionalDirectoryIndexability {
  if (options.kind === "hub") {
    return { status: "indexable", reason: "hub" };
  }

  if (options.kind === "specialty" && options.resultCount > 0) {
    return { status: "indexable", reason: "populated-specialty" };
  }

  const status = evaluateIndexability({
    resultCount: options.resultCount,
    hasUniqueMetadata: true,
    hasLocalRelevance: options.kind === "specialty-city",
    hasUsefulContent: options.resultCount > 0,
  });

  return {
    status,
    reason: status === "indexable" ? "quality-signals" : "thin-or-empty",
  };
}

export function localizeSpecialty(
  specialty: ProfessionalSpecialtyDefinition,
  locale: AppLocale,
) {
  return {
    ...specialty,
    name: specialty.name[locale],
    pluralName: specialty.pluralName[locale],
    intro: specialty.intro[locale],
  };
}

export function localizeCity(
  city: ProfessionalCityDefinition,
  locale: AppLocale,
) {
  return {
    ...city,
    name: city.name[locale],
  };
}
