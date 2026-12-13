/**
 * DEVELOPMENT-ONLY Step 9 public-directory QA listings.
 *
 * Creates four deterministic Professional/Company records for Morocco
 * development testing. Refuses unless `QA_DEV_MUTATIONS_ENABLED` is exactly
 * `true`. Never seeds fake providers into normal seed paths. Never creates
 * taxonomy/geography rows. No memberships. No Claims/Verification/Affiliations.
 *
 * Remove after Step 9 manual QA is complete.
 */
import { ConvexError, v } from "convex/values";

import { productSearchText } from "../domain/product-search.ts";
import type { Doc, Id } from "./_generated/dataModel";
import {
  env,
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CATEGORIES,
  MAXIMUM_COMPANY_CONTACTS,
  MAXIMUM_COMPANY_EQUIPMENT,
  MAXIMUM_COMPANY_SERVICE_AREAS,
} from "./companies/helpers";
import { insertPhysicalLocation } from "./geography/helpers";
import {
  MAXIMUM_PROFESSIONAL_CONTACTS,
  MAXIMUM_PROFESSIONAL_LANGUAGES,
  MAXIMUM_PROFESSIONAL_LOCATIONS,
  MAXIMUM_PROFESSIONAL_PROFESSIONS,
  MAXIMUM_PROFESSIONAL_SERVICE_AREAS,
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
} from "./professionals/helpers";
import { sanitizeProviderContactValue } from "./providers/contactValidation";

const PUBLISHED_PROFESSIONAL_SLUG = "dr-qa-public-step-9";
const DRAFT_PROFESSIONAL_SLUG = "dr-qa-draft-step-9";
const PUBLISHED_COMPANY_SLUG = "qa-medical-public-step-9";
const DRAFT_COMPANY_SLUG = "qa-medical-draft-step-9";

const QA_PROFESSIONAL_SLUGS = [
  PUBLISHED_PROFESSIONAL_SLUG,
  DRAFT_PROFESSIONAL_SLUG,
] as const;

const QA_COMPANY_SLUGS = [
  PUBLISHED_COMPANY_SLUG,
  DRAFT_COMPANY_SLUG,
] as const;

const PROFESSION_KEY = "doctor";
const CARDIOLOGY_KEY = "cardiology";
const GENERAL_MEDICINE_KEY = "general-medicine";
const LANGUAGE_KEYS = ["french", "arabic", "english"] as const;
const COMPANY_CATEGORY_KEY = "medical-equipment";
const EQUIPMENT_TYPE_KEY = "hospital-bed";

const CITY_AGADIR = "agadir";
const CITY_CASABLANCA = "casablanca";
const CITY_MARRAKECH = "marrakech";

function qaError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

function requireQaDevMutationsEnabled() {
  const flag =
    env.QA_DEV_MUTATIONS_ENABLED ?? process.env.QA_DEV_MUTATIONS_ENABLED;
  if (flag !== "true") {
    throw new ConvexError({
      code: "QA_DEV_MUTATIONS_DISABLED",
      message:
        "Development-only QA mutations are disabled. Set QA_DEV_MUTATIONS_ENABLED=true on the Morocco development Convex deployment.",
    });
  }
}

async function requireActiveProfessionByKey(
  ctx: QueryCtx | MutationCtx,
  key: string,
) {
  const row = await ctx.db
    .query("professions")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null || row.status !== "active") {
    qaError(
      "QA_CATALOG_MISSING",
      `Required active Profession with key "${key}" was not found. Seed taxonomies before running Step 9 QA.`,
    );
  }
  return row;
}

async function requireActiveSpecialtyByKey(
  ctx: QueryCtx | MutationCtx,
  key: string,
  label: string,
) {
  const row = await ctx.db
    .query("specialties")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null || row.status !== "active") {
    qaError(
      "QA_CATALOG_MISSING",
      `Required active ${label} with key "${key}" was not found. Seed taxonomies before running Step 9 QA.`,
    );
  }
  return row;
}

async function requireActiveLanguageByKey(
  ctx: QueryCtx | MutationCtx,
  key: string,
  label: string,
) {
  const row = await ctx.db
    .query("languages")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null || row.status !== "active") {
    qaError(
      "QA_CATALOG_MISSING",
      `Required active ${label} with key "${key}" was not found. Seed spoken languages before running Step 9 QA.`,
    );
  }
  return row;
}

