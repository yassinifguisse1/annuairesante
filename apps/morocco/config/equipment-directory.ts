import { evaluateIndexability } from "@annuaire-sante/seo/indexability";

import { toCompanyDirectoryItem } from "./company-directory.ts";
import { listCompanyProfiles } from "./companies.ts";
import { isCompanyPubliclyVerified } from "../domain/company.ts";
import {
  EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
  type EquipmentCityDefinition,
  type EquipmentDirectoryIndexability,
  type EquipmentDirectoryItem,
  type EquipmentDirectoryQuery,
  type EquipmentDirectoryResult,
  type EquipmentTypeDefinition,
} from "../domain/equipment-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";
import { pathnames } from "../routing/pathnames.ts";

export const EQUIPMENT_TYPES = [
  {
    slug: "lit-medicalise",
    name: { fr: "Lit médicalisé", ar: "سرير طبي", en: "Hospital Bed" },
    intro: {
      fr: "Comparez des entreprises qui vendent ou louent des lits médicalisés, avec livraison et installation selon les prestataires.",
      ar: "قارن مؤسسات تبيع أو تؤجر أسرّة طبية، مع توصيل وتركيب حسب كل مقدّم خدمة.",
      en: "Compare companies that sell or rent hospital beds, with delivery and installation depending on the provider.",
    },
    group: "rest",
    relatedSlugs: ["matelas-anti-escarres", "leve-personne", "fauteuil-roulant"],
    popular: true,
    guideSlug: "comment-choisir-lit-medicalise",
  },
  {
    slug: "fauteuil-roulant",
    name: { fr: "Fauteuil roulant", ar: "كرسي متحرك", en: "Wheelchair" },
    intro: {
      fr: "Trouvez des entreprises proposant des fauteuils roulants en vente ou en location, avec livraison selon les zones couvertes.",
      ar: "اعثر على مؤسسات تعرض كراسي متحركة للبيع أو التأجير، مع توصيل حسب المناطق المغطاة.",
      en: "Find companies offering wheelchairs for sale or rental, with delivery according to the areas they cover.",
    },
    group: "mobility",
    relatedSlugs: ["deambulateur", "bequilles-cannes", "lit-medicalise"],
    popular: true,
  },
  {
    slug: "deambulateur",
    name: { fr: "Déambulateur", ar: "مشّاية", en: "Walker" },
    intro: {
      fr: "Repérez des prestataires qui fournissent des déambulateurs et d’autres aides à la marche, en vente ou en location.",
      ar: "حدد مقدّمي خدمات يوفّرون مشّايات ووسائل مساعدة على المشي، للبيع أو التأجير.",
      en: "Identify providers that supply walkers and other walking aids, for sale or rental.",
    },
    group: "mobility",
    relatedSlugs: [
      "fauteuil-roulant",
      "bequilles-cannes",
      "materiel-reeducation",
    ],
    popular: true,
  },
  {
    slug: "bequilles-cannes",
    name: {
      fr: "Béquilles & cannes",
      ar: "عكازات وعصي",
      en: "Crutches & Canes",
    },
    intro: {
      fr: "Consultez des entreprises qui proposent béquilles et cannes pour la mobilité quotidienne.",
      ar: "اطّلع على مؤسسات تعرض عكازات وعصي للحركة اليومية.",
      en: "Browse companies that offer crutches and canes for everyday mobility.",
    },
    group: "mobility",
    relatedSlugs: ["deambulateur", "fauteuil-roulant"],
    popular: false,
  },
  {
    slug: "matelas-anti-escarres",
    name: {
      fr: "Matelas anti-escarres",
      ar: "فرش مضاد للتقرحات",
      en: "Pressure Relief Mattress",
    },
    intro: {
      fr: "Trouvez des entreprises qui fournissent des matelas anti-escarres, souvent associés à un lit médicalisé.",
      ar: "اعثر على مؤسسات توفّر فرشًا مضادة للتقرحات، غالبًا مع سرير طبي.",
      en: "Find companies that supply pressure relief mattresses, often alongside a hospital bed.",
    },
    group: "rest",
    relatedSlugs: ["lit-medicalise", "leve-personne"],
    popular: true,
  },
  {
    slug: "leve-personne",
    name: { fr: "Lève-personne", ar: "رافعة أشخاص", en: "Patient Lift" },
    intro: {
      fr: "Comparez des prestataires qui vendent ou louent des lève-personnes, avec installation lorsque le service est proposé.",
      ar: "قارن مقدّمي خدمات يبيعون أو يؤجرون رافعات أشخاص، مع تركيب عند توفر الخدمة.",
      en: "Compare providers that sell or rent patient lifts, with installation when the service is offered.",
    },
    group: "rest",
    relatedSlugs: ["lit-medicalise", "matelas-anti-escarres"],
    popular: false,
  },
  {
    slug: "concentrateur-oxygene",
    name: {
      fr: "Concentrateur d’oxygène",
      ar: "مكثّف أكسجين",
      en: "Oxygen Concentrator",
    },
    intro: {
      fr: "Découvrez des entreprises spécialisées dans les concentrateurs d’oxygène, en vente ou en location, avec livraison et suivi technique.",
      ar: "اكتشف مؤسسات متخصصة في مكثّفات الأكسجين بيعًا أو تأجيرًا، مع توصيل ومتابعة تقنية.",
      en: "Discover companies specialized in oxygen concentrators, for sale or rental, with delivery and technical follow-up.",
    },
    group: "respiratory",
    relatedSlugs: ["bouteille-oxygene", "oxymetre", "nebuliseur"],
    popular: true,
  },
  {
    slug: "bouteille-oxygene",
    name: {
      fr: "Bouteille d’oxygène",
      ar: "قارورة أكسجين",
      en: "Oxygen Cylinder",
    },
    intro: {
      fr: "Repérez des prestataires qui fournissent des bouteilles d’oxygène pour le domicile ou les déplacements.",
      ar: "حدد مقدّمي خدمات يوفّرون قوارير أكسجين للمنزل أو التنقل.",
      en: "Identify providers that supply oxygen cylinders for home use or travel.",
    },
    group: "respiratory",
    relatedSlugs: ["concentrateur-oxygene", "oxymetre"],
    popular: false,
  },
  {
    slug: "cpap",
    name: { fr: "CPAP", ar: "جهاز ضغط هوائي إيجابي مستمر (CPAP)", en: "CPAP" },
    intro: {
      fr: "Trouvez des entreprises qui proposent des appareils CPAP, avec livraison et maintenance selon les prestataires.",
      ar: "اعثر على مؤسسات تعرض أجهزة CPAP، مع توصيل وصيانة حسب كل مقدّم خدمة.",
      en: "Find companies that offer CPAP devices, with delivery and maintenance depending on the provider.",
    },
    group: "respiratory",
    relatedSlugs: ["bipap", "concentrateur-oxygene", "oxymetre"],
    popular: false,
  },
  {
    slug: "bipap",
    name: { fr: "BIPAP", ar: "جهاز ضغط هوائي ثنائي المستوى (BIPAP)", en: "BiPAP" },
    intro: {
      fr: "Consultez des prestataires qui fournissent des appareils BIPAP, en vente ou en location.",
      ar: "اطّلع على مقدّمي خدمات يوفّرون أجهزة BIPAP بيعًا أو تأجيرًا.",
      en: "Browse providers that supply BiPAP devices, for sale or rental.",
    },
    group: "respiratory",
    relatedSlugs: ["cpap", "concentrateur-oxygene"],
    popular: false,
  },
  {
    slug: "nebuliseur",
    name: { fr: "Nébuliseur", ar: "جهاز رذاذ", en: "Nebulizer" },
    intro: {
      fr: "Comparez des entreprises qui proposent des nébuliseurs pour le suivi respiratoire à domicile.",
      ar: "قارن مؤسسات تعرض أجهزة رذاذ للمتابعة التنفسية في المنزل.",
      en: "Compare companies that offer nebulizers for respiratory follow-up at home.",
    },
    group: "respiratory",
    relatedSlugs: ["oxymetre", "concentrateur-oxygene"],
    popular: false,
  },
  {
    slug: "oxymetre",
    name: { fr: "Oxymètre", ar: "مقياس أكسجين", en: "Pulse Oximeter" },
    intro: {
      fr: "Repérez des entreprises qui vendent des oxymètres et d’autres accessoires de suivi respiratoire.",
      ar: "حدد مؤسسات تبيع مقاييس أكسجين وإكسسوارات متابعة تنفسية أخرى.",
      en: "Identify companies that sell pulse oximeters and other respiratory monitoring accessories.",
    },
    group: "respiratory",
    relatedSlugs: ["concentrateur-oxygene", "nebuliseur"],
    popular: false,
  },
  {
    slug: "mobilier-medical",
    name: { fr: "Mobilier médical", ar: "أثاث طبي", en: "Medical Furniture" },
    intro: {
      fr: "Trouvez des entreprises qui fournissent du mobilier médical pour le domicile ou les établissements.",
      ar: "اعثر على مؤسسات توفّر أثاثًا طبيًا للمنزل أو للمؤسسات.",
      en: "Find companies that supply medical furniture for the home or for facilities.",
    },
    group: "facility",
    relatedSlugs: ["lit-medicalise", "materiel-reeducation"],
    popular: false,
  },
  {
    slug: "materiel-reeducation",
    name: {
      fr: "Matériel de rééducation",
      ar: "تجهيزات إعادة التأهيل",
      en: "Rehabilitation Equipment",
    },
    intro: {
      fr: "Consultez des prestataires qui proposent du matériel de rééducation et des aides à la mobilité.",
      ar: "اطّلع على مقدّمي خدمات يعرضون تجهيزات إعادة التأهيل ووسائل مساعدة على الحركة.",
      en: "Browse providers that offer rehabilitation equipment and mobility aids.",
    },
    group: "facility",
    relatedSlugs: ["deambulateur", "fauteuil-roulant", "mobilier-medical"],
    popular: false,
  },
] as const satisfies readonly EquipmentTypeDefinition[];

