/**
 * PRESENTATION FIXTURES — Step 11.3 Editorial CMS UI foundation ONLY.
 *
 * These objects exist SOLELY to render the Editorial CMS UI during the visual
 * foundation pass. They are NOT a runtime content source, NOT wired to Convex,
 * and MUST NOT be used for public pages, metadata, JSON-LD, sitemap, or any
 * production read. The real, language-neutral editorial model lives in
 * `convex/editorial/*`; browser-facing admin CMS read/write APIs do not exist
 * yet (all editorial mutations are `internalMutation`). When Step 11.3B adds
 * `editorial.read` queries, every screen swaps its `EDITORIAL_FIXTURES` import
 * for a real query with the same shape.
 *
 * The examples retain the migrated stable slugs and author identities from
 * `docs/editorial-domain.md`, but deliberately demonstrate simulated workflow
 * and missing-locale states; they are NOT a snapshot of migration output.
 * Planning Pillars and Clusters reference the locked information architecture in
 * `docs/seo/topical-map.md` (Pillars P1–P4 and their Clusters). No search
 * volume, provider counts, credentials, prices, or medical claims are invented.
 */

export type EditorialLocale = "fr" | "ar" | "en";
export const EDITORIAL_LOCALES: readonly EditorialLocale[] = ["fr", "ar", "en"];

export type EditorialWorkflowStatus =
  | "draft"
  | "in_review"
  | "published"
  | "archived";

export type EditorialVisibility = "index" | "noindex";
export type EditorialRole = "pillar" | "cluster" | "standalone";

export type EditorialBlock =
  | { type: "heading"; level: 2 | 3; id: string; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; style: "ordered" | "unordered"; items: string[] }
  | { type: "callout"; title: string; text: string }
  | { type: "quote"; text: string; attribution?: string }
  | {
      type: "table";
      caption: string;
      columns: string[];
      rows: string[][];
    };

export type EditorialSource = {
  title: string;
  publisher: string;
  url: string;
  publicationDate?: string;
};

export type EditorialLocaleVersion = {
  status: EditorialWorkflowStatus;
  visibility: EditorialVisibility;
  title: string;
  excerpt: string;
  introduction: string;
  seoTitle: string;
  seoDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageMediaId: string | null;
  featuredImageMediaId: string | null;
  body: EditorialBlock[];
  sources: EditorialSource[];
  updatedAt: number;
  publishedAt: number | null;
  submittedAt: number | null;
};

export type EditorialContentFixture = {
  id: string;
  slug: string;
  role: EditorialRole;
  featured: boolean;
  categorySlug: string;
  primaryPillarSlug: string | null;
  authorSlug: string;
  reviewerSlug: string | null;
  primaryRelation: { targetType: string; label: string } | null;
  discovery: { kind: string; label: string } | null;
  updatedAt: number;
  /** `en` is deliberately `null` when the English version does not exist. */
  locales: {
    fr: EditorialLocaleVersion | null;
    ar: EditorialLocaleVersion | null;
    en: EditorialLocaleVersion | null;
  };
};

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 8, 15, 9, 0, 0); // 2026-09-15, stable for deterministic UI

function ago(days: number) {
  return NOW - days * DAY;
}

function version(
  overrides: Partial<EditorialLocaleVersion> &
    Pick<EditorialLocaleVersion, "status" | "title">,
): EditorialLocaleVersion {
  return {
    visibility: "index",
    excerpt: "",
    introduction: "",
    seoTitle: overrides.title,
    seoDescription: "",
    ogTitle: overrides.title,
    ogDescription: "",
    ogImageMediaId: null,
    featuredImageMediaId: null,
    body: [],
    sources: [],
    updatedAt: ago(4),
    publishedAt: overrides.status === "published" ? ago(4) : null,
    submittedAt:
      overrides.status === "in_review" || overrides.status === "published"
        ? ago(6)
        : null,
    ...overrides,
  };
}

/**
 * The default content opened in the editor carries a full, safe block body in
 * FR + AR so the block editor, SEO panel, and readiness checklist render real
 * structure. It uses that migrated Guide's stable slug with illustrative copy.
 */
