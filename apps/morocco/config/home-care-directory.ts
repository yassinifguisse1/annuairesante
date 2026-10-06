import { evaluateIndexability } from "@annuaire-sante/seo/indexability";

import { toCompanyDirectoryItem } from "./company-directory.ts";
import { listCompanyProfiles } from "./companies.ts";
import { toProfessionalDirectoryItem } from "./professional-directory.ts";
import { listProfessionalProfiles } from "./professionals.ts";
import { isCompanyPubliclyVerified } from "../domain/company.ts";
import { isPubliclyVerified } from "../domain/professional.ts";
import {
  EMPTY_HOME_CARE_DIRECTORY_FILTERS,
  type HomeCareCityDefinition,
  type HomeCareDirectoryIndexability,
  type HomeCareDirectoryQuery,
  type HomeCareDirectoryResult,
  type HomeCareProviderResult,
  type HomeCareServiceDefinition,
} from "../domain/home-care-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";
import { pathnames } from "../routing/pathnames.ts";

/**
 * Taxonomy decision (do not add competing SEO pages for the same intent):
 * - "Soins infirmiers à domicile" is a group label, not a route. Canonical
 *   nursing-at-home intent is `infirmier-a-domicile`.
 * - "Garde et accompagnement à domicile" is related copy, not a route.
 *   Intent is covered by `auxiliaire-de-vie` and `aide-personnes-agees`.
 * - "Prélèvements à domicile" is not a page yet: no distinct fixture set.
 * Specialty pages (`/professionnels-de-sante/infirmier`) list professionals
 * by occupation. Home-service pages list mixed providers for a home-delivered
 * need, with different copy, filters, and result logic.
 *
 * Future Convex access patterns (do not table-scan):
 * - providers by service
 * - providers by service + city
 * - providers by service + city + provider type
 * - providers by verification
 * Indexes should be maintained per provider kind, then merged by cursor.
 */

