import { evaluateIndexability } from "@annuaire-sante/seo/indexability";

import { getPublishedArticleBySlug } from "./editorial.ts";
import type { HomeGuide } from "./home-guides.ts";
import { COMPANY_CITIES, queryCompanyDirectory } from "./company-directory.ts";
import { EQUIPMENT_TYPES } from "./equipment-directory.ts";
import { HOME_CARE_SERVICES } from "./home-care-directory.ts";
import {
  PROFESSIONAL_CITIES,
  PROFESSIONAL_SPECIALTIES,
  queryProfessionalDirectory,
} from "./professional-directory.ts";
import { EMPTY_COMPANY_DIRECTORY_FILTERS } from "../domain/company-directory.ts";
import { EMPTY_PROFESSIONAL_DIRECTORY_FILTERS } from "../domain/professional-directory.ts";
import { CITY_DISCOVERY_INTENTS } from "./city-discovery.ts";
import type {
  CityDirectoryDefinition,
  CityDirectoryIndexability,
  CityDirectoryPreview,
} from "../domain/city-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";
import { pathnames } from "../routing/pathnames.ts";

export { CITY_DISCOVERY_INTENTS, resolveCityDiscoveryHref } from "./city-discovery.ts";

/**
 * City pages are discovery hubs. They must not compete with:
 * /professionnels-de-sante/{specialty}/{city}
 * /materiel-medical/{product}/{city}
 * /services-a-domicile/{service}/{city}
 *
 * Geography slugs match the existing professional, company, equipment,
 * and home-care city lists. Do not add a second competing city catalog.
 *
 * Future Convex access patterns (no table scans):
 * - professionals by city
 * - companies by city
 * - providers by city + category
 * - providers by city + service
 */