const HOSPITAL_BED_FR: EditorialLocaleVersion = version({
  status: "published",
  visibility: "index",
  title: "Comment choisir un lit médicalisé pour le domicile",
  excerpt:
    "Les critères concrets pour choisir un lit médicalisé adapté au domicile : hauteur variable, sécurité, entretien et installation.",
  introduction:
    "Choisir un lit médicalisé pour un proche demande de comparer plusieurs critères pratiques avant de contacter un fournisseur.",
  seoTitle: "Choisir un lit médicalisé pour le domicile — guide pratique",
  seoDescription:
    "Hauteur variable, barrières, matelas, entretien : les critères pour choisir un lit médicalisé adapté au domicile au Maroc.",
  ogTitle: "Bien choisir un lit médicalisé",
  ogDescription: "Les critères concrets avant de contacter un fournisseur.",
  featuredImageMediaId: "media_lit_medicalise",
  ogImageMediaId: "media_lit_medicalise",
  body: [
    {
      type: "heading",
      level: 2,
      id: "criteres",
      text: "Les critères essentiels",
    },
    {
      type: "paragraph",
      text: "Avant tout achat ou location, vérifiez la hauteur variable, les barrières de sécurité et la compatibilité du matelas.",
    },
    {
      type: "list",
      style: "unordered",
      items: [
        "Hauteur variable pour le soignant",
        "Barrières de sécurité amovibles",
        "Matelas adapté à la prévention",
      ],
    },
    {
      type: "callout",
      title: "À vérifier avant contact",
      text: "Demandez toujours les conditions d'installation et de reprise au fournisseur.",
    },
    {
      type: "quote",
      text: "Un lit adapté réduit la fatigue de l'aidant au quotidien.",
      attribution: "Équipe Annuaire Santé",
    },
    {
      type: "table",
      caption: "Location ou achat",
      columns: ["Option", "Adapté à"],
      rows: [
        ["Location", "Besoin temporaire"],
        ["Achat", "Besoin durable"],
      ],
    },
  ],
  sources: [
    {
      title: "Recommandations d'usage du matériel médical à domicile",
      publisher: "Ministère de la Santé",
      url: "https://www.sante.gov.ma/",
      publicationDate: "2025-03-01",
    },
  ],
});

const HOSPITAL_BED_AR: EditorialLocaleVersion = version({
  status: "in_review",
  visibility: "index",
  title: "كيفية اختيار سرير طبي للمنزل",
  excerpt:
    "المعايير العملية لاختيار سرير طبي مناسب للمنزل: الارتفاع القابل للتعديل والسلامة والصيانة والتركيب.",
  introduction:
    "يتطلب اختيار سرير طبي لأحد الأقارب مقارنة عدة معايير عملية قبل التواصل مع المورّد.",
  seoTitle: "اختيار سرير طبي للمنزل — دليل عملي",
  seoDescription:
    "الارتفاع القابل للتعديل والحواجز والمرتبة والصيانة: معايير اختيار سرير طبي مناسب للمنزل في المغرب.",
  ogTitle: "اختيار سرير طبي مناسب",
  ogDescription: "المعايير العملية قبل التواصل مع المورّد.",
  submittedAt: ago(3),
  updatedAt: ago(2),
  body: [
    {
      type: "heading",
      level: 2,
      id: "almaayir",
      text: "المعايير الأساسية",
    },
    {
      type: "paragraph",
      text: "قبل الشراء أو الاستئجار، تحقّق من الارتفاع القابل للتعديل وحواجز السلامة وتوافق المرتبة.",
    },
    {
      type: "list",
      style: "unordered",
      items: [
        "ارتفاع قابل للتعديل لمقدّم الرعاية",
        "حواجز سلامة قابلة للإزالة",
        "مرتبة مناسبة للوقاية",
      ],
    },
  ],
  sources: [],
});

let mediaCounter = 0;
function mediaId(slug: string) {
  mediaCounter += 1;
  return `media_${slug}_${mediaCounter}`;
}
void mediaId;