async function requireActiveCompanyCategoryByKey(
  ctx: QueryCtx | MutationCtx,
  key: string,
) {
  const row = await ctx.db
    .query("companyCategories")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null || row.status !== "active") {
    qaError(
      "QA_CATALOG_MISSING",
      `Required active Company Category with key "${key}" was not found. Seed taxonomies before running Step 9 QA.`,
    );
  }
  return row;
}

async function requireActiveEquipmentTypeByKey(
  ctx: QueryCtx | MutationCtx,
  key: string,
) {
  const row = await ctx.db
    .query("equipmentTypes")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null || row.status !== "active") {
    qaError(
      "QA_CATALOG_MISSING",
      `Required active Equipment Type with key "${key}" was not found. Seed taxonomies before running Step 9 QA.`,
    );
  }
  return row;
}

async function requireActiveCityBySlug(
  ctx: QueryCtx | MutationCtx,
  slug: string,
) {
  const city = await ctx.db
    .query("cities")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  if (city === null || city.status !== "active") {
    qaError(
      "QA_GEOGRAPHY_MISSING",
      `Required active city with slug "${slug}" was not found. Seed geography before running Step 9 QA.`,
    );
  }
  return city;
}

async function resolveStep9Catalog(ctx: QueryCtx | MutationCtx) {
  const [
    profession,
    cardiology,
    generalMedicine,
    french,
    arabic,
    english,
    companyCategory,
    hospitalBed,
    agadir,
    casablanca,
    marrakech,
  ] = await Promise.all([
    requireActiveProfessionByKey(ctx, PROFESSION_KEY),
    requireActiveSpecialtyByKey(ctx, CARDIOLOGY_KEY, "Specialty Cardiologie"),
    requireActiveSpecialtyByKey(
      ctx,
      GENERAL_MEDICINE_KEY,
      "Specialty Médecine générale",
    ),
    requireActiveLanguageByKey(ctx, "french", "Language French"),
    requireActiveLanguageByKey(ctx, "arabic", "Language Arabic"),
    requireActiveLanguageByKey(ctx, "english", "Language English"),
    requireActiveCompanyCategoryByKey(ctx, COMPANY_CATEGORY_KEY),
    requireActiveEquipmentTypeByKey(ctx, EQUIPMENT_TYPE_KEY),
    requireActiveCityBySlug(ctx, CITY_AGADIR),
    requireActiveCityBySlug(ctx, CITY_CASABLANCA),
    requireActiveCityBySlug(ctx, CITY_MARRAKECH),
  ]);

  if (hospitalBed.nameFr !== "Lit médicalisé") {
    qaError(
      "QA_EQUIPMENT_MISMATCH",
      `Equipment Type key "${EQUIPMENT_TYPE_KEY}" exists but nameFr is "${hospitalBed.nameFr}", expected "Lit médicalisé".`,
    );
  }

  return {
    profession,
    cardiology,
    generalMedicine,
    languages: { french, arabic, english },
    companyCategory,
    hospitalBed,
    cities: { agadir, casablanca, marrakech },
  };
}

async function upsertProfessionalEntity(
  ctx: MutationCtx,
  args: {
    slug: string;
    displayName: string;
    profileStatus: "published" | "draft";
    headlineFr: string;
    headlineEn: string;
    headlineAr?: string;
  },
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("professionals")
    .withIndex("by_slug", (index) => index.eq("slug", args.slug))
    .unique();

  if (existing === null) {
    const id = await ctx.db.insert("professionals", {
      slug: args.slug,
      displayName: args.displayName,
      headlineFr: args.headlineFr,
      headlineEn: args.headlineEn,
      ...(args.headlineAr === undefined ? {} : { headlineAr: args.headlineAr }),
      profileStatus: args.profileStatus,
      verificationStatus: "unverified",
      ...(args.profileStatus === "published" ? { publishedAt: now } : {}),
      updatedAt: now,
    });
    return { id, created: true };
  }

  await ctx.db.patch("professionals", existing._id, {
    displayName: args.displayName,
    headlineFr: args.headlineFr,
    headlineEn: args.headlineEn,
    ...(args.headlineAr === undefined ? {} : { headlineAr: args.headlineAr }),
    profileStatus: args.profileStatus,
    verificationStatus: "unverified",
    ...(args.profileStatus === "published"
      ? { publishedAt: existing.publishedAt ?? now }
      : { publishedAt: undefined }),
    updatedAt: now,
  });
  return { id: existing._id, created: false };
}