export const CITY_DIRECTORY = [
  {
    id: "city_casablanca",
    slug: "casablanca",
    name: { fr: "Casablanca", ar: "الدار البيضاء", en: "Casablanca" },
    region: {
      fr: "Casablanca-Settat",
      ar: "الدار البيضاء-سطات",
      en: "Casablanca-Settat",
    },
    image: {
      src: "/images/cities/casablanca-city.jpg",
      alt: {
        fr: "Avenue du centre-ville de Casablanca, façades Art Déco et circulation quotidienne",
        ar: "شارع وسط مدينة الدار البيضاء، واجهات آرت ديكو وحركة يومية",
        en: "Downtown Casablanca avenue, Art Deco façades and everyday traffic",
      },
    },
    shortDescription: {
      fr: "Professionnels, entreprises et services de santé référencés à Casablanca.",
      ar: "مهنيون ومؤسسات وخدمات صحية مرجعية في الدار البيضاء.",
      en: "Listed health professionals, companies, and services in Casablanca.",
    },
    intro: {
      fr: "Comparez des professionnels, des entreprises et des services à domicile référencés à Casablanca, puis ouvrez la page canonique qui correspond à votre besoin.",
      ar: "قارنوا مهنيين ومؤسسات وخدمات منزلية مرجعية في الدار البيضاء، ثم افتحوا الصفحة الأساسية التي تناسب حاجتكم.",
      en: "Compare listed professionals, companies, and home services in Casablanca, then open the canonical page that matches your need.",
    },
    eyebrow: {
      fr: "Santé à Casablanca",
      ar: "الصحة في الدار البيضاء",
      en: "Health in Casablanca",
    },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Casablanca",
      ar: "مهنيون ومؤسسات وخدمات صحية في الدار البيضاء",
      en: "Health professionals, companies, and services in Casablanca",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Casablanca | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في الدار البيضاء | دليل الصحة",
      en: "Health professionals and services in Casablanca | Annuaire Santé",
    },
    seoDescription: {
      fr: "Explorez les professionnels, entreprises, services à domicile et le matériel médical référencés à Casablanca.",
      ar: "استكشفوا المهنيين والمؤسسات والخدمات المنزلية والتجهيزات الطبية المرجعية في الدار البيضاء.",
      en: "Explore listed professionals, companies, home services, and medical equipment in Casablanca.",
    },
    contextKey: "professionalsAndCompanies",
    featured: true,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_rabat",
    slug: "rabat",
    name: { fr: "Rabat", ar: "الرباط", en: "Rabat" },
    region: {
      fr: "Rabat-Salé-Kénitra",
      ar: "الرباط-سلا-القنيطرة",
      en: "Rabat-Salé-Kénitra",
    },
    image: {
      src: "/images/cities/rabat-city.jpg",
      alt: {
        fr: "Berges du Bouregreg à Rabat, maisons blanches et remparts ocre",
        ar: "ضفاف أبي رقراق في الرباط، منازل بيضاء وأسوار بلون المغرة",
        en: "Bouregreg riverbanks in Rabat, white houses and ochre ramparts",
      },
    },
    shortDescription: {
      fr: "Repérez des prestataires de santé référencés à Rabat.",
      ar: "حددوا مقدّمي خدمات صحية مرجعيين في الرباط.",
      en: "Find listed health providers in Rabat.",
    },
    intro: {
      fr: "Parcourez les profils et les pages locales disponibles à Rabat. Les disponibilités se confirment auprès de chaque prestataire.",
      ar: "تصفّحوا الملفات والصفحات المحلية المتاحة في الرباط. يُؤكَّد التوفر مع كل مقدّم خدمة.",
      en: "Browse the profiles and local pages available in Rabat. Availability is confirmed with each provider.",
    },
    eyebrow: { fr: "Santé à Rabat", ar: "الصحة في الرباط", en: "Health in Rabat" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Rabat",
      ar: "مهنيون ومؤسسات وخدمات صحية في الرباط",
      en: "Health professionals, companies, and services in Rabat",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Rabat | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في الرباط | دليل الصحة",
      en: "Health professionals and services in Rabat | Annuaire Santé",
    },
    seoDescription: {
      fr: "Découvrez les professionnels, entreprises et services de santé référencés à Rabat.",
      ar: "اكتشفوا المهنيين والمؤسسات والخدمات الصحية المرجعية في الرباط.",
      en: "Discover listed health professionals, companies, and services in Rabat.",
    },
    contextKey: "nearbyHealth",
    featured: true,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_marrakech",
    slug: "marrakech",
    name: { fr: "Marrakech", ar: "مراكش", en: "Marrakech" },
    region: { fr: "Marrakech-Safi", ar: "مراكش-آسفي", en: "Marrakech-Safi" },
    image: {
      src: "/images/cities/marrakech-city.jpg",
      alt: {
        fr: "Ruelle ocre de la médina de Marrakech, portes en bois et vie quotidienne",
        ar: "زقاق بلون المغرة في مدينة مراكش القديمة، أبواب خشبية وحياة يومية",
        en: "Ochre alley in the Marrakech medina, wooden doors and everyday life",
      },
    },
    shortDescription: {
      fr: "Professionnels et entreprises de santé référencés à Marrakech.",
      ar: "مهنيون ومؤسسات صحية مرجعية في مراكش.",
      en: "Listed health professionals and companies in Marrakech.",
    },
    intro: {
      fr: "Identifiez des prestataires à Marrakech et poursuivez vers la page spécialisée adaptée à votre recherche.",
      ar: "حددوا مقدّمي خدمات في مراكش ثم انتقلوا إلى الصفحة المتخصصة المناسبة لبحثكم.",
      en: "Identify providers in Marrakech and continue to the specialized page that matches your search.",
    },
    eyebrow: {
      fr: "Santé à Marrakech",
      ar: "الصحة في مراكش",
      en: "Health in Marrakech",
    },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Marrakech",
      ar: "مهنيون ومؤسسات وخدمات صحية في مراكش",
      en: "Health professionals, companies, and services in Marrakech",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Marrakech | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في مراكش | دليل الصحة",
      en: "Health professionals and services in Marrakech | Annuaire Santé",
    },
    seoDescription: {
      fr: "Explorez les professionnels, entreprises et services de santé référencés à Marrakech.",
      ar: "استكشفوا المهنيين والمؤسسات والخدمات الصحية المرجعية في مراكش.",
      en: "Explore listed health professionals, companies, and services in Marrakech.",
    },
    contextKey: "professionalsAndCompanies",
    featured: false,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_agadir",
    slug: "agadir",
    name: { fr: "Agadir", ar: "أكادير", en: "Agadir" },
    region: { fr: "Souss-Massa", ar: "سوس-ماسة", en: "Souss-Massa" },
    image: {
      src: "/images/cities/agadir-city.jpg",
      alt: {
        fr: "Promenade côtière d’Agadir, immeubles blancs et océan Atlantique",
        ar: "كورنيش أكادير، مبانٍ بيضاء والمحيط الأطلسي",
        en: "Agadir seafront promenade, white buildings and the Atlantic Ocean",
      },
    },
    shortDescription: {
      fr: "Services et entreprises de santé référencés à Agadir.",
      ar: "خدمات ومؤسسات صحية مرجعية في أكادير.",
      en: "Listed health services and companies in Agadir.",
    },
    intro: {
      fr: "Consultez les prestataires référencés à Agadir, notamment pour l’accompagnement à domicile et les entreprises de santé.",
      ar: "اطّلعوا على المقدّمين المرجعيين في أكادير، خاصة للمرافقة المنزلية والمؤسسات الصحية.",
      en: "Browse listed providers in Agadir, including home support and health companies.",
    },
    eyebrow: {
      fr: "Santé à Agadir",
      ar: "الصحة في أكادير",
      en: "Health in Agadir",
    },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Agadir",
      ar: "مهنيون ومؤسسات وخدمات صحية في أكادير",
      en: "Health professionals, companies, and services in Agadir",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Agadir | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في أكادير | دليل الصحة",
      en: "Health professionals and services in Agadir | Annuaire Santé",
    },
    seoDescription: {
      fr: "Trouvez des professionnels, entreprises et services de santé référencés à Agadir.",
      ar: "اعثروا على مهنيين ومؤسسات وخدمات صحية مرجعية في أكادير.",
      en: "Find listed health professionals, companies, and services in Agadir.",
    },
    contextKey: "nearbyHealth",
    featured: false,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_tanger",
    slug: "tanger",
    name: { fr: "Tanger", ar: "طنجة", en: "Tangier" },
    region: {
      fr: "Tanger-Tétouan-Al Hoceïma",
      ar: "طنجة-تطوان-الحسيمة",
      en: "Tangier-Tetouan-Al Hoceima",
    },
    image: {
      src: "/images/cities/tanger-city.jpg",
      alt: {
        fr: "Toits blancs et bleus de la médina de Tanger, vue vers le détroit",
        ar: "أسطح بيضاء وزرقاء في مدينة طنجة القديمة، إطلالة نحو المضيق",
        en: "White and blue rooftops of the Tangier medina, looking toward the strait",
      },
    },
    shortDescription: {
      fr: "Explorez les pages santé disponibles pour Tanger.",
      ar: "استكشفوا صفحات الصحة المتاحة لطنجة.",
      en: "Explore the health pages available for Tangier.",
    },
    intro: {
      fr: "Utilisez les liens ci-dessous pour ouvrir les pages locales déjà publiées. Aucun prestataire supplémentaire n’est inventé.",
      ar: "استخدموا الروابط أدناه لفتح الصفحات المحلية المنشورة. لا تُختلق أي نتائج إضافية.",
      en: "Use the links below to open local pages that are already published. No extra providers are invented.",
    },
    eyebrow: {
      fr: "Santé à Tanger",
      ar: "الصحة في طنجة",
      en: "Health in Tangier",
    },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Tanger",
      ar: "مهنيون ومؤسسات وخدمات صحية في طنجة",
      en: "Health professionals, companies, and services in Tangier",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Tanger | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في طنجة | دليل الصحة",
      en: "Health professionals and services in Tangier | Annuaire Santé",
    },
    seoDescription: {
      fr: "Parcourez les pages de professionnels, entreprises et services de santé pour Tanger.",
      ar: "تصفّحوا صفحات المهنيين والمؤسسات والخدمات الصحية في طنجة.",
      en: "Browse health professional, company, and service pages for Tangier.",
    },
    contextKey: "professionalsAndCompanies",
    featured: false,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_fes",
    slug: "fes",
    name: { fr: "Fès", ar: "فاس", en: "Fez" },
    region: { fr: "Fès-Meknès", ar: "فاس-مكناس", en: "Fez-Meknes" },
    image: {
      src: "/images/cities/fes-city.jpg",
      alt: {
        fr: "Toits de la médina de Fès, texture urbaine beige et terracotta",
        ar: "أسطح مدينة فاس القديمة، نسيج حضري بيج وتراكوتا",
        en: "Rooftops of the Fez medina, beige and terracotta urban texture",
      },
    },
    shortDescription: {
      fr: "Accédez aux pages santé publiées pour Fès.",
      ar: "ادخلوا إلى صفحات الصحة المنشورة لفاس.",
      en: "Access the published health pages for Fez.",
    },
    intro: {
      fr: "Cette page aide à rejoindre les annuaires locaux déjà disponibles pour Fès, sans inventer de résultats.",
      ar: "تساعد هذه الصفحة على الوصول إلى الأدلة المحلية المتاحة لفاس دون اختلاق نتائج.",
      en: "This page helps you reach the local directories already available for Fez, without inventing results.",
    },
    eyebrow: { fr: "Santé à Fès", ar: "الصحة في فاس", en: "Health in Fez" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Fès",
      ar: "مهنيون ومؤسسات وخدمات صحية في فاس",
      en: "Health professionals, companies, and services in Fez",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Fès | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في فاس | دليل الصحة",
      en: "Health professionals and services in Fez | Annuaire Santé",
    },
    seoDescription: {
      fr: "Explorez les pages de professionnels, entreprises et services de santé pour Fès.",
      ar: "استكشفوا صفحات المهنيين والمؤسسات والخدمات الصحية في فاس.",
      en: "Explore health professional, company, and service pages for Fez.",
    },
    contextKey: "nearbyHealth",
    featured: false,
    listedOnHub: true,
    active: true,
  },
] as const satisfies readonly CityDirectoryDefinition[];