export const EDITORIAL_CONTENTS: readonly EditorialContentFixture[] = [
  // ---- Migrated Guide identities with simulated locale workflow states
  {
    id: "content_lit_medicalise",
    slug: "comment-choisir-lit-medicalise",
    role: "standalone",
    featured: true,
    categorySlug: "materiel-medical",
    primaryPillarSlug: null,
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: null,
    primaryRelation: {
      targetType: "equipment_type",
      label: "Lit médicalisé",
    },
    discovery: { kind: "equipment", label: "Lit médicalisé" },
    updatedAt: ago(2),
    locales: { fr: HOSPITAL_BED_FR, ar: HOSPITAL_BED_AR, en: null },
  },
  {
    id: "content_professionnel_domicile",
    slug: "comment-choisir-professionnel-sante-domicile",
    role: "standalone",
    featured: false,
    categorySlug: "soins-domicile",
    primaryPillarSlug: null,
    authorSlug: "salma-bennani",
    reviewerSlug: "salma-bennani",
    primaryRelation: { targetType: "service", label: "Infirmier à domicile" },
    discovery: { kind: "service", label: "Infirmier à domicile" },
    updatedAt: ago(5),
    locales: {
      fr: version({
        status: "published",
        title: "Comment choisir un professionnel de santé à domicile",
        excerpt:
          "Les questions à poser avant de choisir un infirmier ou un professionnel de santé à domicile.",
      }),
      ar: version({
        status: "published",
        title: "كيفية اختيار مهني صحي في المنزل",
        excerpt: "الأسئلة التي يجب طرحها قبل اختيار ممرض في المنزل.",
      }),
      en: null,
    },
  },
  {
    id: "content_fauteuil_roulant",
    slug: "location-ou-achat-fauteuil-roulant",
    role: "standalone",
    featured: false,
    categorySlug: "materiel-medical",
    primaryPillarSlug: null,
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: null,
    primaryRelation: { targetType: "equipment_type", label: "Fauteuil roulant" },
    discovery: { kind: "equipment", label: "Fauteuil roulant" },
    updatedAt: ago(8),
    locales: {
      fr: version({
        status: "published",
        title: "Louer ou acheter un fauteuil roulant",
        excerpt: "Comparer la location et l'achat d'un fauteuil roulant.",
      }),
      ar: version({
        status: "published",
        title: "استئجار أو شراء كرسي متحرك",
        excerpt: "مقارنة بين استئجار وشراء كرسي متحرك.",
      }),
      en: null,
    },
  },
  {
    id: "content_oxygene",
    slug: "bien-choisir-fournisseur-oxygene-domicile",
    role: "standalone",
    featured: false,
    categorySlug: "materiel-medical",
    primaryPillarSlug: null,
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: "salma-bennani",
    primaryRelation: {
      targetType: "equipment_type",
      label: "Concentrateur d'oxygène",
    },
    discovery: { kind: "equipment", label: "Concentrateur d'oxygène" },
    updatedAt: ago(9),
    locales: {
      fr: version({
        status: "published",
        title: "Bien choisir un fournisseur d'oxygène à domicile",
        excerpt: "Les critères pour choisir un fournisseur d'oxygène fiable.",
      }),
      ar: version({
        status: "published",
        title: "اختيار مورّد الأكسجين المنزلي بعناية",
        excerpt: "معايير اختيار مورّد أكسجين موثوق.",
      }),
      en: null,
    },
  },
  {
    id: "content_retour_domicile",
    slug: "preparer-retour-domicile-apres-hospitalisation",
    role: "standalone",
    featured: false,
    categorySlug: "soins-domicile",
    primaryPillarSlug: null,
    authorSlug: "salma-bennani",
    reviewerSlug: "salma-bennani",
    primaryRelation: {
      targetType: "service",
      label: "Accompagnement post-opératoire",
    },
    discovery: { kind: "service", label: "Accompagnement post-opératoire" },
    updatedAt: ago(11),
    locales: {
      fr: version({
        status: "published",
        title: "Préparer le retour à domicile après une hospitalisation",
        excerpt: "Organiser le retour à domicile après une hospitalisation.",
      }),
      ar: version({
        status: "published",
        title: "التحضير للعودة إلى المنزل بعد الاستشفاء",
        excerpt: "تنظيم العودة إلى المنزل بعد الاستشفاء.",
      }),
      en: null,
    },
  },
  {
    id: "content_reeducation_draft",
    slug: "preparer-seance-reeducation-domicile",
    role: "standalone",
    featured: false,
    categorySlug: "reeducation-mobilite",
    primaryPillarSlug: null,
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: null,
    primaryRelation: {
      targetType: "service",
      label: "Rééducation à domicile",
    },
    discovery: { kind: "service", label: "Rééducation à domicile" },
    updatedAt: ago(1),
    locales: {
      fr: version({
        status: "draft",
        visibility: "noindex",
        title: "Préparer une séance de rééducation à domicile",
        excerpt: "Préparer une séance de rééducation à domicile (brouillon).",
      }),
      ar: null,
      en: null,
    },
  },
  // ---- Planned Pillars (P1–P4) — architecture fixtures, not yet created content
  {
    id: "content_pillar_soins_domicile",
    slug: "soins-sante-domicile-maroc",
    role: "pillar",
    featured: true,
    categorySlug: "soins-domicile",
    primaryPillarSlug: null,
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: "salma-bennani",
    primaryRelation: { targetType: "service", label: "Services à domicile" },
    discovery: { kind: "home-care-hub", label: "Services à domicile" },
    updatedAt: ago(3),
    locales: {
      fr: version({
        status: "in_review",
        visibility: "noindex",
        title: "Soins de santé et assistance à domicile au Maroc",
        excerpt: "Comprendre et organiser les soins de santé à domicile.",
      }),
      ar: version({
        status: "draft",
        visibility: "noindex",
        title: "الرعاية الصحية والمساعدة المنزلية في المغرب",
        excerpt: "فهم وتنظيم الرعاية الصحية المنزلية.",
      }),
      en: null,
    },
  },
  {
    id: "content_pillar_materiel",
    slug: "choisir-materiel-medical-domicile",
    role: "pillar",
    featured: false,
    categorySlug: "materiel-medical",
    primaryPillarSlug: null,
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: null,
    primaryRelation: { targetType: "equipment_category", label: "Matériel médical" },
    discovery: { kind: "equipment-hub", label: "Matériel médical" },
    updatedAt: ago(6),
    locales: {
      fr: version({
        status: "in_review",
        visibility: "noindex",
        title: "Choisir du matériel médical pour un usage à domicile",
        excerpt: "Choisir, louer ou acheter du matériel médical à domicile.",
      }),
      ar: version({
        status: "draft",
        visibility: "noindex",
        title: "اختيار المعدات الطبية للاستخدام المنزلي",
        excerpt: "اختيار أو استئجار أو شراء المعدات الطبية المنزلية.",
      }),
      en: null,
    },
  },
  {
    id: "content_pillar_reeducation",
    slug: "reeducation-mobilite-domicile",
    role: "pillar",
    featured: false,
    categorySlug: "reeducation-mobilite",
    primaryPillarSlug: null,
    authorSlug: "salma-bennani",
    reviewerSlug: null,
    primaryRelation: { targetType: "specialty", label: "Rééducation" },
    discovery: { kind: "home-care-hub", label: "Rééducation à domicile" },
    updatedAt: ago(7),
    locales: {
      fr: version({
        status: "draft",
        visibility: "noindex",
        title: "Rééducation et mobilité à domicile",
        excerpt: "Préparer la rééducation et la mobilité à domicile.",
      }),
      ar: null,
      en: null,
    },
  },
  {
    id: "content_pillar_choisir_prestataire",
    slug: "choisir-professionnel-entreprise-sante",
    role: "pillar",
    featured: false,
    categorySlug: "soins-domicile",
    primaryPillarSlug: null,
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: null,
    primaryRelation: null,
    discovery: { kind: "professionals-hub", label: "Professionnels de santé" },
    updatedAt: ago(14),
    locales: {
      fr: version({
        status: "draft",
        visibility: "noindex",
        title: "Choisir un professionnel ou une entreprise de santé",
        excerpt: "Évaluer un prestataire de santé avant le premier contact.",
      }),
      ar: null,
      en: null,
    },
  },
  // ---- Planned Clusters (topical-map) — architecture fixtures
  {
    id: "content_cluster_visite_infirmier",
    slug: "preparer-visite-infirmier-domicile",
    role: "cluster",
    featured: false,
    categorySlug: "soins-domicile",
    primaryPillarSlug: "soins-sante-domicile-maroc",
    authorSlug: "salma-bennani",
    reviewerSlug: null,
    primaryRelation: { targetType: "service", label: "Infirmier à domicile" },
    discovery: { kind: "service", label: "Infirmier à domicile" },
    updatedAt: ago(4),
    locales: {
      fr: version({
        status: "in_review",
        visibility: "noindex",
        title: "Préparer une visite d'infirmier à domicile",
        excerpt: "Préparer une visite d'infirmier à domicile.",
      }),
      ar: null,
      en: null,
    },
  },
  {
    id: "content_cluster_leve_personne",
    slug: "choisir-leve-personne-installation",
    role: "cluster",
    featured: false,
    categorySlug: "materiel-medical",
    primaryPillarSlug: "choisir-materiel-medical-domicile",
    authorSlug: "equipe-annuaire-sante",
    reviewerSlug: null,
    primaryRelation: { targetType: "equipment_type", label: "Lève-personne" },
    discovery: { kind: "equipment", label: "Lève-personne" },
    updatedAt: ago(10),
    locales: {
      fr: version({
        status: "draft",
        visibility: "noindex",
        title: "Choisir un lève-personne et préparer l'installation",
        excerpt: "Choisir un lève-personne et préparer son installation.",
      }),
      ar: null,
      en: null,
    },
  },
  {
    id: "content_cluster_kine",
    slug: "preparer-kinesitherapie-domicile",
    role: "cluster",
    featured: false,
    categorySlug: "reeducation-mobilite",
    primaryPillarSlug: "reeducation-mobilite-domicile",
    authorSlug: "salma-bennani",
    reviewerSlug: null,
    primaryRelation: { targetType: "service", label: "Kinésithérapie à domicile" },
    discovery: { kind: "service", label: "Kinésithérapie à domicile" },
    updatedAt: ago(12),
    locales: {
      fr: version({
        status: "draft",
        visibility: "noindex",
        title: "Préparer une séance de kinésithérapie à domicile",
        excerpt: "Préparer une séance de kinésithérapie à domicile.",
      }),
      ar: null,
      en: null,
    },
  },
];

