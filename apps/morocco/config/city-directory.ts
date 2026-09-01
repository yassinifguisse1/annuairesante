import { evaluateIndexability } from "@annuaire-sante/seo/indexability";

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
    name: { fr: "Casablanca", ar: "الدار البيضاء" },
    region: { fr: "Casablanca-Settat", ar: "الدار البيضاء-سطات" },
    image: {
      src: "/images/cities/casablanca-city.jpg",
      alt: {
        fr: "Avenue du centre-ville de Casablanca, façades Art Déco et circulation quotidienne",
        ar: "شارع وسط مدينة الدار البيضاء، واجهات آرت ديكو وحركة يومية",
      },
    },
    shortDescription: {
      fr: "Professionnels, entreprises et services de santé référencés à Casablanca.",
      ar: "مهنيون ومؤسسات وخدمات صحية مرجعية في الدار البيضاء.",
    },
    intro: {
      fr: "Comparez des professionnels, des entreprises et des services à domicile référencés à Casablanca, puis ouvrez la page canonique qui correspond à votre besoin.",
      ar: "قارنوا مهنيين ومؤسسات وخدمات منزلية مرجعية في الدار البيضاء، ثم افتحوا الصفحة الأساسية التي تناسب حاجتكم.",
    },
    eyebrow: { fr: "Santé à Casablanca", ar: "الصحة في الدار البيضاء" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Casablanca",
      ar: "مهنيون ومؤسسات وخدمات صحية في الدار البيضاء",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Casablanca | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في الدار البيضاء | دليل الصحة",
    },
    seoDescription: {
      fr: "Explorez les professionnels, entreprises, services à domicile et le matériel médical référencés à Casablanca.",
      ar: "استكشفوا المهنيين والمؤسسات والخدمات المنزلية والتجهيزات الطبية المرجعية في الدار البيضاء.",
    },
    contextKey: "professionalsAndCompanies",
    featured: true,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_rabat",
    slug: "rabat",
    name: { fr: "Rabat", ar: "الرباط" },
    region: { fr: "Rabat-Salé-Kénitra", ar: "الرباط-سلا-القنيطرة" },
    image: {
      src: "/images/cities/rabat-city.jpg",
      alt: {
        fr: "Berges du Bouregreg à Rabat, maisons blanches et remparts ocre",
        ar: "ضفاف أبي رقراق في الرباط، منازل بيضاء وأسوار بلون المغرة",
      },
    },
    shortDescription: {
      fr: "Repérez des prestataires de santé référencés à Rabat.",
      ar: "حددوا مقدّمي خدمات صحية مرجعيين في الرباط.",
    },
    intro: {
      fr: "Parcourez les profils et les pages locales disponibles à Rabat. Les disponibilités se confirment auprès de chaque prestataire.",
      ar: "تصفّحوا الملفات والصفحات المحلية المتاحة في الرباط. يُؤكَّد التوفر مع كل مقدّم خدمة.",
    },
    eyebrow: { fr: "Santé à Rabat", ar: "الصحة في الرباط" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Rabat",
      ar: "مهنيون ومؤسسات وخدمات صحية في الرباط",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Rabat | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في الرباط | دليل الصحة",
    },
    seoDescription: {
      fr: "Découvrez les professionnels, entreprises et services de santé référencés à Rabat.",
      ar: "اكتشفوا المهنيين والمؤسسات والخدمات الصحية المرجعية في الرباط.",
    },
    contextKey: "nearbyHealth",
    featured: true,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_marrakech",
    slug: "marrakech",
    name: { fr: "Marrakech", ar: "مراكش" },
    region: { fr: "Marrakech-Safi", ar: "مراكش-آسفي" },
    image: {
      src: "/images/cities/marrakech-city.jpg",
      alt: {
        fr: "Ruelle ocre de la médina de Marrakech, portes en bois et vie quotidienne",
        ar: "زقاق بلون المغرة في مدينة مراكش القديمة، أبواب خشبية وحياة يومية",
      },
    },
    shortDescription: {
      fr: "Professionnels et entreprises de santé référencés à Marrakech.",
      ar: "مهنيون ومؤسسات صحية مرجعية في مراكش.",
    },
    intro: {
      fr: "Identifiez des prestataires à Marrakech et poursuivez vers la page spécialisée adaptée à votre recherche.",
      ar: "حددوا مقدّمي خدمات في مراكش ثم انتقلوا إلى الصفحة المتخصصة المناسبة لبحثكم.",
    },
    eyebrow: { fr: "Santé à Marrakech", ar: "الصحة في مراكش" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Marrakech",
      ar: "مهنيون ومؤسسات وخدمات صحية في مراكش",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Marrakech | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في مراكش | دليل الصحة",
    },
    seoDescription: {
      fr: "Explorez les professionnels, entreprises et services de santé référencés à Marrakech.",
      ar: "استكشفوا المهنيين والمؤسسات والخدمات الصحية المرجعية في مراكش.",
    },
    contextKey: "professionalsAndCompanies",
    featured: false,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_agadir",
    slug: "agadir",
    name: { fr: "Agadir", ar: "أكادير" },
    region: { fr: "Souss-Massa", ar: "سوس-ماسة" },
    image: {
      src: "/images/cities/agadir-city.jpg",
      alt: {
        fr: "Promenade côtière d’Agadir, immeubles blancs et océan Atlantique",
        ar: "كورنيش أكادير، مبانٍ بيضاء والمحيط الأطلسي",
      },
    },
    shortDescription: {
      fr: "Services et entreprises de santé référencés à Agadir.",
      ar: "خدمات ومؤسسات صحية مرجعية في أكادير.",
    },
    intro: {
      fr: "Consultez les prestataires référencés à Agadir, notamment pour l’accompagnement à domicile et les entreprises de santé.",
      ar: "اطّلعوا على المقدّمين المرجعيين في أكادير، خاصة للمرافقة المنزلية والمؤسسات الصحية.",
    },
    eyebrow: { fr: "Santé à Agadir", ar: "الصحة في أكادير" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Agadir",
      ar: "مهنيون ومؤسسات وخدمات صحية في أكادير",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Agadir | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في أكادير | دليل الصحة",
    },
    seoDescription: {
      fr: "Trouvez des professionnels, entreprises et services de santé référencés à Agadir.",
      ar: "اعثروا على مهنيين ومؤسسات وخدمات صحية مرجعية في أكادير.",
    },
    contextKey: "nearbyHealth",
    featured: false,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_tanger",
    slug: "tanger",
    name: { fr: "Tanger", ar: "طنجة" },
    region: {
      fr: "Tanger-Tétouan-Al Hoceïma",
      ar: "طنجة-تطوان-الحسيمة",
    },
    image: {
      src: "/images/cities/tanger-city.jpg",
      alt: {
        fr: "Toits blancs et bleus de la médina de Tanger, vue vers le détroit",
        ar: "أسطح بيضاء وزرقاء في مدينة طنجة القديمة، إطلالة نحو المضيق",
      },
    },
    shortDescription: {
      fr: "Explorez les pages santé disponibles pour Tanger.",
      ar: "استكشفوا صفحات الصحة المتاحة لطنجة.",
    },
    intro: {
      fr: "Utilisez les liens ci-dessous pour ouvrir les pages locales déjà publiées. Aucun prestataire supplémentaire n’est inventé.",
      ar: "استخدموا الروابط أدناه لفتح الصفحات المحلية المنشورة. لا تُختلق أي نتائج إضافية.",
    },
    eyebrow: { fr: "Santé à Tanger", ar: "الصحة في طنجة" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Tanger",
      ar: "مهنيون ومؤسسات وخدمات صحية في طنجة",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Tanger | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في طنجة | دليل الصحة",
    },
    seoDescription: {
      fr: "Parcourez les pages de professionnels, entreprises et services de santé pour Tanger.",
      ar: "تصفّحوا صفحات المهنيين والمؤسسات والخدمات الصحية في طنجة.",
    },
    contextKey: "professionalsAndCompanies",
    featured: false,
    listedOnHub: true,
    active: true,
  },
  {
    id: "city_fes",
    slug: "fes",
    name: { fr: "Fès", ar: "فاس" },
    region: { fr: "Fès-Meknès", ar: "فاس-مكناس" },
    image: {
      src: "/images/cities/fes-city.jpg",
      alt: {
        fr: "Toits de la médina de Fès, texture urbaine beige et terracotta",
        ar: "أسطح مدينة فاس القديمة، نسيج حضري بيج وتراكوتا",
      },
    },
    shortDescription: {
      fr: "Accédez aux pages santé publiées pour Fès.",
      ar: "ادخلوا إلى صفحات الصحة المنشورة لفاس.",
    },
    intro: {
      fr: "Cette page aide à rejoindre les annuaires locaux déjà disponibles pour Fès, sans inventer de résultats.",
      ar: "تساعد هذه الصفحة على الوصول إلى الأدلة المحلية المتاحة لفاس دون اختلاق نتائج.",
    },
    eyebrow: { fr: "Santé à Fès", ar: "الصحة في فاس" },
    h1: {
      fr: "Professionnels, entreprises et services de santé à Fès",
      ar: "مهنيون ومؤسسات وخدمات صحية في فاس",
    },
    seoTitle: {
      fr: "Professionnels et services de santé à Fès | Annuaire Santé",
      ar: "مهنيون وخدمات صحية في فاس | دليل الصحة",
    },
    seoDescription: {
      fr: "Explorez les pages de professionnels, entreprises et services de santé pour Fès.",
      ar: "استكشفوا صفحات المهنيين والمؤسسات والخدمات الصحية في فاس.",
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
    },
    category: { fr: "Matériel médical", ar: "التجهيزات الطبية" },
    excerpt: {
      fr: "Les principaux critères à vérifier avant l’achat ou la location d’un lit médicalisé.",
      ar: "المعايير الأساسية التي يجدر التحقق منها قبل شراء أو استئجار سرير طبي.",
    },
    readingTime: { fr: "6 min", ar: "6 دقائق" },
    image: {
      src: "/images/guides/lit-medicalise.jpg",
      alt: {
        fr: "Lit médicalisé ajustable dans une chambre lumineuse, linge clair et lumière du jour",
        ar: "سرير طبي قابل للتعديل في غرفة مضيئة، أغطية فاتحة وضوء نهاري",
      },
    },
  },
] as const;

export function listCityGuides(locale: AppLocale): HomeGuide[] {
  return CITY_PAGE_GUIDES.map((guide) => ({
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
  }));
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