export const CITY_PAGE_HOME_CARE_SLUGS = [
  "infirmier-a-domicile",
  "kinesitherapie-a-domicile",
  "aide-personnes-agees",
  "accompagnement-post-operatoire",
] as const;

export const CITY_PAGE_EQUIPMENT_SLUGS = [
  "lit-medicalise",
  "fauteuil-roulant",
  "concentrateur-oxygene",
  "matelas-anti-escarres",
  "deambulateur",
] as const;

export function findCityDirectoryEntry(slug: string) {
  return CITY_DIRECTORY.find((city) => city.slug === slug && city.active);
}

export function localizeCityDirectoryEntry(
  city: CityDirectoryDefinition,
  locale: AppLocale,
) {
  return {
    ...city,
    name: city.name[locale],
    region: city.region[locale],
    image: {
      src: city.image.src,
      alt: city.image.alt[locale],
    },
    shortDescription: city.shortDescription[locale],
    intro: city.intro[locale],
    eyebrow: city.eyebrow[locale],
    h1: city.h1[locale],
    seoTitle: city.seoTitle[locale],
    seoDescription: city.seoDescription[locale],
  };
}

export function queryCityDirectoryPreview(
  locale: AppLocale,
  citySlug: string,
): CityDirectoryPreview {
  const professionals = queryProfessionalDirectory({
    locale,
    citySlug,
    filters: EMPTY_PROFESSIONAL_DIRECTORY_FILTERS,
    sort: "relevance",
    limit: 4,
  });
  const companies = queryCompanyDirectory({
    locale,
    filters: {
      ...EMPTY_COMPANY_DIRECTORY_FILTERS,
      city: citySlug,
    },
    sort: "relevance",
    limit: 4,
  });

  return {
    professionals: professionals.items,
    professionalTotal: professionals.total,
    companies: companies.items,
    companyTotal: companies.total,
    providerTotal: professionals.total + companies.total,
  };
}