async function upsertCompanyEntity(
  ctx: MutationCtx,
  args: {
    slug: string;
    displayName: string;
    profileStatus: "published" | "draft";
    headlineFr: string;
    headlineEn: string;
  },
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("companies")
    .withIndex("by_slug", (index) => index.eq("slug", args.slug))
    .unique();

  if (existing === null) {
    const id = await ctx.db.insert("companies", {
      slug: args.slug,
      displayName: args.displayName,
      headlineFr: args.headlineFr,
      headlineEn: args.headlineEn,
      profileStatus: args.profileStatus,
      verificationStatus: "unverified",
      ...(args.profileStatus === "published" ? { publishedAt: now } : {}),
      updatedAt: now,
    });
    return { id, created: true };
  }

  await ctx.db.patch("companies", existing._id, {
    displayName: args.displayName,
    headlineFr: args.headlineFr,
    headlineEn: args.headlineEn,
    profileStatus: args.profileStatus,
    verificationStatus: "unverified",
    ...(args.profileStatus === "published"
      ? { publishedAt: existing.publishedAt ?? now }
      : { publishedAt: undefined }),
    updatedAt: now,
  });
  return { id: existing._id, created: false };
}

async function upsertProfessionalProfession(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  professionId: Id<"professions">,
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("professionalProfessions")
    .withIndex("by_professional_and_profession", (index) =>
      index.eq("professionalId", professionalId).eq("professionId", professionId),
    )
    .unique();
  if (existing !== null) {
    await ctx.db.patch("professionalProfessions", existing._id, {
      isPrimary: true,
      status: "active",
      updatedAt: now,
    });
    return existing._id;
  }
  const rows = await ctx.db
    .query("professionalProfessions")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_PROFESSIONS);
  for (const row of rows) {
    if (row.status === "active" && row.isPrimary) {
      await ctx.db.patch("professionalProfessions", row._id, {
        isPrimary: false,
        updatedAt: now,
      });
    }
  }
  return await ctx.db.insert("professionalProfessions", {
    professionalId,
    professionId,
    isPrimary: true,
    status: "active",
    updatedAt: now,
  });
}

async function upsertProfessionalSpecialty(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  professionId: Id<"professions">,
  specialtyId: Id<"specialties">,
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("professionalSpecialties")
    .withIndex("by_professional_and_specialty", (index) =>
      index.eq("professionalId", professionalId).eq("specialtyId", specialtyId),
    )
    .unique();
  if (existing !== null) {
    await ctx.db.patch("professionalSpecialties", existing._id, {
      professionId,
      isPrimary: true,
      status: "active",
      updatedAt: now,
    });
    return existing._id;
  }
  return await ctx.db.insert("professionalSpecialties", {
    professionalId,
    professionId,
    specialtyId,
    isPrimary: true,
    status: "active",
    updatedAt: now,
  });
}

async function upsertProfessionalLanguage(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  languageId: Id<"languages">,
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("professionalLanguages")
    .withIndex("by_professional_and_language", (index) =>
      index.eq("professionalId", professionalId).eq("languageId", languageId),
    )
    .unique();
  if (existing !== null) {
    await ctx.db.patch("professionalLanguages", existing._id, {
      status: "active",
      updatedAt: now,
    });
    return existing._id;
  }
  return await ctx.db.insert("professionalLanguages", {
    professionalId,
    languageId,
    status: "active",
    updatedAt: now,
  });
}

async function ensurePrimaryPhysicalLocation(
  ctx: MutationCtx,
  args: {
    professionalId: Id<"professionals">;
    city: Doc<"cities">;
    addressLine1: string;
  },
) {
  const now = Date.now();
  const links = await ctx.db
    .query("professionalLocations")
    .withIndex("by_professional_and_status", (index) =>
      index.eq("professionalId", args.professionalId).eq("status", "active"),
    )
    .take(MAXIMUM_PROFESSIONAL_LOCATIONS);

  for (const link of links) {
    const location = await ctx.db.get("locations", link.locationId);
    if (
      location !== null &&
      location.status === "active" &&
      location.cityId === args.city._id
    ) {
      if (!link.isPrimary) {
        await ctx.db.patch("professionalLocations", link._id, {
          isPrimary: true,
          updatedAt: now,
        });
      }
      await ctx.db.patch("locations", location._id, {
        addressLine1: args.addressLine1,
        updatedAt: now,
      });
      return { locationId: location._id, linkId: link._id };
    }
  }

  for (const link of links) {
    await ctx.db.patch("professionalLocations", link._id, {
      status: "archived",
      isPrimary: false,
      updatedAt: now,
    });
  }

  const locationId = await insertPhysicalLocation(ctx, {
    regionId: args.city.regionId,
    provincePrefectureId: args.city.provincePrefectureId,
    cityId: args.city._id,
    addressLine1: args.addressLine1,
  });
  const linkId = await ctx.db.insert("professionalLocations", {
    professionalId: args.professionalId,
    locationId,
    isPrimary: true,
    status: "active",
    updatedAt: now,
  });
  return { locationId, linkId };
}