export type EditorialAuthorFixture = {
  slug: string;
  displayName: string;
  type: "person" | "organization";
  status: "public" | "private" | "archived";
  hasProfile: { fr: boolean; ar: boolean; en: boolean };
  professionalTitle: { fr: string; ar: string; en: string | null };
  linkedProvider: string | null;
  publishedCount: number;
};

export const EDITORIAL_AUTHORS: readonly EditorialAuthorFixture[] = [
  {
    slug: "equipe-annuaire-sante",
    displayName: "Équipe Annuaire Santé",
    type: "organization",
    status: "public",
    hasProfile: { fr: true, ar: true, en: false },
    professionalTitle: {
      fr: "Rédaction Annuaire Santé",
      ar: "تحرير دليل الصحة",
      en: null,
    },
    linkedProvider: null,
    publishedCount: 3,
  },
  {
    slug: "salma-bennani",
    displayName: "Dr. Salma Bennani",
    type: "person",
    status: "public",
    hasProfile: { fr: true, ar: true, en: false },
    professionalTitle: {
      fr: "Médecin généraliste",
      ar: "طبيبة عامة",
      en: null,
    },
    linkedProvider: null,
    publishedCount: 2,
  },
  {
    slug: "youssef-alaoui",
    displayName: "Youssef Alaoui",
    type: "person",
    status: "private",
    hasProfile: { fr: true, ar: false, en: false },
    professionalTitle: { fr: "Rédacteur santé", ar: "", en: null },
    linkedProvider: null,
    publishedCount: 0,
  },
];