export const HOME_CARE_SERVICES = [
  {
    slug: "infirmier-a-domicile",
    name: { fr: "Infirmier à domicile", ar: "ممرض في المنزل" },
    pluralName: { fr: "Infirmiers à domicile", ar: "ممرضون في المنزل" },
    h1: { fr: "Infirmiers à domicile au Maroc", ar: "ممرضون منزليون في المغرب" },
    h1City: {
      fr: "Infirmiers à domicile à {city}",
      ar: "ممرضون منزليون في {city}",
    },
    intro: {
      fr: "Trouvez des infirmiers et des organisations qui interviennent à domicile pour des soins prescrits, des pansements et un suivi, partout au Maroc.",
      ar: "اعثروا على ممرضين ومؤسسات تتدخل في المنزل للرعاية الموصوفة والضمادات والمتابعة في أنحاء المغرب.",
    },
    introCity: {
      fr: "Comparez des infirmiers et des organisations qui proposent des soins à domicile à {city}. Vérifiez la zone d’intervention sur chaque profil.",
      ar: "قارنوا ممرضين ومؤسسات يقدّمون رعاية منزلية في {city}. تحققوا من منطقة التدخل في كل ملف.",
    },
    seoTitle: {
      fr: "Infirmiers à domicile au Maroc | Annuaire Santé",
      ar: "ممرضون منزليون في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Infirmiers et organisations de soins à domicile au Maroc. Comparez les services et contactez le prestataire directement.",
      ar: "ممرضون ومؤسسات رعاية منزلية في المغرب. قارنوا الخدمات وتواصلوا مع مقدّم الخدمة مباشرة.",
    },
    seoTitleCity: {
      fr: "Infirmiers à domicile à {city} | Annuaire Santé",
      ar: "ممرضون منزليون في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Infirmiers et organisations de soins à domicile à {city}. Consultez les profils référencés sur Annuaire Santé.",
      ar: "ممرضون ومؤسسات رعاية منزلية في {city}. اطّلعوا على الملفات المرجعية في دليل الصحة.",
    },
    group: "care",
    relatedSlugs: [
      "accompagnement-post-operatoire",
      "assistance-malades",
      "aide-personnes-agees",
    ],
    popular: true,
  },
  {
    slug: "kinesitherapie-a-domicile",
    name: { fr: "Kinésithérapie à domicile", ar: "علاج طبيعي منزلي" },
    pluralName: {
      fr: "Kinésithérapeutes à domicile",
      ar: "أخصائيو علاج طبيعي منزليون",
    },
    h1: {
      fr: "Kinésithérapie à domicile au Maroc",
      ar: "علاج طبيعي منزلي في المغرب",
    },
    h1City: {
      fr: "Kinésithérapie à domicile à {city}",
      ar: "علاج طبيعي منزلي في {city}",
    },
    intro: {
      fr: "Repérez des kinésithérapeutes et des organisations qui proposent des séances de rééducation à domicile.",
      ar: "حددوا أخصائيي علاج طبيعي ومؤسسات تقدّم جلسات إعادة تأهيل في المنزل.",
    },
    introCity: {
      fr: "Séances de kinésithérapie à domicile à {city}. Les modalités se confirment auprès de chaque prestataire.",
      ar: "جلسات علاج طبيعي منزلية في {city}. تُؤكَّد التفاصيل مع كل مقدّم خدمة.",
    },
    seoTitle: {
      fr: "Kinésithérapie à domicile au Maroc | Annuaire Santé",
      ar: "علاج طبيعي منزلي في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Kinésithérapeutes et organisations de rééducation à domicile au Maroc, sur Annuaire Santé.",
      ar: "أخصائيو علاج طبيعي ومؤسسات إعادة تأهيل منزلية في المغرب على دليل الصحة.",
    },
    seoTitleCity: {
      fr: "Kinésithérapie à domicile à {city} | Annuaire Santé",
      ar: "علاج طبيعي منزلي في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Kinésithérapie à domicile à {city}. Comparez les profils référencés sur Annuaire Santé.",
      ar: "علاج طبيعي منزلي في {city}. قارنوا الملفات المرجعية على دليل الصحة.",
    },
    group: "rehab",
    relatedSlugs: ["reeducation-a-domicile", "accompagnement-post-operatoire"],
    popular: true,
  },
  {
    slug: "reeducation-a-domicile",
    name: { fr: "Rééducation à domicile", ar: "إعادة تأهيل منزلية" },
    pluralName: {
      fr: "Prestataires de rééducation à domicile",
      ar: "مقدّمو إعادة التأهيل المنزلية",
    },
    h1: {
      fr: "Rééducation à domicile au Maroc",
      ar: "إعادة تأهيل منزلية في المغرب",
    },
    h1City: {
      fr: "Rééducation à domicile à {city}",
      ar: "إعادة تأهيل منزلية في {city}",
    },
    intro: {
      fr: "Trouvez des prestataires qui accompagnent la récupération fonctionnelle à domicile, au-delà d’une seule profession.",
      ar: "اعثروا على مقدّمي خدمات يرافقون الاستعادة الوظيفية في المنزل، بما يتجاوز مهنة واحدة.",
    },
    introCity: {
      fr: "Rééducation à domicile à {city} : comparez les prestataires qui se déplacent dans cette ville.",
      ar: "إعادة تأهيل منزلية في {city}: قارنوا مقدّمي الخدمات الذين ينتقلون في هذه المدينة.",
    },
    seoTitle: {
      fr: "Rééducation à domicile au Maroc | Annuaire Santé",
      ar: "إعادة تأهيل منزلية في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Prestataires de rééducation à domicile au Maroc. Comparez les services et les zones d’intervention.",
      ar: "مقدّمو إعادة التأهيل المنزلية في المغرب. قارنوا الخدمات ومناطق التدخل.",
    },
    seoTitleCity: {
      fr: "Rééducation à domicile à {city} | Annuaire Santé",
      ar: "إعادة تأهيل منزلية في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Rééducation à domicile à {city}, sur Annuaire Santé Maroc.",
      ar: "إعادة تأهيل منزلية في {city} على دليل الصحة المغرب.",
    },
    group: "rehab",
    relatedSlugs: ["kinesitherapie-a-domicile", "aide-personnes-agees"],
    popular: true,
  },
  {
    slug: "aide-personnes-agees",
    name: { fr: "Aide aux personnes âgées", ar: "مساعدة كبار السن" },
    pluralName: {
      fr: "Prestataires d’aide aux personnes âgées",
      ar: "مقدّمو مساعدة كبار السن",
    },
    h1: {
      fr: "Aide aux personnes âgées au Maroc",
      ar: "مساعدة كبار السن في المغرب",
    },
    h1City: {
      fr: "Aide aux personnes âgées à {city}",
      ar: "مساعدة كبار السن في {city}",
    },
    intro: {
      fr: "Comparez des professionnels et des organisations qui accompagnent les personnes âgées à domicile.",
      ar: "قارنوا مهنيين ومؤسسات يرافقون كبار السن في المنزل.",
    },
    introCity: {
      fr: "Aide aux personnes âgées à {city}. Vérifiez les services proposés et la zone couverte sur chaque profil.",
      ar: "مساعدة كبار السن في {city}. تحققوا من الخدمات ومنطقة التغطية في كل ملف.",
    },
    seoTitle: {
      fr: "Aide aux personnes âgées au Maroc | Annuaire Santé",
      ar: "مساعدة كبار السن في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Aide aux personnes âgées à domicile au Maroc. Professionnels et organisations référencés sur Annuaire Santé.",
      ar: "مساعدة كبار السن في المنزل بالمغرب. مهنيون ومؤسسات مرجعية على دليل الصحة.",
    },
    seoTitleCity: {
      fr: "Aide aux personnes âgées à {city} | Annuaire Santé",
      ar: "مساعدة كبار السن في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Aide aux personnes âgées à {city}. Consultez les prestataires référencés.",
      ar: "مساعدة كبار السن في {city}. اطّلعوا على المقدّمين المرجعيين.",
    },
    group: "assistance",
    relatedSlugs: [
      "auxiliaire-de-vie",
      "assistance-malades",
      "infirmier-a-domicile",
    ],
    popular: true,
  },
  {
    slug: "assistance-malades",
    name: { fr: "Assistance aux malades", ar: "مساعدة المرضى" },
    pluralName: {
      fr: "Prestataires d’assistance aux malades",
      ar: "مقدّمو مساعدة المرضى",
    },
    h1: {
      fr: "Assistance aux malades au Maroc",
      ar: "مساعدة المرضى في المغرب",
    },
    h1City: {
      fr: "Assistance aux malades à {city}",
      ar: "مساعدة المرضى في {city}",
    },
    intro: {
      fr: "Trouvez des prestataires qui accompagnent une personne malade à domicile, sans remplacer un avis médical.",
      ar: "اعثروا على مقدّمي خدمات يرافقون شخصًا مريضًا في المنزل، دون أن يحلّ ذلك محل رأي طبي.",
    },
    introCity: {
      fr: "Assistance aux malades à {city}. Les disponibilités se confirment auprès de chaque prestataire.",
      ar: "مساعدة المرضى في {city}. تُؤكَّد التوفر مع كل مقدّم خدمة.",
    },
    seoTitle: {
      fr: "Assistance aux malades au Maroc | Annuaire Santé",
      ar: "مساعدة المرضى في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Assistance aux malades à domicile au Maroc. Comparez les prestataires référencés.",
      ar: "مساعدة المرضى في المنزل بالمغرب. قارنوا المقدّمين المرجعيين.",
    },
    seoTitleCity: {
      fr: "Assistance aux malades à {city} | Annuaire Santé",
      ar: "مساعدة المرضى في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Assistance aux malades à {city}, sur Annuaire Santé.",
      ar: "مساعدة المرضى في {city} على دليل الصحة.",
    },
    group: "assistance",
    relatedSlugs: [
      "infirmier-a-domicile",
      "accompagnement-post-operatoire",
      "aide-personnes-agees",
    ],
    popular: false,
  },
  {
    slug: "accompagnement-post-operatoire",
    name: {
      fr: "Accompagnement post-opératoire",
      ar: "مرافقة بعد العملية",
    },
    pluralName: {
      fr: "Prestataires d’accompagnement post-opératoire",
      ar: "مقدّمو المرافقة بعد العملية",
    },
    h1: {
      fr: "Accompagnement post-opératoire au Maroc",
      ar: "مرافقة بعد العملية في المغرب",
    },
    h1City: {
      fr: "Accompagnement post-opératoire à {city}",
      ar: "مرافقة بعد العملية في {city}",
    },
    intro: {
      fr: "Repérez des infirmiers et des organisations qui accompagnent le retour à domicile après une intervention.",
      ar: "حددوا ممرضين ومؤسسات يرافقون العودة إلى المنزل بعد تدخل طبي.",
    },
    introCity: {
      fr: "Accompagnement post-opératoire à {city}. Vérifiez les services déclarés sur chaque profil.",
      ar: "مرافقة بعد العملية في {city}. تحققوا من الخدمات المعلنة في كل ملف.",
    },
    seoTitle: {
      fr: "Accompagnement post-opératoire au Maroc | Annuaire Santé",
      ar: "مرافقة بعد العملية في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Accompagnement après une opération, à domicile, au Maroc. Prestataires référencés sur Annuaire Santé.",
      ar: "مرافقة بعد العملية في المنزل بالمغرب. مقدّمون مرجعيون على دليل الصحة.",
    },
    seoTitleCity: {
      fr: "Accompagnement post-opératoire à {city} | Annuaire Santé",
      ar: "مرافقة بعد العملية في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Accompagnement post-opératoire à {city}, sur Annuaire Santé.",
      ar: "مرافقة بعد العملية في {city} على دليل الصحة.",
    },
    group: "accompaniment",
    relatedSlugs: ["infirmier-a-domicile", "assistance-malades"],
    popular: false,
  },
  {
    slug: "assistance-handicap",
    name: {
      fr: "Assistance aux personnes en situation de handicap",
      ar: "مساعدة الأشخاص في وضعية إعاقة",
    },
    pluralName: {
      fr: "Prestataires d’assistance handicap",
      ar: "مقدّمو مساعدة الإعاقة",
    },
    h1: {
      fr: "Assistance handicap à domicile au Maroc",
      ar: "مساعدة الإعاقة في المنزل بالمغرب",
    },
    h1City: {
      fr: "Assistance handicap à domicile à {city}",
      ar: "مساعدة الإعاقة في المنزل في {city}",
    },
    intro: {
      fr: "Trouvez des prestataires qui accompagnent les personnes en situation de handicap à domicile.",
      ar: "اعثروا على مقدّمي خدمات يرافقون الأشخاص في وضعية إعاقة في المنزل.",
    },
    introCity: {
      fr: "Assistance handicap à domicile à {city}. Aucun résultat n’est inventé si aucun prestataire n’est encore référencé.",
      ar: "مساعدة الإعاقة في المنزل في {city}. لا تُختلق نتائج إذا لم يُدرج أي مقدّم بعد.",
    },
    seoTitle: {
      fr: "Assistance handicap à domicile au Maroc | Annuaire Santé",
      ar: "مساعدة الإعاقة في المنزل بالمغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Assistance aux personnes en situation de handicap, à domicile, au Maroc.",
      ar: "مساعدة الأشخاص في وضعية إعاقة في المنزل بالمغرب.",
    },
    seoTitleCity: {
      fr: "Assistance handicap à domicile à {city} | Annuaire Santé",
      ar: "مساعدة الإعاقة في المنزل في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Assistance handicap à domicile à {city}, sur Annuaire Santé.",
      ar: "مساعدة الإعاقة في المنزل في {city} على دليل الصحة.",
    },
    group: "assistance",
    relatedSlugs: ["auxiliaire-de-vie", "aide-personnes-agees"],
    popular: false,
  },
  {
    slug: "auxiliaire-de-vie",
    name: { fr: "Auxiliaire de vie", ar: "مساعدة حياة" },
    pluralName: { fr: "Auxiliaires de vie", ar: "مساعدو حياة" },
    h1: { fr: "Auxiliaires de vie au Maroc", ar: "مساعدو حياة في المغرب" },
    h1City: { fr: "Auxiliaires de vie à {city}", ar: "مساعدو حياة في {city}" },
    intro: {
      fr: "Comparez des auxiliaires de vie qui accompagnent les gestes du quotidien à domicile.",
      ar: "قارنوا مساعدي حياة يرافقون أنشطة الحياة اليومية في المنزل.",
    },
    introCity: {
      fr: "Auxiliaires de vie à {city}. Consultez les services et la zone d’intervention sur chaque profil.",
      ar: "مساعدو حياة في {city}. اطّلعوا على الخدمات ومنطقة التدخل في كل ملف.",
    },
    seoTitle: {
      fr: "Auxiliaires de vie au Maroc | Annuaire Santé",
      ar: "مساعدو حياة في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Auxiliaires de vie à domicile au Maroc, sur Annuaire Santé.",
      ar: "مساعدو حياة في المنزل بالمغرب على دليل الصحة.",
    },
    seoTitleCity: {
      fr: "Auxiliaires de vie à {city} | Annuaire Santé",
      ar: "مساعدو حياة في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Auxiliaires de vie à {city}. Prestataires référencés sur Annuaire Santé.",
      ar: "مساعدو حياة في {city}. مقدّمون مرجعيون على دليل الصحة.",
    },
    group: "assistance",
    relatedSlugs: ["aide-personnes-agees", "assistance-nuit"],
    popular: false,
  },
  {
    slug: "assistance-nuit",
    name: { fr: "Assistance de nuit", ar: "مساعدة ليلية" },
    pluralName: {
      fr: "Prestataires d’assistance de nuit",
      ar: "مقدّمو المساعدة الليلية",
    },
    h1: { fr: "Assistance de nuit au Maroc", ar: "مساعدة ليلية في المغرب" },
    h1City: {
      fr: "Assistance de nuit à {city}",
      ar: "مساعدة ليلية في {city}",
    },
    intro: {
      fr: "Repérez des prestataires qui proposent une présence ou une assistance pendant la nuit, à domicile.",
      ar: "حددوا مقدّمي خدمات يعرضون حضورًا أو مساعدة أثناء الليل في المنزل.",
    },
    introCity: {
      fr: "Assistance de nuit à {city}. La page reste vide s’il n’existe pas encore de prestataire référencé.",
      ar: "مساعدة ليلية في {city}. تبقى الصفحة فارغة إذا لم يُدرج مقدّم بعد.",
    },
    seoTitle: {
      fr: "Assistance de nuit au Maroc | Annuaire Santé",
      ar: "مساعدة ليلية في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Assistance de nuit à domicile au Maroc. Consultez les prestataires lorsqu’ils sont référencés.",
      ar: "مساعدة ليلية في المنزل بالمغرب. اطّلعوا على المقدّمين عند إدراجهم.",
    },
    seoTitleCity: {
      fr: "Assistance de nuit à {city} | Annuaire Santé",
      ar: "مساعدة ليلية في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Assistance de nuit à {city}, sur Annuaire Santé.",
      ar: "مساعدة ليلية في {city} على دليل الصحة.",
    },
    group: "accompaniment",
    relatedSlugs: ["auxiliaire-de-vie", "aide-personnes-agees"],
    popular: false,
  },
  {
    slug: "transport-patients",
    name: { fr: "Transport de patients", ar: "نقل المرضى" },
    pluralName: {
      fr: "Prestataires de transport de patients",
      ar: "مقدّمو نقل المرضى",
    },
    h1: {
      fr: "Transport de patients au Maroc",
      ar: "نقل المرضى في المغرب",
    },
    h1City: {
      fr: "Transport de patients à {city}",
      ar: "نقل المرضى في {city}",
    },
    intro: {
      fr: "Trouvez des entreprises qui organisent le transport de patients, hors prise en charge des urgences par Annuaire Santé.",
      ar: "اعثروا على مؤسسات تنظّم نقل المرضى، دون أن يدير دليل الصحة حالات الطوارئ.",
    },
    introCity: {
      fr: "Transport de patients à {city}. Contactez l’entreprise pour confirmer le trajet et les conditions.",
      ar: "نقل المرضى في {city}. تواصلوا مع المؤسسة لتأكيد المسار والشروط.",
    },
    seoTitle: {
      fr: "Transport de patients au Maroc | Annuaire Santé",
      ar: "نقل المرضى في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Transport de patients au Maroc. Entreprises référencées, sans réservation en ligne.",
      ar: "نقل المرضى في المغرب. مؤسسات مرجعية دون حجز عبر الإنترنت.",
    },
    seoTitleCity: {
      fr: "Transport de patients à {city} | Annuaire Santé",
      ar: "نقل المرضى في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Transport de patients à {city}, sur Annuaire Santé.",
      ar: "نقل المرضى في {city} على دليل الصحة.",
    },
    group: "transport",
    relatedSlugs: ["ambulance-privee"],
    popular: true,
  },
  {
    slug: "ambulance-privee",
    name: { fr: "Ambulance privée", ar: "سيارة إسعاف خاصة" },
    pluralName: {
      fr: "Ambulances privées",
      ar: "سيارات إسعاف خاصة",
    },
    h1: { fr: "Ambulances privées au Maroc", ar: "سيارات إسعاف خاصة في المغرب" },
    h1City: {
      fr: "Ambulances privées à {city}",
      ar: "سيارات إسعاف خاصة في {city}",
    },
    intro: {
      fr: "Comparez des entreprises d’ambulance privée. Annuaire Santé ne remplace pas les services d’urgence.",
      ar: "قارنوا مؤسسات سيارات الإسعاف الخاصة. دليل الصحة لا يغني عن خدمات الطوارئ.",
    },
    introCity: {
      fr: "Ambulances privées à {city}. Confirmez la prise en charge directement auprès de l’entreprise.",
      ar: "سيارات إسعاف خاصة في {city}. أكّدوا التكفل مباشرة مع المؤسسة.",
    },
    seoTitle: {
      fr: "Ambulances privées au Maroc | Annuaire Santé",
      ar: "سيارات إسعاف خاصة في المغرب | دليل الصحة",
    },
    seoDescription: {
      fr: "Ambulances privées au Maroc. Entreprises référencées sur Annuaire Santé, sans dispatch d’urgence.",
      ar: "سيارات إسعاف خاصة في المغرب. مؤسسات مرجعية على دليل الصحة دون إرسال طوارئ.",
    },
    seoTitleCity: {
      fr: "Ambulances privées à {city} | Annuaire Santé",
      ar: "سيارات إسعاف خاصة في {city} | دليل الصحة",
    },
    seoDescriptionCity: {
      fr: "Ambulances privées à {city}, sur Annuaire Santé.",
      ar: "سيارات إسعاف خاصة في {city} على دليل الصحة.",
    },
    group: "transport",
    relatedSlugs: ["transport-patients"],
    popular: true,
  },
] as const satisfies readonly HomeCareServiceDefinition[];