async function ensureCityServiceArea(
  ctx: MutationCtx,
  args: {
    professionalId: Id<"professionals">;
    city: Doc<"cities">;
  },
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("professionalServiceAreas")
    .withIndex("by_professional_and_city", (index) =>
      index.eq("professionalId", args.professionalId).eq("cityId", args.city._id),
    )
    .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS);
  const match = existing.find((row) => row.scopeLevel === "city");
  if (match !== undefined) {
    await ctx.db.patch("professionalServiceAreas", match._id, {
      regionId: args.city.regionId,
      provincePrefectureId: args.city.provincePrefectureId,
      cityId: args.city._id,
      scopeLevel: "city",
      status: "active",
      updatedAt: now,
    });
    return match._id;
  }
  return await ctx.db.insert("professionalServiceAreas", {
    professionalId: args.professionalId,
    scopeLevel: "city",
    regionId: args.city.regionId,
    provincePrefectureId: args.city.provincePrefectureId,
    cityId: args.city._id,
    status: "active",
    updatedAt: now,
  });
}

async function ensurePublicEmailContact(
  ctx: MutationCtx,
  args: {
    kind: "professional" | "company";
    ownerId: Id<"professionals"> | Id<"companies">;
    email: string;
  },
) {
  const now = Date.now();
  const value = sanitizeProviderContactValue("email", args.email, qaError);

  if (args.kind === "professional") {
    const professionalId = args.ownerId as Id<"professionals">;
    const rows = await ctx.db
      .query("professionalContactMethods")
      .withIndex("by_professional_and_type", (index) =>
        index.eq("professionalId", professionalId).eq("type", "email"),
      )
      .take(MAXIMUM_PROFESSIONAL_CONTACTS);
    const match = rows.find((row) => row.value === value);
    if (match !== undefined) {
      await ctx.db.patch("professionalContactMethods", match._id, {
        isPublic: true,
        isPrimary: true,
        status: "active",
        updatedAt: now,
      });
      return match._id;
    }
    return await ctx.db.insert("professionalContactMethods", {
      professionalId,
      type: "email",
      value,
      isPrimary: true,
      isPublic: true,
      status: "active",
      updatedAt: now,
    });
  }

  const companyId = args.ownerId as Id<"companies">;
  const rows = await ctx.db
    .query("companyContactMethods")
    .withIndex("by_company_and_type", (index) =>
      index.eq("companyId", companyId).eq("type", "email"),
    )
    .take(MAXIMUM_COMPANY_CONTACTS);
  const match = rows.find((row) => row.value === value);
  if (match !== undefined) {
    await ctx.db.patch("companyContactMethods", match._id, {
      isPublic: true,
      isPrimary: true,
      status: "active",
      updatedAt: now,
    });
    return match._id;
  }
  return await ctx.db.insert("companyContactMethods", {
    companyId,
    type: "email",
    value,
    isPrimary: true,
    isPublic: true,
    status: "active",
    updatedAt: now,
  });
}

async function upsertCompanyCategory(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  companyCategoryId: Id<"companyCategories">,
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("companyCategoryLinks")
    .withIndex("by_company_and_category", (index) =>
      index
        .eq("companyId", companyId)
        .eq("companyCategoryId", companyCategoryId),
    )
    .unique();
  if (existing !== null) {
    await ctx.db.patch("companyCategoryLinks", existing._id, {
      isPrimary: true,
      status: "active",
      updatedAt: now,
    });
    return existing._id;
  }
  const rows = await ctx.db
    .query("companyCategoryLinks")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_COMPANY_CATEGORIES);
  for (const row of rows) {
    if (row.status === "active" && row.isPrimary) {
      await ctx.db.patch("companyCategoryLinks", row._id, {
        isPrimary: false,
        updatedAt: now,
      });
    }
  }
  return await ctx.db.insert("companyCategoryLinks", {
    companyId,
    companyCategoryId,
    isPrimary: true,
    status: "active",
    updatedAt: now,
  });
}