export type EditorialCategoryFixture = {
  slug: string;
  status: "active" | "archived";
  name: { fr: string; ar: string; en: string | null };
  usageCount: number;
};

export const EDITORIAL_CATEGORIES: readonly EditorialCategoryFixture[] = [
  {
    slug: "soins-domicile",
    status: "active",
    name: { fr: "Soins à domicile", ar: "الرعاية المنزلية", en: "Home care" },
    usageCount: 4,
  },
  {
    slug: "materiel-medical",
    status: "active",
    name: { fr: "Matériel médical", ar: "المعدات الطبية", en: "Medical equipment" },
    usageCount: 4,
  },
  {
    slug: "reeducation-mobilite",
    status: "active",
    name: {
      fr: "Rééducation & mobilité",
      ar: "إعادة التأهيل والحركة",
      en: null,
    },
    usageCount: 3,
  },
  {
    slug: "assistance",
    status: "active",
    name: { fr: "Assistance", ar: "المساعدة", en: null },
    usageCount: 0,
  },
  {
    slug: "transport",
    status: "archived",
    name: { fr: "Transport", ar: "النقل", en: null },
    usageCount: 0,
  },
];

export type EditorialMediaFixture = {
  id: string;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  alt: { fr: string; ar: string; en: string | null };
  caption: { fr: string; ar: string; en: string | null };
  credit: string | null;
  source: string | null;
  usage: string[];
  featuredOn: number;
  ogOn: number;
};