export function getCityDirectoryIndexability(options: {
  kind: "hub" | "city";
  providerTotal: number;
}): CityDirectoryIndexability {
  if (options.kind === "hub") {
    return { status: "indexable", reason: "hub" };
  }

  const status = evaluateIndexability({
    resultCount: options.providerTotal,
    hasUniqueMetadata: true,
    hasLocalRelevance: true,
    hasUsefulContent: options.providerTotal > 0,
  });

  return {
    status,
    reason: status === "indexable" ? "quality-signals" : "thin-or-empty",
  };
}

export function listHubCities(locale: AppLocale) {
  return CITY_DIRECTORY.filter((city) => city.active && city.listedOnHub).map(
    (city) => localizeCityDirectoryEntry(city, locale),
  );
}

export function listRelatedCities(citySlug: string, locale: AppLocale) {
  return CITY_DIRECTORY.filter(
    (city) => city.active && city.listedOnHub && city.slug !== citySlug,
  )
    .slice(0, 4)
    .map((city) => localizeCityDirectoryEntry(city, locale));
}

export function listCitySpecialtyLinks(citySlug: string, locale: AppLocale) {
  return PROFESSIONAL_SPECIALTIES.filter((item) => item.popular).map((item) => ({
    slug: item.slug,
    name: item.name[locale],
    href: pathnames.specialtyCity(item.slug, citySlug) as `/${string}`,
  }));
}