async function upsertCompanyEquipment(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  equipmentTypeId: Id<"equipmentTypes">,
) {
  const now = Date.now();
  const existing = await ctx.db
    .query("companyEquipment")
    .withIndex("by_company_type_and_status", (index) =>
      index.eq("companyId", companyId).eq("equipmentTypeId", equipmentTypeId),
    )
    .first();
  const capabilities = {
    offersSale: false,
    offersRental: true,
    offersDelivery: true,
    offersInstallation: true,
    offersMaintenance: false,
  };
  const searchText = productSearchText(
    existing ?? {},
    await ctx.db.get("equipmentTypes", equipmentTypeId),
  );
  if (existing !== null) {
    await ctx.db.patch("companyEquipment", existing._id, {
      ...capabilities,
      searchText,
      status: "active",
      updatedAt: now,
    });
    return existing._id;
  }
  return await ctx.db.insert("companyEquipment", {
    companyId,
    equipmentTypeId,
    ...capabilities,
    searchText,
    status: "active",
    updatedAt: now,
  });
}

async function ensurePublicBranch(
  ctx: MutationCtx,
  args: {
    companyId: Id<"companies">;
    city: Doc<"cities">;
    addressLine1: string;
    branchLabel: string;
  },
) {
  const now = Date.now();
  const branches = await ctx.db
    .query("companyBranches")
    .withIndex("by_company_and_status", (index) =>
      index.eq("companyId", args.companyId).eq("status", "active"),
    )
    .take(MAXIMUM_COMPANY_BRANCHES);

  for (const branch of branches) {
    const location = await ctx.db.get("locations", branch.locationId);
    if (
      location !== null &&
      location.status === "active" &&
      location.cityId === args.city._id
    ) {
      await ctx.db.patch("companyBranches", branch._id, {
        branchLabel: args.branchLabel,
        isPrimary: true,
        isPublic: true,
        status: "active",
        updatedAt: now,
      });
      await ctx.db.patch("locations", location._id, {
        addressLine1: args.addressLine1,
        updatedAt: now,
      });
      return { branchId: branch._id, locationId: location._id };
    }
  }

  for (const branch of branches) {
    await ctx.db.patch("companyBranches", branch._id, {
      status: "archived",
      isPrimary: false,
      updatedAt: now,
    });
  }

  const locationId = await insertPhysicalLocation(ctx, {
    regionId: args.city.regionId,
    provincePrefectureId: args.city.provincePrefectureId,
    cityId: args.city._id,
    addressLine1: args.addressLine1,
  });
  const branchId = await ctx.db.insert("companyBranches", {
    companyId: args.companyId,
    locationId,
    branchLabel: args.branchLabel,
    isPrimary: true,
    isPublic: true,
    status: "active",
    updatedAt: now,
  });
  return { branchId, locationId };
}

async function ensureCompanyCityServiceArea(
  ctx: MutationCtx,
  args: {
    companyId: Id<"companies">;
    city: Doc<"cities">;
  },
) {
  const now = Date.now();
  const rows = await ctx.db
    .query("companyServiceAreas")
    .withIndex("by_company_and_status", (index) =>
      index.eq("companyId", args.companyId).eq("status", "active"),
    )
    .take(MAXIMUM_COMPANY_SERVICE_AREAS);
  const match = rows.find(
    (row) => row.scopeLevel === "city" && row.cityId === args.city._id,
  );
  if (match !== undefined) {
    await ctx.db.patch("companyServiceAreas", match._id, {
      regionId: args.city.regionId,
      provincePrefectureId: args.city.provincePrefectureId,
      cityId: args.city._id,
      scopeLevel: "city",
      status: "active",
      updatedAt: now,
    });
    return match._id;
  }
  return await ctx.db.insert("companyServiceAreas", {
    companyId: args.companyId,
    scopeLevel: "city",
    regionId: args.city.regionId,
    provincePrefectureId: args.city.provincePrefectureId,
    cityId: args.city._id,
    status: "active",
    updatedAt: now,
  });
}

const qaListingSummaryValidator = v.object({
  kind: v.union(v.literal("professional"), v.literal("company")),
  slug: v.string(),
  id: v.union(v.id("professionals"), v.id("companies")),
  profileStatus: v.union(v.literal("published"), v.literal("draft")),
  verificationStatus: v.literal("unverified"),
  created: v.boolean(),
});