export const EDITORIAL_MEDIA: readonly EditorialMediaFixture[] = [
  {
    id: "media_lit_medicalise",
    filename: "lit-medicalise-domicile.jpg",
    mimeType: "image/jpeg",
    width: 1600,
    height: 900,
    sizeBytes: 284_160,
    alt: {
      fr: "Lit médicalisé installé dans une chambre",
      ar: "سرير طبي مركّب في غرفة",
      en: null,
    },
    caption: {
      fr: "Lit médicalisé à hauteur variable",
      ar: "سرير طبي بارتفاع قابل للتعديل",
      en: null,
    },
    credit: "Annuaire Santé",
    source: null,
    usage: ["comment-choisir-lit-medicalise"],
    featuredOn: 1,
    ogOn: 1,
  },
  {
    id: "media_fauteuil",
    filename: "fauteuil-roulant.jpg",
    mimeType: "image/jpeg",
    width: 1440,
    height: 960,
    sizeBytes: 212_992,
    alt: { fr: "Fauteuil roulant pliable", ar: "كرسي متحرك قابل للطي", en: null },
    caption: { fr: "", ar: "", en: null },
    credit: null,
    source: null,
    usage: ["location-ou-achat-fauteuil-roulant"],
    featuredOn: 1,
    ogOn: 0,
  },
  {
    id: "media_oxygene",
    filename: "concentrateur-oxygene.png",
    mimeType: "image/png",
    width: 1200,
    height: 1200,
    sizeBytes: 356_352,
    alt: {
      fr: "Concentrateur d'oxygène portable",
      ar: "مكثّف أكسجين محمول",
      en: null,
    },
    caption: {
      fr: "Concentrateur d'oxygène à domicile",
      ar: "مكثّف أكسجين منزلي",
      en: null,
    },
    credit: "Annuaire Santé",
    source: "https://www.sante.gov.ma/",
    usage: [
      "bien-choisir-fournisseur-oxygene-domicile",
      "choisir-materiel-medical-domicile",
    ],
    featuredOn: 2,
    ogOn: 1,
  },
  {
    id: "media_infirmier",
    filename: "infirmier-domicile.jpg",
    mimeType: "image/jpeg",
    width: 1600,
    height: 1067,
    sizeBytes: 401_408,
    alt: { fr: "Infirmier en visite à domicile", ar: "ممرض في زيارة منزلية", en: null },
    caption: { fr: "", ar: "", en: null },
    credit: null,
    source: null,
    usage: ["comment-choisir-professionnel-sante-domicile"],
    featuredOn: 1,
    ogOn: 0,
  },
  {
    id: "media_reeducation",
    filename: "reeducation-domicile.webp",
    mimeType: "image/webp",
    width: 1280,
    height: 720,
    sizeBytes: 98_304,
    alt: { fr: "", ar: "", en: null },
    caption: { fr: "", ar: "", en: null },
    credit: null,
    source: null,
    usage: [],
    featuredOn: 0,
    ogOn: 0,
  },
  {
    id: "media_hero_domicile",
    filename: "hero-soins-domicile.jpg",
    mimeType: "image/jpeg",
    width: 2000,
    height: 1000,
    sizeBytes: 512_000,
    alt: {
      fr: "Aidant accompagnant une personne âgée",
      ar: "مقدّم رعاية يساعد شخصاً مسناً",
      en: null,
    },
    caption: { fr: "Accompagnement à domicile", ar: "مرافقة منزلية", en: null },
    credit: "Annuaire Santé",
    source: null,
    usage: ["soins-sante-domicile-maroc"],
    featuredOn: 1,
    ogOn: 1,
  },
];