export const HOME_CARE_CITIES = [
  {
    slug: "casablanca",
    name: { fr: "Casablanca", ar: "الدار البيضاء" },
    popular: true,
  },
  { slug: "rabat", name: { fr: "Rabat", ar: "الرباط" }, popular: true },
  { slug: "marrakech", name: { fr: "Marrakech", ar: "مراكش" }, popular: true },
  { slug: "agadir", name: { fr: "Agadir", ar: "أكادير" }, popular: true },
  { slug: "tanger", name: { fr: "Tanger", ar: "طنجة" }, popular: true },
  { slug: "fes", name: { fr: "Fès", ar: "فاس" }, popular: true },
] as const satisfies readonly HomeCareCityDefinition[];

function encodeCursor(offset: number): string {
  return `homeservice_${offset.toString(36)}`;
}

function decodeCursor(cursor: string | undefined): number {
  if (!cursor?.startsWith("homeservice_")) {
    return 0;
  }

  const offset = Number.parseInt(cursor.slice("homeservice_".length), 36);
  return Number.isSafeInteger(offset) && offset >= 0 ? offset : 0;
}

function normalizeSearchValue(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("fr");
}

function offersService(
  slugs: readonly string[],
  serviceSlug: string | undefined,
): boolean {
  if (!serviceSlug) {
    return slugs.length > 0;
  }

  return slugs.includes(serviceSlug);
}