const createResultValidator = v.object({
  catalog: v.object({
    professionKey: v.string(),
    professionSlug: v.string(),
    cardiologyKey: v.string(),
    cardiologySlug: v.string(),
    generalMedicineKey: v.string(),
    generalMedicineSlug: v.string(),
    languageKeys: v.array(v.string()),
    companyCategoryKey: v.string(),
    companyCategorySlug: v.string(),
    equipmentTypeKey: v.string(),
    equipmentTypeSlug: v.string(),
    citySlugs: v.object({
      agadir: v.string(),
      casablanca: v.string(),
      marrakech: v.string(),
    }),
  }),
  listings: v.array(qaListingSummaryValidator),
});

export const createStep9PublicDirectoryQaListings = internalMutation({
  args: {},
  returns: createResultValidator,
  handler: async (ctx) => {
    requireQaDevMutationsEnabled();
    const catalog = await resolveStep9Catalog(ctx);

    const publishedProfessional = await upsertProfessionalEntity(ctx, {
      slug: PUBLISHED_PROFESSIONAL_SLUG,
      displayName: "Dr QA Public Step 9",
      profileStatus: "published",
      headlineFr: "Médecin cardiologue — Profil QA Step 9",
      headlineEn: "Cardiologist — Step 9 QA Profile",
      headlineAr: "طبيب القلب — ملف اختبار Step 9",
    });
    await upsertProfessionalProfession(
      ctx,
      publishedProfessional.id,
      catalog.profession._id,
    );
    await upsertProfessionalSpecialty(
      ctx,
      publishedProfessional.id,
      catalog.profession._id,
      catalog.cardiology._id,
    );
    for (const language of [
      catalog.languages.french,
      catalog.languages.arabic,
      catalog.languages.english,
    ]) {
      await upsertProfessionalLanguage(
        ctx,
        publishedProfessional.id,
        language._id,
      );
    }
    await ensurePrimaryPhysicalLocation(ctx, {
      professionalId: publishedProfessional.id,
      city: catalog.cities.agadir,
      addressLine1: "QA Step 9 — Agadir physical (professional public)",
    });
    await ensureCityServiceArea(ctx, {
      professionalId: publishedProfessional.id,
      city: catalog.cities.casablanca,
    });
    await ensurePublicEmailContact(ctx, {
      kind: "professional",
      ownerId: publishedProfessional.id,
      email: "qa.public.professional@example.com",
    });

    const draftProfessional = await upsertProfessionalEntity(ctx, {
      slug: DRAFT_PROFESSIONAL_SLUG,
      displayName: "Dr QA Draft Step 9",
      profileStatus: "draft",
      headlineFr: "Médecin généraliste — Profil QA brouillon",
      headlineEn: "General Practitioner — Step 9 QA Draft",
    });
    await upsertProfessionalProfession(
      ctx,
      draftProfessional.id,
      catalog.profession._id,
    );
    await upsertProfessionalSpecialty(
      ctx,
      draftProfessional.id,
      catalog.profession._id,
      catalog.generalMedicine._id,
    );
    await upsertProfessionalLanguage(
      ctx,
      draftProfessional.id,
      catalog.languages.french._id,
    );
    await ensurePrimaryPhysicalLocation(ctx, {
      professionalId: draftProfessional.id,
      city: catalog.cities.marrakech,
      addressLine1: "QA Step 9 — Marrakech physical (professional draft)",
    });

    const publishedCompany = await upsertCompanyEntity(ctx, {
      slug: PUBLISHED_COMPANY_SLUG,
      displayName: "QA Medical Public Step 9",
      profileStatus: "published",
      headlineFr: "Location et services de matériel médical — QA Step 9",
      headlineEn: "Medical equipment services — Step 9 QA",
    });
    await upsertCompanyCategory(
      ctx,
      publishedCompany.id,
      catalog.companyCategory._id,
    );
    await upsertCompanyEquipment(
      ctx,
      publishedCompany.id,
      catalog.hospitalBed._id,
    );
    await ensurePublicBranch(ctx, {
      companyId: publishedCompany.id,
      city: catalog.cities.agadir,
      addressLine1: "QA Step 9 — Agadir branch (company public)",
      branchLabel: "QA Agadir",
    });
    await ensureCompanyCityServiceArea(ctx, {
      companyId: publishedCompany.id,
      city: catalog.cities.casablanca,
    });
    await ensurePublicEmailContact(ctx, {
      kind: "company",
      ownerId: publishedCompany.id,
      email: "qa.public.company@example.com",
    });

    const draftCompany = await upsertCompanyEntity(ctx, {
      slug: DRAFT_COMPANY_SLUG,
      displayName: "QA Medical Draft Step 9",
      profileStatus: "draft",
      headlineFr: "Entreprise médicale — Brouillon QA Step 9",
      headlineEn: "Medical Company — Step 9 Draft",
    });
    await upsertCompanyCategory(
      ctx,
      draftCompany.id,
      catalog.companyCategory._id,
    );
    await ensurePublicBranch(ctx, {
      companyId: draftCompany.id,
      city: catalog.cities.marrakech,
      addressLine1: "QA Step 9 — Marrakech branch (company draft)",
      branchLabel: "QA Marrakech",
    });

    return {
      catalog: {
        professionKey: catalog.profession.key,
        professionSlug: catalog.profession.slug,
        cardiologyKey: catalog.cardiology.key,
        cardiologySlug: catalog.cardiology.slug,
        generalMedicineKey: catalog.generalMedicine.key,
        generalMedicineSlug: catalog.generalMedicine.slug,
        languageKeys: [...LANGUAGE_KEYS],
        companyCategoryKey: catalog.companyCategory.key,
        companyCategorySlug: catalog.companyCategory.slug,
        equipmentTypeKey: catalog.hospitalBed.key,
        equipmentTypeSlug: catalog.hospitalBed.slug,
        citySlugs: {
          agadir: catalog.cities.agadir.slug,
          casablanca: catalog.cities.casablanca.slug,
          marrakech: catalog.cities.marrakech.slug,
        },
      },
      listings: [
        {
          kind: "professional" as const,
          slug: PUBLISHED_PROFESSIONAL_SLUG,
          id: publishedProfessional.id,
          profileStatus: "published" as const,
          verificationStatus: "unverified" as const,
          created: publishedProfessional.created,
        },
        {
          kind: "professional" as const,
          slug: DRAFT_PROFESSIONAL_SLUG,
          id: draftProfessional.id,
          profileStatus: "draft" as const,
          verificationStatus: "unverified" as const,
          created: draftProfessional.created,
        },
        {
          kind: "company" as const,
          slug: PUBLISHED_COMPANY_SLUG,
          id: publishedCompany.id,
          profileStatus: "published" as const,
          verificationStatus: "unverified" as const,
          created: publishedCompany.created,
        },
        {
          kind: "company" as const,
          slug: DRAFT_COMPANY_SLUG,
          id: draftCompany.id,
          profileStatus: "draft" as const,
          verificationStatus: "unverified" as const,
          created: draftCompany.created,
        },
      ],
    };
  },
});

