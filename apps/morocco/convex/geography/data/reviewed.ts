/**
 * Initial geography already represented by the Morocco public city catalog.
 * Administrative parents were cross-checked against current HCP publications:
 * https://www.hcp.ma/downloads/RGPH-2024_t22752.html
 * https://www.hcp.ma/region-fes/Vue-d-ensemble-de-la-region-Fes-Meknes_r7.html
 * https://www.hcp.ma/region-marrakech/PRESENTATION-DE-LA-REGION-DE-MARRAKECH-SAFI_a248.html
 *
 * This is intentionally not a complete Morocco dataset. Additions require a
 * reviewed source; do not infer neighborhoods, coordinates, or codes.
 */
export const REVIEWED_REGIONS = [
  {
    slug: "casablanca-settat",
    nameFr: "Casablanca-Settat",
    nameAr: "الدار البيضاء-سطات",
    nameEn: "Casablanca-Settat",
    sortOrder: 10,
  },
  {
    slug: "rabat-sale-kenitra",
    nameFr: "Rabat-Salé-Kénitra",
    nameAr: "الرباط-سلا-القنيطرة",
    nameEn: "Rabat-Salé-Kénitra",
    sortOrder: 20,
  },
  {
    slug: "marrakech-safi",
    nameFr: "Marrakech-Safi",
    nameAr: "مراكش-آسفي",
    nameEn: "Marrakech-Safi",
    sortOrder: 30,
  },
  {
    slug: "souss-massa",
    nameFr: "Souss-Massa",
    nameAr: "سوس-ماسة",
    nameEn: "Souss-Massa",
    sortOrder: 40,
  },
  {
    slug: "tanger-tetouan-al-hoceima",
    nameFr: "Tanger-Tétouan-Al Hoceïma",
    nameAr: "طنجة-تطوان-الحسيمة",
    nameEn: "Tangier-Tetouan-Al Hoceima",
    sortOrder: 50,
  },
  {
    slug: "fes-meknes",
    nameFr: "Fès-Meknès",
    nameAr: "فاس-مكناس",
    nameEn: "Fez-Meknes",
    sortOrder: 60,
  },
] as const;

export const REVIEWED_PROVINCES_PREFECTURES = [
  {
    regionSlug: "casablanca-settat",
    type: "prefecture",
    slug: "casablanca",
    nameFr: "Casablanca",
    nameAr: "الدار البيضاء",
    nameEn: "Casablanca",
    sortOrder: 10,
  },
  {
    regionSlug: "rabat-sale-kenitra",
    type: "prefecture",
    slug: "rabat",
    nameFr: "Rabat",
    nameAr: "الرباط",
    nameEn: "Rabat",
    sortOrder: 20,
  },
  {
    regionSlug: "marrakech-safi",
    type: "prefecture",
    slug: "marrakech",
    nameFr: "Marrakech",
    nameAr: "مراكش",
    nameEn: "Marrakech",
    sortOrder: 30,
  },
  {
    regionSlug: "souss-massa",
    type: "prefecture",
    slug: "agadir-ida-ou-tanane",
    nameFr: "Agadir-Ida-Ou-Tanane",
    nameAr: "أكادير إداوتنان",
    nameEn: "Agadir-Ida-Ou-Tanane",
    sortOrder: 40,
  },
  {
    regionSlug: "tanger-tetouan-al-hoceima",
    type: "prefecture",
    slug: "tanger-assilah",
    nameFr: "Tanger-Assilah",
    nameAr: "طنجة-أصيلة",
    nameEn: "Tangier-Assilah",
    sortOrder: 50,
  },
  {
    regionSlug: "fes-meknes",
    type: "prefecture",
    slug: "fes",
    nameFr: "Fès",
    nameAr: "فاس",
    nameEn: "Fez",
    sortOrder: 60,
  },
] as const;

export const REVIEWED_CITIES = [
  {
    regionSlug: "casablanca-settat",
    provincePrefectureSlug: "casablanca",
    slug: "casablanca",
    nameFr: "Casablanca",
    nameAr: "الدار البيضاء",
    nameEn: "Casablanca",
    sortOrder: 10,
  },
  {
    regionSlug: "rabat-sale-kenitra",
    provincePrefectureSlug: "rabat",
    slug: "rabat",
    nameFr: "Rabat",
    nameAr: "الرباط",
    nameEn: "Rabat",
    sortOrder: 20,
  },
  {
    regionSlug: "marrakech-safi",
    provincePrefectureSlug: "marrakech",
    slug: "marrakech",
    nameFr: "Marrakech",
    nameAr: "مراكش",
    nameEn: "Marrakech",
    sortOrder: 30,
  },
  {
    regionSlug: "souss-massa",
    provincePrefectureSlug: "agadir-ida-ou-tanane",
    slug: "agadir",
    nameFr: "Agadir",
    nameAr: "أكادير",
    nameEn: "Agadir",
    sortOrder: 40,
  },
  {
    regionSlug: "tanger-tetouan-al-hoceima",
    provincePrefectureSlug: "tanger-assilah",
    slug: "tanger",
    nameFr: "Tanger",
    nameAr: "طنجة",
    nameEn: "Tangier",
    sortOrder: 50,
  },
  {
    regionSlug: "fes-meknes",
    provincePrefectureSlug: "fes",
    slug: "fes",
    nameFr: "Fès",
    nameAr: "فاس",
    nameEn: "Fez",
    sortOrder: 60,
  },
] as const;

/**
 * English uses the established forms Tangier and Fez consistently while the
 * existing French labels and stable public slugs remain unchanged.
 */