function isVerifiedProvider(result: HomeCareProviderResult): boolean {
  return result.kind === "professional"
    ? isPubliclyVerified(result.item.verificationStatus)
    : isCompanyPubliclyVerified(result.item.verificationStatus);
}

function sortName(result: HomeCareProviderResult): string {
  return result.kind === "professional"
    ? result.item.displayName
    : result.item.name;
}

export function queryHomeCareDirectory(
  query: HomeCareDirectoryQuery,
): HomeCareDirectoryResult {
  const zone = query.filters.zone
    ? normalizeSearchValue(query.filters.zone)
    : undefined;
  const matches: HomeCareProviderResult[] = [];

  if (query.filters.providerType !== "company") {
    for (const professional of listProfessionalProfiles()) {
      if (
        !offersService(professional.homeCareServiceSlugs, query.serviceSlug)
      ) {
        continue;
      }

      if (query.citySlug && professional.citySlug !== query.citySlug) {
        continue;
      }

      const item = toProfessionalDirectoryItem(professional, query.locale);

      if (
        (query.filters.verified &&
          !isPubliclyVerified(professional.verificationStatus)) ||
        (query.filters.homeVisit && !professional.homeVisit) ||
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

      matches.push({
        kind: "professional",
        item,
        lastUpdated: professional.lastUpdated,
      });
    }
  }

  if (query.filters.providerType !== "professional") {
    for (const company of listCompanyProfiles()) {
      if (!offersService(company.homeCareServiceSlugs, query.serviceSlug)) {
        continue;
      }

      if (query.citySlug && company.citySlug !== query.citySlug) {
        continue;
      }

      const item = toCompanyDirectoryItem(company, query.locale);

      if (
        (query.filters.verified &&
          !isCompanyPubliclyVerified(company.verificationStatus)) ||
        (query.filters.homeIntervention && !company.homeIntervention) ||
        (zone &&
          !company.translations.fr.interventionZones.some((itemZone) =>
            normalizeSearchValue(itemZone).includes(zone),
          ) &&
          !company.translations[query.locale].interventionZones.some(
            (itemZone) => normalizeSearchValue(itemZone).includes(zone),
          ))
      ) {
        continue;
      }

      matches.push({
        kind: "company",
        item,
        lastUpdated: company.lastUpdated,
      });
    }
  }

  const collator = new Intl.Collator(query.locale, { sensitivity: "base" });
  const sorted = [...matches].sort((left, right) => {
    if (query.sort === "newest") {
      return right.lastUpdated.localeCompare(left.lastUpdated);
    }

    if (query.sort === "name") {
      return collator.compare(sortName(left), sortName(right));
    }

    return Number(isVerifiedProvider(right)) - Number(isVerifiedProvider(left));
  });

  const professionalCount = sorted.filter(
    (item) => item.kind === "professional",
  ).length;
  const companyCount = sorted.length - professionalCount;
  const limit = Math.min(Math.max(query.limit, 1), 12);
  const requestedOffset = decodeCursor(query.cursor);
  const offset = requestedOffset < sorted.length ? requestedOffset : 0;
  const items = sorted.slice(offset, offset + limit);
  const nextOffset = offset + items.length;
  const previousOffset = Math.max(0, offset - limit);

  return {
    items,
    total: sorted.length,
    professionalCount,
    companyCount,
    pageInfo: {
      cursor: offset > 0 ? encodeCursor(offset) : null,
      nextCursor: nextOffset < sorted.length ? encodeCursor(nextOffset) : null,
      previousCursor: offset > 0 ? encodeCursor(previousOffset) : null,
      hasNextPage: nextOffset < sorted.length,
      hasPreviousPage: offset > 0,
    },
  };
}

export function findHomeCareService(slug: string) {
  return HOME_CARE_SERVICES.find((service) => service.slug === slug);
}

export function findHomeCareCity(slug: string) {
  return HOME_CARE_CITIES.find((city) => city.slug === slug);
}

export function getHomeCareDirectoryIndexability(options: {
  kind: "hub" | "service" | "service-city";
  resultCount: number;
  explicitStatus?: HomeCareDirectoryIndexability["status"];
}): HomeCareDirectoryIndexability {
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

  if (options.kind === "service" && options.resultCount > 0) {
    return { status: "indexable", reason: "populated-service" };
  }

  const status = evaluateIndexability({
    resultCount: options.resultCount,
    hasUniqueMetadata: true,
    hasLocalRelevance: options.kind === "service-city",
    hasUsefulContent: options.resultCount > 0,
  });

  return {
    status,
    reason: status === "indexable" ? "quality-signals" : "thin-or-empty",
  };
}

export function localizeHomeCareService(
  service: HomeCareServiceDefinition,
  locale: AppLocale,
) {
  return {
    ...service,
    name: service.name[locale],
    pluralName: service.pluralName[locale],
    h1: service.h1[locale],
    h1City: service.h1City[locale],
    intro: service.intro[locale],
    introCity: service.introCity[locale],
    seoTitle: service.seoTitle[locale],
    seoDescription: service.seoDescription[locale],
    seoTitleCity: service.seoTitleCity[locale],
    seoDescriptionCity: service.seoDescriptionCity[locale],
  };
}

export function localizeHomeCareCity(
  city: HomeCareCityDefinition,
  locale: AppLocale,
) {
  return {
    ...city,
    name: city.name[locale],
  };
}

export function listRelatedHomeCareServices(
  serviceSlug: string,
  locale: AppLocale,
): readonly { slug: string; name: string; href: `/${string}` }[] {
  const current = findHomeCareService(serviceSlug);
  if (!current) return [];

  return current.relatedSlugs.flatMap((slug) => {
    const related = findHomeCareService(slug);
    if (!related) return [];

    return [
      {
        slug: related.slug,
        name: related.name[locale],
        href: pathnames.homeCareService(related.slug) as `/${string}`,
      },
    ];
  });
}

export function listPopularHomeCareCityLinks(
  serviceSlug: string,
  locale: AppLocale,
): readonly { slug: string; name: string; href: `/${string}` }[] {
  return HOME_CARE_CITIES.filter((city) => city.popular).flatMap((city) => {
    const resultCount = queryHomeCareDirectory({
      locale,
      serviceSlug,
      citySlug: city.slug,
      filters: EMPTY_HOME_CARE_DIRECTORY_FILTERS,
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
        href: pathnames.homeCareServiceCity(
          serviceSlug,
          city.slug,
        ) as `/${string}`,
      },
    ];
  });
}