const listingStatusValidator = v.object({
  kind: v.union(v.literal("professional"), v.literal("company")),
  slug: v.string(),
  id: v.union(v.id("professionals"), v.id("companies"), v.null()),
  profileStatus: v.union(
    v.literal("published"),
    v.literal("draft"),
    v.literal("pending_review"),
    v.literal("suspended"),
    v.literal("archived"),
    v.null(),
  ),
  verificationStatus: v.union(
    v.literal("unverified"),
    v.literal("identity_verified"),
    v.literal("professional_verified"),
    v.literal("company_verified"),
    v.null(),
  ),
});

export const getStep9PublicDirectoryQaListings = internalQuery({
  args: {},
  returns: v.object({
    listings: v.array(listingStatusValidator),
  }),
  handler: async (ctx) => {
    requireQaDevMutationsEnabled();
    const listings = [];
    for (const slug of QA_PROFESSIONAL_SLUGS) {
      const row = await ctx.db
        .query("professionals")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();
      listings.push({
        kind: "professional" as const,
        slug,
        id: row?._id ?? null,
        profileStatus: row?.profileStatus ?? null,
        verificationStatus: row?.verificationStatus ?? null,
      });
    }
    for (const slug of QA_COMPANY_SLUGS) {
      const row = await ctx.db
        .query("companies")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();
      listings.push({
        kind: "company" as const,
        slug,
        id: row?._id ?? null,
        profileStatus: row?.profileStatus ?? null,
        verificationStatus: row?.verificationStatus ?? null,
      });
    }
    return { listings };
  },
});