export const EQUIPMENT_CITIES = [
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
    popular: false,
  },
  { slug: "fes", name: { fr: "Fès", ar: "فاس", en: "Fez" }, popular: false },
] as const satisfies readonly EquipmentCityDefinition[];

function encodeCursor(offset: number): string {
  return `equipment_${offset.toString(36)}`;
}

function decodeCursor(cursor: string | undefined): number {
  if (!cursor?.startsWith("equipment_")) {
    return 0;
  }

  const offset = Number.parseInt(cursor.slice("equipment_".length), 36);
  return Number.isSafeInteger(offset) && offset >= 0 ? offset : 0;
}

function offersEquipment(
  slugs: readonly string[],
  productSlug: string | undefined,
): boolean {
  if (!productSlug) {
    return slugs.length > 0;
  }

  return slugs.includes(productSlug);
}

export function queryEquipmentDirectory(
  query: EquipmentDirectoryQuery,
): EquipmentDirectoryResult {
  const filtered: EquipmentDirectoryItem[] = [];

  for (const company of listCompanyProfiles()) {
    if (!offersEquipment(company.equipmentSlugs, query.productSlug)) {
      continue;
    }

    if (query.citySlug && company.citySlug !== query.citySlug) {
      continue;
    }

    if (
      (query.filters.verified &&
        !isCompanyPubliclyVerified(company.verificationStatus)) ||
      (query.filters.sale && !company.saleAvailable) ||
      (query.filters.rental && !company.rentalAvailable) ||
      (query.filters.delivery && !company.deliveryAvailable) ||
      (query.filters.installation && !company.installationAvailable) ||
      (query.filters.maintenance && !company.maintenanceAvailable)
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

export function findEquipmentType(slug: string) {
  return EQUIPMENT_TYPES.find((item) => item.slug === slug);
}

export function findEquipmentCity(slug: string) {
  return EQUIPMENT_CITIES.find((item) => item.slug === slug);
}

export function getEquipmentDirectoryIndexability(options: {
  kind: "hub" | "product" | "product-city";
  resultCount: number;
  explicitStatus?: EquipmentDirectoryIndexability["status"];
}): EquipmentDirectoryIndexability {
  if (options.explicitStatus) {
    return {
      status: options.explicitStatus,
      reason:
        options.explicitStatus === "indexable"
          ? "quality-signals"
          : "thin-or-empty",
    };
  }

  if (options.kind === "hub") {
    return { status: "indexable", reason: "hub" };
  }

  if (options.kind === "product" && options.resultCount > 0) {
    return { status: "indexable", reason: "populated-product" };
  }

  const status = evaluateIndexability({
    resultCount: options.resultCount,
    hasUniqueMetadata: true,
    hasLocalRelevance: options.kind === "product-city",
    hasUsefulContent: options.resultCount > 0,
  });

  return {
    status,
    reason: status === "indexable" ? "quality-signals" : "thin-or-empty",
  };
}

export function localizeEquipmentType(
  equipment: EquipmentTypeDefinition,
  locale: AppLocale,
) {
  return {
    ...equipment,
    name: equipment.name[locale],
    intro: equipment.intro[locale],
  };
}

export function localizeEquipmentCity(
  city: EquipmentCityDefinition,
  locale: AppLocale,
) {
  return {
    ...city,
    name: city.name[locale],
  };
}

export function listRelatedEquipment(
  productSlug: string,
  locale: AppLocale,
): readonly { slug: string; name: string; href: `/${string}` }[] {
  const current = findEquipmentType(productSlug);
  if (!current) return [];

  return current.relatedSlugs.flatMap((slug) => {
    const related = findEquipmentType(slug);
    if (!related) return [];

    return [
      {
        slug: related.slug,
        name: related.name[locale],
        href: pathnames.equipment(related.slug) as `/${string}`,
      },
    ];
  });
}

export function listPopularCityLinks(
  productSlug: string,
  locale: AppLocale,
): readonly { slug: string; name: string; href: `/${string}` }[] {
  return EQUIPMENT_CITIES.filter((city) => city.popular).flatMap((city) => {
    const resultCount = queryEquipmentDirectory({
      locale,
      productSlug,
      citySlug: city.slug,
      filters: EMPTY_EQUIPMENT_DIRECTORY_FILTERS,
      sort: "relevance",
      limit: 1,
    }).total;

    if (resultCount === 0) {
      return [];
    }

    return [
      {
        slug: city.slug,
        name: city.name[locale],
        href: pathnames.equipmentCity(productSlug, city.slug) as `/${string}`,
      },
    ];
  });
}