export function listCityEquipmentLinks(citySlug: string, locale: AppLocale) {
  return CITY_PAGE_EQUIPMENT_SLUGS.flatMap((slug) => {
    const product = EQUIPMENT_TYPES.find((item) => item.slug === slug);
    if (!product) return [];

    return [
      {
        slug: product.slug,
        name: product.name[locale],
        href: pathnames.equipmentCity(product.slug, citySlug) as `/${string}`,
      },
    ];
  });
}

export function listCityHomeServiceLinks(citySlug: string, locale: AppLocale) {
  return CITY_PAGE_HOME_CARE_SLUGS.flatMap((slug) => {
    const service = HOME_CARE_SERVICES.find((item) => item.slug === slug);
    if (!service) return [];

    return [
      {
        slug: service.slug,
        name: service.name[locale],
        href: pathnames.homeCareServiceCity(
          service.slug,
          citySlug,
        ) as `/${string}`,
      },
    ];
  });
}

export const CITY_PAGE_GUIDES = [
  {
    slug: "comment-choisir-lit-medicalise",
    title: {
      fr: "Comment choisir un lit médicalisé ?",
      ar: "كيف تختارون سريراً طبياً؟",
      en: "How to choose a hospital bed?",
    },
    category: {
      fr: "Matériel médical",
      ar: "التجهيزات الطبية",
      en: "Medical Equipment",
    },
    excerpt: {
      fr: "Les principaux critères à vérifier avant l’achat ou la location d’un lit médicalisé.",
      ar: "المعايير الأساسية التي يجدر التحقق منها قبل شراء أو استئجار سرير طبي.",
      en: "The main criteria to check before buying or renting a hospital bed.",
    },
    readingTime: { fr: "6 min", ar: "6 دقائق", en: "6 min" },
    image: {
      src: "/images/guides/lit-medicalise.jpg",
      alt: {
        fr: "Lit médicalisé ajustable dans une chambre lumineuse, linge clair et lumière du jour",
        ar: "سرير طبي قابل للتعديل في غرفة مضيئة، أغطية فاتحة وضوء نهاري",
        en: "Adjustable hospital bed in a bright bedroom, light linens and daylight",
      },
    },
  },
] as const;

export function listCityGuides(locale: AppLocale): HomeGuide[] {
  return CITY_PAGE_GUIDES.flatMap((guide) => {
    if (!getPublishedArticleBySlug(guide.slug, locale)) return [];

    return [
      {
        slug: guide.slug,
        title: guide.title[locale],
        category: guide.category[locale],
        excerpt: guide.excerpt[locale],
        readingTime: guide.readingTime[locale],
        href: pathnames.guide(guide.slug),
        image: {
          src: guide.image.src,
          alt: guide.image.alt[locale],
        },
      },
    ];
  });
}

export function cityProfessionalsDirectoryHref(citySlug: string) {
  return `${pathnames.professionalsHub}?city=${citySlug}` as `/${string}`;
}

export function cityCompaniesDirectoryHref(citySlug: string) {
  return `${pathnames.companiesHub}?city=${citySlug}` as `/${string}`;
}

export function listCityDiscoveryOptions(
  locale: AppLocale,
  labels: { equipmentHub: string },
): { id: string; name: string }[] {
  return CITY_DISCOVERY_INTENTS.flatMap((intent): { id: string; name: string }[] => {
    if (intent.kind === "specialty" && intent.slug) {
      const specialty = PROFESSIONAL_SPECIALTIES.find(
        (item) => item.slug === intent.slug,
      );
      return specialty
        ? [{ id: intent.id, name: specialty.name[locale] }]
        : [];
    }

    if (intent.kind === "home-care" && intent.slug) {
      const service = HOME_CARE_SERVICES.find(
        (item) => item.slug === intent.slug,
      );
      return service ? [{ id: intent.id, name: service.name[locale] }] : [];
    }

    if (intent.kind === "equipment" && intent.slug) {
      const product = EQUIPMENT_TYPES.find((item) => item.slug === intent.slug);
      return product ? [{ id: intent.id, name: product.name[locale] }] : [];
    }

    if (intent.kind === "equipment-hub") {
      return [{ id: intent.id, name: labels.equipmentHub }];
    }

    return [];
  });
}

export function assertCitySlugAlignment() {
  const slugs = new Set(CITY_DIRECTORY.map((city) => city.slug));
  const professionalSlugs = PROFESSIONAL_CITIES.map((city) => city.slug);
  const companySlugs = COMPANY_CITIES.map((city) => city.slug);

  return (
    professionalSlugs.every((slug) => slugs.has(slug)) &&
    companySlugs.every((slug) => slugs.has(slug))
  );
}