async function deleteProfessionalOwnedRows(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
) {
  const locationIds = new Set<Id<"locations">>();

  const professionRows = await ctx.db
    .query("professionalProfessions")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_PROFESSIONS);
  for (const row of professionRows) await ctx.db.delete("professionalProfessions", row._id);

  const specialtyRows = await ctx.db
    .query("professionalSpecialties")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_SPECIALTIES);
  for (const row of specialtyRows) await ctx.db.delete("professionalSpecialties", row._id);

  const languageRows = await ctx.db
    .query("professionalLanguages")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_LANGUAGES);
  for (const row of languageRows) await ctx.db.delete("professionalLanguages", row._id);

  const locationRows = await ctx.db
    .query("professionalLocations")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_LOCATIONS);
  for (const row of locationRows) {
    locationIds.add(row.locationId);
    await ctx.db.delete("professionalLocations", row._id);
  }

  const serviceAreaRows = await ctx.db
    .query("professionalServiceAreas")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS);
  for (const row of serviceAreaRows) {
    await ctx.db.delete("professionalServiceAreas", row._id);
  }

  const contactRows = await ctx.db
    .query("professionalContactMethods")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_CONTACTS);
  for (const row of contactRows) {
    await ctx.db.delete("professionalContactMethods", row._id);
  }

  await ctx.db.delete("professionals", professionalId);

  for (const locationId of locationIds) {
    const stillLinked = await ctx.db
      .query("professionalLocations")
      .withIndex("by_location", (index) => index.eq("locationId", locationId))
      .take(1);
    const branchLinked = await ctx.db
      .query("companyBranches")
      .withIndex("by_location", (index) => index.eq("locationId", locationId))
      .take(1);
    if (stillLinked.length === 0 && branchLinked.length === 0) {
      await ctx.db.delete("locations", locationId);
    }
  }
}

async function deleteCompanyOwnedRows(
  ctx: MutationCtx,
  companyId: Id<"companies">,
) {
  const locationIds = new Set<Id<"locations">>();

  const categoryRows = await ctx.db
    .query("companyCategoryLinks")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_COMPANY_CATEGORIES);
  for (const row of categoryRows) await ctx.db.delete("companyCategoryLinks", row._id);

  const equipmentRows = await ctx.db
    .query("companyEquipment")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_COMPANY_EQUIPMENT);
  for (const row of equipmentRows) await ctx.db.delete("companyEquipment", row._id);

  const branchRows = await ctx.db
    .query("companyBranches")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_COMPANY_BRANCHES);
  for (const row of branchRows) {
    locationIds.add(row.locationId);
    await ctx.db.delete("companyBranches", row._id);
  }

  const serviceAreaRows = await ctx.db
    .query("companyServiceAreas")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_COMPANY_SERVICE_AREAS);
  for (const row of serviceAreaRows) {
    await ctx.db.delete("companyServiceAreas", row._id);
  }

  const contactRows = await ctx.db
    .query("companyContactMethods")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_COMPANY_CONTACTS);
  for (const row of contactRows) {
    await ctx.db.delete("companyContactMethods", row._id);
  }

  await ctx.db.delete("companies", companyId);

  for (const locationId of locationIds) {
    const stillLinked = await ctx.db
      .query("professionalLocations")
      .withIndex("by_location", (index) => index.eq("locationId", locationId))
      .take(1);
    const branchLinked = await ctx.db
      .query("companyBranches")
      .withIndex("by_location", (index) => index.eq("locationId", locationId))
      .take(1);
    if (stillLinked.length === 0 && branchLinked.length === 0) {
      await ctx.db.delete("locations", locationId);
    }
  }
}

export const cleanupStep9PublicDirectoryQaListings = internalMutation({
  args: {},
  returns: v.object({
    removedProfessionalSlugs: v.array(v.string()),
    removedCompanySlugs: v.array(v.string()),
  }),
  handler: async (ctx) => {
    requireQaDevMutationsEnabled();
    const removedProfessionalSlugs: string[] = [];
    const removedCompanySlugs: string[] = [];

    for (const slug of QA_PROFESSIONAL_SLUGS) {
      const row = await ctx.db
        .query("professionals")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();
      if (row !== null) {
        await deleteProfessionalOwnedRows(ctx, row._id);
        removedProfessionalSlugs.push(slug);
      }
    }

    for (const slug of QA_COMPANY_SLUGS) {
      const row = await ctx.db
        .query("companies")
        .withIndex("by_slug", (index) => index.eq("slug", slug))
        .unique();
      if (row !== null) {
        await deleteCompanyOwnedRows(ctx, row._id);
        removedCompanySlugs.push(slug);
      }
    }

    return { removedProfessionalSlugs, removedCompanySlugs };
  },
});
