import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";

import { productSearchTerms } from "../../domain/product-search.ts";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { query } from "../_generated/server";
import { equipmentSlug, hasOwnEquipmentContent } from "../companies/equipmentHelpers";
import {
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CATEGORIES,
  MAXIMUM_COMPANY_EQUIPMENT,
  MAXIMUM_COMPANY_SERVICE_AREAS,
  MAXIMUM_COMPANY_SERVICES,
} from "../companies/helpers";
import { appLocaleValidator } from "../localization";
import {
  MAXIMUM_PROFESSIONAL_LOCATIONS,
  MAXIMUM_PROFESSIONAL_SERVICE_AREAS,
  MAXIMUM_PROFESSIONAL_SERVICES,
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
} from "../professionals/helpers";
import {
  loadPublicCompanyCard,
  loadPublicProduct,
  loadPublicProductsOfType,
  loadPublicProfessionalCard,
  searchPublicProducts,
} from "./present";
import {
  publicCompanyCardValidator,
  publicProductSearchValidator,
  publicProductValidator,
  publicProductWithCompanyValidator,
  publicProfessionalCardValidator,
} from "./validators";

const MAXIMUM_PUBLIC_PAGE_SIZE = 24;
const MAXIMUM_SEARCH_LENGTH = 120;

function normalizeSlug(value: string | undefined) {
  if (value === undefined) return undefined;
  const slug = value.trim();
  return isValidSlug(slug) ? slug : null;
}

function normalizeSearch(value: string | undefined) {
  if (value === undefined) return undefined;
  const search = value.trim();
  return search.length >= 2 && search.length <= MAXIMUM_SEARCH_LENGTH
    ? search
    : null;
}

function normalizedSearchTokens(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .split(/\s+/u)
    .filter(Boolean);
}

/**
 * Convex full-text search matches any query term. Seed it with the longest
 * term, then require every normalized term against the public display name.
 * This preserves the indexed candidate path while giving directory search
 * predictable AND semantics.
 */
function searchIndexSeed(value: string) {
  const [seed] = normalizedSearchTokens(value).sort(
    (left, right) => right.length - left.length,
  );
  return seed ?? value;
}

function professionalNameMatchesSearch(displayName: string, value: string) {
  const normalizedName = displayName.normalize("NFKC").toLowerCase();
  return normalizedSearchTokens(value).every((term) =>
    normalizedName.includes(term),
  );
}

function assertPageSize(paginationOpts: { numItems: number }) {
  if (
    !Number.isSafeInteger(paginationOpts.numItems) ||
    paginationOpts.numItems < 1 ||
    paginationOpts.numItems > MAXIMUM_PUBLIC_PAGE_SIZE
  ) {
    throw new ConvexError({
      code: "INVALID_PUBLIC_PAGE_SIZE",
      message: `Public pages must request between 1 and ${MAXIMUM_PUBLIC_PAGE_SIZE} items.`,
    });
  }
}

function emptyPage(cursor: string | null) {
  return { page: [], isDone: true, continueCursor: cursor ?? "" };
}

type CandidatePage<T> = {
  page: T[];
  isDone: boolean;
  continueCursor: string;
};

/**
 * Project exactly one indexed candidate page. Convex permits only one paginated
 * database query per function invocation, so secondary filters may underfill a
 * page. The returned opaque cursor still advances over every candidate without
 * skipping rows; callers can continue until `isDone`.
 */
async function collectFilteredPage<TCandidate, TResult>(args: {
  paginationOpts: { cursor: string | null; numItems: number };
  fetchCandidates: (opts: {
    cursor: string | null;
    numItems: number;
  }) => Promise<CandidatePage<TCandidate>>;
  project: (candidate: TCandidate) => Promise<TResult | null>;
}): Promise<CandidatePage<TResult>> {
  const result = await args.fetchCandidates(args.paginationOpts);
  const page: TResult[] = [];
  for (const candidate of result.page) {
    const projected = await args.project(candidate);
    if (projected !== null) page.push(projected);
  }

  return {
    page,
    isDone: result.isDone,
    continueCursor: result.continueCursor,
  };
}

async function activeProfessionBySlug(
  ctx: QueryCtx,
  slug: string | undefined,
) {
  const normalized = normalizeSlug(slug);
  if (normalized === undefined) return undefined;
  if (normalized === null) return null;
  const row = await ctx.db
    .query("professions")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  return row?.status === "active" ? row : null;
}

async function activeSpecialtyBySlug(
  ctx: QueryCtx,
  slug: string | undefined,
) {
  const normalized = normalizeSlug(slug);
  if (normalized === undefined) return undefined;
  if (normalized === null) return null;
  const row = await ctx.db
    .query("specialties")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  return row?.status === "active" ? row : null;
}

async function activeServiceBySlug(ctx: QueryCtx, slug: string | undefined) {
  const normalized = normalizeSlug(slug);
  if (normalized === undefined) return undefined;
  if (normalized === null) return null;
  const row = await ctx.db
    .query("services")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  return row?.status === "active" ? row : null;
}

async function activeCompanyCategoryBySlug(
  ctx: QueryCtx,
  slug: string | undefined,
) {
  const normalized = normalizeSlug(slug);
  if (normalized === undefined) return undefined;
  if (normalized === null) return null;
  const row = await ctx.db
    .query("companyCategories")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  return row?.status === "active" ? row : null;
}

async function activeEquipmentTypeBySlug(
  ctx: QueryCtx,
  slug: string | undefined,
) {
  const normalized = normalizeSlug(slug);
  if (normalized === undefined) return undefined;
  if (normalized === null) return null;
  const row = await ctx.db
    .query("equipmentTypes")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  return row?.status === "active" ? row : null;
}

async function activeCityBySlug(ctx: QueryCtx, slug: string | undefined) {
  const normalized = normalizeSlug(slug);
  if (normalized === undefined) return undefined;
  if (normalized === null) return null;
  const city = await ctx.db
    .query("cities")
    .withIndex("by_slug", (index) => index.eq("slug", normalized))
    .unique();
  return city?.status === "active" ? city : null;
}

async function activeLanguageByKey(ctx: QueryCtx, key: string | undefined) {
  if (key === undefined) return undefined;
  const normalized = key.trim();
  if (normalized.length === 0 || normalized.length > 32) return null;
  const language = await ctx.db
    .query("languages")
    .withIndex("by_key", (index) => index.eq("key", normalized))
    .unique();
  return language?.status === "active" ? language : null;
}

async function activeProfessionalRelation(
  ctx: QueryCtx,
  professionalId: Id<"professionals">,
  relation:
    | { kind: "profession"; id: Id<"professions"> }
    | { kind: "specialty"; id: Id<"specialties"> }
    | { kind: "service"; id: Id<"services"> }
    | { kind: "language"; id: Id<"languages"> },
) {
  if (relation.kind === "profession") {
    const row = await ctx.db
      .query("professionalProfessions")
      .withIndex("by_professional_and_profession", (index) =>
        index
          .eq("professionalId", professionalId)
          .eq("professionId", relation.id),
      )
      .unique();
    return row?.status === "active";
  }
  if (relation.kind === "specialty") {
    const row = await ctx.db
      .query("professionalSpecialties")
      .withIndex("by_professional_and_specialty", (index) =>
        index
          .eq("professionalId", professionalId)
          .eq("specialtyId", relation.id),
      )
      .unique();
    return row?.status === "active";
  }
  if (relation.kind === "service") {
    const row = await ctx.db
      .query("professionalServices")
      .withIndex("by_professional_and_service", (index) =>
        index
          .eq("professionalId", professionalId)
          .eq("serviceId", relation.id),
      )
      .unique();
    return row?.status === "active";
  }
  const row = await ctx.db
    .query("professionalLanguages")
    .withIndex("by_professional_and_language", (index) =>
      index
        .eq("professionalId", professionalId)
        .eq("languageId", relation.id),
    )
    .unique();
  return row?.status === "active";
}

async function professionalHasPhysicalCity(
  ctx: QueryCtx,
  professionalId: Id<"professionals">,
  cityId: Id<"cities">,
) {
  const rows = await ctx.db
    .query("professionalLocations")
    .withIndex("by_professional_and_status", (index) =>
      index.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(MAXIMUM_PROFESSIONAL_LOCATIONS);
  const locations = await Promise.all(
    rows.map((row) => ctx.db.get("locations", row.locationId)),
  );
  return locations.some(
    (location) =>
      location?.status === "active" && location.cityId === cityId,
  );
}

async function professionalHasServiceAreaCity(
  ctx: QueryCtx,
  professionalId: Id<"professionals">,
  cityId: Id<"cities">,
) {
  const rows = await ctx.db
    .query("professionalServiceAreas")
    .withIndex("by_professional_and_city", (index) =>
      index.eq("professionalId", professionalId).eq("cityId", cityId),
    )
    .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS);
  return rows.some((row) => row.status === "active");
}

async function professionalCandidates(
  ctx: QueryCtx,
  args: {
    searchText?: string;
    profession?: Doc<"professions">;
    specialty?: Doc<"specialties">;
    service?: Doc<"services">;
    language?: Doc<"languages">;
    serviceAreaCity?: Doc<"cities">;
    physicalCity?: Doc<"cities">;
    paginationOpts: { cursor: string | null; numItems: number };
  },
) {
  if (args.searchText) {
    return await ctx.db
      .query("professionals")
      .withSearchIndex("search_display_name", (index) =>
        index
          .search("displayName", searchIndexSeed(args.searchText!))
          .eq("profileStatus", "published"),
      )
      .paginate(args.paginationOpts);
  }
  if (args.specialty) {
    const result = await ctx.db
      .query("professionalSpecialties")
      .withIndex("by_specialty_and_status", (index) =>
        index.eq("specialtyId", args.specialty!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("professionals", row.professionalId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"professionals"> => row !== null),
    };
  }
  if (args.profession) {
    const result = await ctx.db
      .query("professionalProfessions")
      .withIndex("by_profession_and_status", (index) =>
        index.eq("professionId", args.profession!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("professionals", row.professionalId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"professionals"> => row !== null),
    };
  }
  if (args.service) {
    const result = await ctx.db
      .query("professionalServices")
      .withIndex("by_service_and_status", (index) =>
        index.eq("serviceId", args.service!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("professionals", row.professionalId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"professionals"> => row !== null),
    };
  }
  if (args.language) {
    const result = await ctx.db
      .query("professionalLanguages")
      .withIndex("by_language_and_status", (index) =>
        index.eq("languageId", args.language!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("professionals", row.professionalId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"professionals"> => row !== null),
    };
  }
  if (args.serviceAreaCity) {
    const result = await ctx.db
      .query("professionalServiceAreas")
      .withIndex("by_city_and_status", (index) =>
        index.eq("cityId", args.serviceAreaCity!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("professionals", row.professionalId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"professionals"> => row !== null),
    };
  }
  if (args.physicalCity) {
    const locations = await ctx.db
      .query("locations")
      .withIndex("by_city_and_status", (index) =>
        index.eq("cityId", args.physicalCity!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const professionals: Doc<"professionals">[] = [];
    const seen = new Set<string>();
    for (const location of locations.page) {
      const links = await ctx.db
        .query("professionalLocations")
        .withIndex("by_location_and_status", (index) =>
          index.eq("locationId", location._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_LOCATIONS);
      for (const link of links) {
        if (seen.has(link.professionalId)) continue;
        seen.add(link.professionalId);
        const professional = await ctx.db.get(
          "professionals",
          link.professionalId,
        );
        if (professional !== null) professionals.push(professional);
      }
    }
    return { ...locations, page: professionals };
  }
  return await ctx.db
    .query("professionals")
    .withIndex("by_profile_status_and_updated", (index) =>
      index.eq("profileStatus", "published"),
    )
    .order("desc")
    .paginate(args.paginationOpts);
}

export const listPublishedProfessionalCards = query({
  args: {
    locale: appLocaleValidator,
    searchText: v.optional(v.string()),
    professionSlug: v.optional(v.string()),
    specialtySlug: v.optional(v.string()),
    serviceSlug: v.optional(v.string()),
    physicalCitySlug: v.optional(v.string()),
    serviceAreaCitySlug: v.optional(v.string()),
    languageKey: v.optional(v.string()),
    verified: v.optional(v.boolean()),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(publicProfessionalCardValidator),
  handler: async (ctx, args) => {
    assertPageSize(args.paginationOpts);
    const searchText = normalizeSearch(args.searchText);
    if (searchText === null) return emptyPage(args.paginationOpts.cursor);
    const [profession, specialty, service, physicalCity, serviceAreaCity, language] =
      await Promise.all([
        activeProfessionBySlug(ctx, args.professionSlug),
        activeSpecialtyBySlug(ctx, args.specialtySlug),
        activeServiceBySlug(ctx, args.serviceSlug),
        activeCityBySlug(ctx, args.physicalCitySlug),
        activeCityBySlug(ctx, args.serviceAreaCitySlug),
        activeLanguageByKey(ctx, args.languageKey),
      ]);
    if (
      profession === null ||
      specialty === null ||
      service === null ||
      physicalCity === null ||
      serviceAreaCity === null ||
      language === null
    ) {
      return emptyPage(args.paginationOpts.cursor);
    }
    return await collectFilteredPage({
      paginationOpts: args.paginationOpts,
      fetchCandidates: (paginationOpts) =>
        professionalCandidates(ctx, {
          ...(searchText ? { searchText } : {}),
          ...(profession ? { profession } : {}),
          ...(specialty ? { specialty } : {}),
          ...(service ? { service } : {}),
          ...(language ? { language } : {}),
          ...(serviceAreaCity ? { serviceAreaCity } : {}),
          ...(physicalCity ? { physicalCity } : {}),
          paginationOpts,
        }),
      project: async (professional) => {
        if (professional.profileStatus !== "published") return null;
        if (
          searchText &&
          !professionalNameMatchesSearch(professional.displayName, searchText)
        ) {
          return null;
        }
        if (
          args.verified &&
          professional.verificationStatus !== "professional_verified"
        ) {
          return null;
        }
        const checks = await Promise.all([
          profession
            ? activeProfessionalRelation(ctx, professional._id, {
                kind: "profession",
                id: profession._id,
              })
            : true,
          specialty
            ? activeProfessionalRelation(ctx, professional._id, {
                kind: "specialty",
                id: specialty._id,
              })
            : true,
          service
            ? activeProfessionalRelation(ctx, professional._id, {
                kind: "service",
                id: service._id,
              })
            : true,
          language
            ? activeProfessionalRelation(ctx, professional._id, {
                kind: "language",
                id: language._id,
              })
            : true,
          physicalCity
            ? professionalHasPhysicalCity(
                ctx,
                professional._id,
                physicalCity._id,
              )
            : true,
          serviceAreaCity
            ? professionalHasServiceAreaCity(
                ctx,
                professional._id,
                serviceAreaCity._id,
              )
            : true,
        ]);
        return checks.every(Boolean)
          ? await loadPublicProfessionalCard(ctx, professional, args.locale)
          : null;
      },
    });
  },
});

async function activeCompanyRelation(
  ctx: QueryCtx,
  companyId: Id<"companies">,
  relation:
    | { kind: "category"; id: Id<"companyCategories"> }
    | { kind: "service"; id: Id<"services"> }
    | { kind: "equipment"; id: Id<"equipmentTypes"> },
) {
  if (relation.kind === "category") {
    const row = await ctx.db
      .query("companyCategoryLinks")
      .withIndex("by_company_and_category", (index) =>
        index
          .eq("companyId", companyId)
          .eq("companyCategoryId", relation.id),
      )
      .unique();
    return row?.status === "active";
  }
  if (relation.kind === "service") {
    const row = await ctx.db
      .query("companyServices")
      .withIndex("by_company_and_service", (index) =>
        index.eq("companyId", companyId).eq("serviceId", relation.id),
      )
      .unique();
    return row?.status === "active";
  }
  return (await firstActiveEquipment(ctx, companyId, relation.id)) !== null;
}

/** A Company can list several products of one Equipment Type; this is the first active one. */
async function firstActiveEquipment(
  ctx: QueryCtx,
  companyId: Id<"companies">,
  equipmentTypeId: Id<"equipmentTypes">,
) {
  return await ctx.db
    .query("companyEquipment")
    .withIndex("by_company_type_and_status", (index) =>
      index
        .eq("companyId", companyId)
        .eq("equipmentTypeId", equipmentTypeId)
        .eq("status", "active"),
    )
    .first();
}

async function companyHasPhysicalCity(
  ctx: QueryCtx,
  companyId: Id<"companies">,
  cityId: Id<"cities">,
) {
  const branches = await ctx.db
    .query("companyBranches")
    .withIndex("by_company_and_status", (index) =>
      index.eq("companyId", companyId).eq("status", "active"),
    )
    .take(MAXIMUM_COMPANY_BRANCHES);
  const locations = await Promise.all(
    branches
      .filter((branch) => branch.isPublic)
      .map((branch) => ctx.db.get("locations", branch.locationId)),
  );
  return locations.some(
    (location) =>
      location?.status === "active" && location.cityId === cityId,
  );
}

async function companyHasServiceAreaCity(
  ctx: QueryCtx,
  companyId: Id<"companies">,
  cityId: Id<"cities">,
) {
  const rows = await ctx.db
    .query("companyServiceAreas")
    .withIndex("by_company_and_status", (index) =>
      index.eq("companyId", companyId).eq("status", "active"),
    )
    .take(MAXIMUM_COMPANY_SERVICE_AREAS);
  return rows.some((row) => row.cityId === cityId);
}

async function companyHasCapabilities(
  ctx: QueryCtx,
  companyId: Id<"companies">,
  capabilities: {
    sale: boolean;
    rental: boolean;
    delivery: boolean;
    installation: boolean;
    maintenance: boolean;
  },
  equipmentTypeId?: Id<"equipmentTypes">,
) {
  if (!Object.values(capabilities).some(Boolean)) return true;
  const equipment = await ctx.db
    .query("companyEquipment")
    .withIndex("by_company_and_status", (index) =>
      index.eq("companyId", companyId).eq("status", "active"),
    )
    .take(MAXIMUM_COMPANY_EQUIPMENT);
  return equipment.some(
    (row) =>
      (equipmentTypeId === undefined ||
        row.equipmentTypeId === equipmentTypeId) &&
      (!capabilities.sale || row.offersSale) &&
      (!capabilities.rental || row.offersRental) &&
      (!capabilities.delivery || row.offersDelivery) &&
      (!capabilities.installation || row.offersInstallation) &&
      (!capabilities.maintenance || row.offersMaintenance),
  );
}

async function companyCandidates(
  ctx: QueryCtx,
  args: {
    searchText?: string;
    category?: Doc<"companyCategories">;
    service?: Doc<"services">;
    equipment?: Doc<"equipmentTypes">;
    serviceAreaCity?: Doc<"cities">;
    physicalCity?: Doc<"cities">;
    paginationOpts: { cursor: string | null; numItems: number };
  },
) {
  if (args.searchText) {
    return await ctx.db
      .query("companies")
      .withSearchIndex("search_display_name", (index) =>
        index
          .search("displayName", args.searchText!)
          .eq("profileStatus", "published"),
      )
      .paginate(args.paginationOpts);
  }
  if (args.equipment) {
    const result = await ctx.db
      .query("companyEquipment")
      .withIndex("by_equipment_type_and_status", (index) =>
        index.eq("equipmentTypeId", args.equipment!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    // Only the first product of a Company stands for it, or the Company would
    // be listed once per product, on this page or a later one.
    const rows = await Promise.all(
      result.page.map(async (row) =>
        (await firstActiveEquipment(ctx, row.companyId, row.equipmentTypeId))?._id === row._id
          ? await ctx.db.get("companies", row.companyId)
          : null,
      ),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"companies"> => row !== null),
    };
  }
  if (args.service) {
    const result = await ctx.db
      .query("companyServices")
      .withIndex("by_service_and_status", (index) =>
        index.eq("serviceId", args.service!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("companies", row.companyId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"companies"> => row !== null),
    };
  }
  if (args.category) {
    const result = await ctx.db
      .query("companyCategoryLinks")
      .withIndex("by_category_and_status", (index) =>
        index.eq("companyCategoryId", args.category!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("companies", row.companyId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"companies"> => row !== null),
    };
  }
  if (args.serviceAreaCity) {
    const result = await ctx.db
      .query("companyServiceAreas")
      .withIndex("by_city_and_status", (index) =>
        index.eq("cityId", args.serviceAreaCity!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const rows = await Promise.all(
      result.page.map((row) => ctx.db.get("companies", row.companyId)),
    );
    return {
      ...result,
      page: rows.filter((row): row is Doc<"companies"> => row !== null),
    };
  }
  if (args.physicalCity) {
    const locations = await ctx.db
      .query("locations")
      .withIndex("by_city_and_status", (index) =>
        index.eq("cityId", args.physicalCity!._id).eq("status", "active"),
      )
      .paginate(args.paginationOpts);
    const companies: Doc<"companies">[] = [];
    const seen = new Set<string>();
    for (const location of locations.page) {
      const branches = await ctx.db
        .query("companyBranches")
        .withIndex("by_location", (index) =>
          index.eq("locationId", location._id),
        )
        .take(MAXIMUM_COMPANY_BRANCHES);
      for (const branch of branches) {
        if (branch.status !== "active" || !branch.isPublic) continue;
        if (seen.has(branch.companyId)) continue;
        seen.add(branch.companyId);
        const company = await ctx.db.get("companies", branch.companyId);
        if (company !== null) companies.push(company);
      }
    }
    return { ...locations, page: companies };
  }
  return await ctx.db
    .query("companies")
    .withIndex("by_profile_status_and_updated", (index) =>
      index.eq("profileStatus", "published"),
    )
    .order("desc")
    .paginate(args.paginationOpts);
}

/** The product page of one published Company; null when either is not public. */
export const getPublishedProduct = query({
  args: { companySlug: v.string(), productSlug: v.string(), locale: appLocaleValidator },
  returns: v.union(publicProductValidator, v.null()),
  handler: async (ctx, args) => {
    const companySlug = normalizeSlug(args.companySlug);
    const productSlug = normalizeSlug(args.productSlug);
    if (!companySlug || !productSlug) return null;
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", companySlug))
      .unique();
    if (company?.profileStatus !== "published") return null;
    return await loadPublicProduct(ctx, company, productSlug, args.locale);
  },
});

/** Latest products of one Equipment Type, shown above the Companies that offer it. */
export const listPublishedProductsOfType = query({
  args: { equipmentTypeSlug: v.string(), locale: appLocaleValidator },
  returns: v.array(publicProductWithCompanyValidator),
  handler: async (ctx, args) => {
    const type = await activeEquipmentTypeBySlug(ctx, args.equipmentTypeSlug);
    return type ? await loadPublicProductsOfType(ctx, type, args.locale) : [];
  },
});

/** Products of published Companies found by name or brand, optionally in one city. */
export const searchPublishedProducts = query({
  args: {
    searchText: v.string(),
    physicalCitySlug: v.optional(v.string()),
    locale: appLocaleValidator,
  },
  returns: publicProductSearchValidator,
  handler: async (ctx, args) => {
    const searchText = normalizeSearch(args.searchText);
    const city = await activeCityBySlug(ctx, args.physicalCitySlug);
    if (!searchText || city === null) return { items: [], hasMore: false };
    return await searchPublicProducts(
      ctx,
      productSearchTerms(searchText),
      async (company) =>
        city === undefined || (await companyHasPhysicalCity(ctx, company._id, city._id)),
      args.locale,
    );
  },
});

const companyCapabilitiesValidator = v.object({
  sale: v.boolean(),
  rental: v.boolean(),
  delivery: v.boolean(),
  installation: v.boolean(),
  maintenance: v.boolean(),
});

export const listPublishedCompanyCards = query({
  args: {
    locale: appLocaleValidator,
    searchText: v.optional(v.string()),
    categorySlug: v.optional(v.string()),
    serviceSlug: v.optional(v.string()),
    equipmentTypeSlug: v.optional(v.string()),
    physicalCitySlug: v.optional(v.string()),
    serviceAreaCitySlug: v.optional(v.string()),
    verified: v.optional(v.boolean()),
    capabilities: companyCapabilitiesValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(publicCompanyCardValidator),
  handler: async (ctx, args) => {
    assertPageSize(args.paginationOpts);
    const searchText = normalizeSearch(args.searchText);
    if (searchText === null) return emptyPage(args.paginationOpts.cursor);
    const [category, service, equipment, physicalCity, serviceAreaCity] =
      await Promise.all([
        activeCompanyCategoryBySlug(ctx, args.categorySlug),
        activeServiceBySlug(ctx, args.serviceSlug),
        activeEquipmentTypeBySlug(ctx, args.equipmentTypeSlug),
        activeCityBySlug(ctx, args.physicalCitySlug),
        activeCityBySlug(ctx, args.serviceAreaCitySlug),
      ]);
    if (
      category === null ||
      service === null ||
      equipment === null ||
      physicalCity === null ||
      serviceAreaCity === null
    ) {
      return emptyPage(args.paginationOpts.cursor);
    }
    return await collectFilteredPage({
      paginationOpts: args.paginationOpts,
      fetchCandidates: (paginationOpts) =>
        companyCandidates(ctx, {
          ...(searchText ? { searchText } : {}),
          ...(category ? { category } : {}),
          ...(service ? { service } : {}),
          ...(equipment ? { equipment } : {}),
          ...(serviceAreaCity ? { serviceAreaCity } : {}),
          ...(physicalCity ? { physicalCity } : {}),
          paginationOpts,
        }),
      project: async (company) => {
        if (company.profileStatus !== "published") return null;
        if (args.verified && company.verificationStatus !== "company_verified") {
          return null;
        }
        const checks = await Promise.all([
          category
            ? activeCompanyRelation(ctx, company._id, {
                kind: "category",
                id: category._id,
              })
            : true,
          service
            ? activeCompanyRelation(ctx, company._id, {
                kind: "service",
                id: service._id,
              })
            : true,
          equipment
            ? activeCompanyRelation(ctx, company._id, {
                kind: "equipment",
                id: equipment._id,
              })
            : true,
          physicalCity
            ? companyHasPhysicalCity(ctx, company._id, physicalCity._id)
            : true,
          serviceAreaCity
            ? companyHasServiceAreaCity(ctx, company._id, serviceAreaCity._id)
            : true,
          companyHasCapabilities(
            ctx,
            company._id,
            args.capabilities,
            equipment?._id,
          ),
        ]);
        return checks.every(Boolean)
          ? await loadPublicCompanyCard(ctx, company, args.locale)
          : null;
      },
    });
  },
});

const publicProfessionalSitemapEntryValidator = v.object({
  slug: v.string(),
  specialtySlugs: v.array(v.string()),
  serviceSlugs: v.array(v.string()),
  physicalCitySlugs: v.array(v.string()),
});

const publicCompanySitemapEntryValidator = v.object({
  slug: v.string(),
  categorySlugs: v.array(v.string()),
  serviceSlugs: v.array(v.string()),
  equipmentTypeSlugs: v.array(v.string()),
  productSlugs: v.array(v.string()),
  physicalCitySlugs: v.array(v.string()),
});

function assertSitemapPageSize(paginationOpts: { numItems: number }) {
  if (
    !Number.isSafeInteger(paginationOpts.numItems) ||
    paginationOpts.numItems < 1 ||
    paginationOpts.numItems > 24
  ) {
    throw new ConvexError({
      code: "INVALID_SITEMAP_PAGE_SIZE",
      message: "Sitemap pages must request between 1 and 24 items.",
    });
  }
}

export const listPublishedProfessionalSitemapEntries = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(publicProfessionalSitemapEntryValidator),
  handler: async (ctx, args) => {
    assertSitemapPageSize(args.paginationOpts);
    const result = await ctx.db
      .query("professionals")
      .withIndex("by_profile_status_and_updated", (index) =>
        index.eq("profileStatus", "published"),
      )
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (professional) => {
          const [specialtyLinks, serviceLinks, locationLinks] =
            await Promise.all([
              ctx.db
                .query("professionalSpecialties")
                .withIndex("by_professional_and_status", (index) =>
                  index
                    .eq("professionalId", professional._id)
                    .eq("status", "active"),
                )
                .take(MAXIMUM_PROFESSIONAL_SPECIALTIES),
              ctx.db
                .query("professionalServices")
                .withIndex("by_professional_and_status", (index) =>
                  index
                    .eq("professionalId", professional._id)
                    .eq("status", "active"),
                )
                .take(MAXIMUM_PROFESSIONAL_SERVICES),
              ctx.db
                .query("professionalLocations")
                .withIndex("by_professional_and_status", (index) =>
                  index
                    .eq("professionalId", professional._id)
                    .eq("status", "active"),
                )
                .take(MAXIMUM_PROFESSIONAL_LOCATIONS),
            ]);
          const [specialties, services, locations] = await Promise.all([
            Promise.all(
              specialtyLinks.map((link) =>
                ctx.db.get("specialties", link.specialtyId),
              ),
            ),
            Promise.all(
              serviceLinks.map((link) => ctx.db.get("services", link.serviceId)),
            ),
            Promise.all(
              locationLinks.map((link) =>
                ctx.db.get("locations", link.locationId),
              ),
            ),
          ]);
          const cities = await Promise.all(
            locations
              .filter((location) => location?.status === "active")
              .map((location) => ctx.db.get("cities", location!.cityId)),
          );
          return {
            slug: professional.slug,
            specialtySlugs: specialties
              .filter((item) => item?.status === "active")
              .map((item) => item!.slug),
            serviceSlugs: services
              .filter((item) => item?.status === "active")
              .map((item) => item!.slug),
            physicalCitySlugs: [
              ...new Set(
                cities
                  .filter((item) => item?.status === "active")
                  .map((item) => item!.slug),
              ),
            ],
          };
        }),
      ),
    };
  },
});

export const listPublishedCompanySitemapEntries = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(publicCompanySitemapEntryValidator),
  handler: async (ctx, args) => {
    assertSitemapPageSize(args.paginationOpts);
    const result = await ctx.db
      .query("companies")
      .withIndex("by_profile_status_and_updated", (index) =>
        index.eq("profileStatus", "published"),
      )
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (company) => {
          const categoryLinks = await ctx.db
            .query("companyCategoryLinks")
            .withIndex("by_company_and_status", (index) =>
              index.eq("companyId", company._id).eq("status", "active"),
            )
            .take(MAXIMUM_COMPANY_CATEGORIES);
          const categories = await Promise.all(
            categoryLinks.map((link) =>
              ctx.db.get("companyCategories", link.companyCategoryId),
            ),
          );
          const [serviceLinks, equipmentLinks, branches] = await Promise.all([
            ctx.db
              .query("companyServices")
              .withIndex("by_company_and_status", (index) =>
                index.eq("companyId", company._id).eq("status", "active"),
              )
              .take(MAXIMUM_COMPANY_SERVICES),
            ctx.db
              .query("companyEquipment")
              .withIndex("by_company_and_status", (index) =>
                index.eq("companyId", company._id).eq("status", "active"),
              )
              .take(MAXIMUM_COMPANY_EQUIPMENT),
            ctx.db
              .query("companyBranches")
              .withIndex("by_company_and_status", (index) =>
                index.eq("companyId", company._id).eq("status", "active"),
              )
              .take(MAXIMUM_COMPANY_BRANCHES),
          ]);
          const [services, equipment, locations] = await Promise.all([
            Promise.all(
              serviceLinks.map((link) => ctx.db.get("services", link.serviceId)),
            ),
            Promise.all(
              equipmentLinks.map((link) =>
                ctx.db.get("equipmentTypes", link.equipmentTypeId),
              ),
            ),
            Promise.all(
              branches
                .filter((branch) => branch.isPublic)
                .map((branch) => ctx.db.get("locations", branch.locationId)),
            ),
          ]);
          const cities = await Promise.all(
            locations
              .filter((location) => location?.status === "active")
              .map((location) => ctx.db.get("cities", location!.cityId)),
          );
          return {
            slug: company.slug,
            categorySlugs: categories
              .filter((item) => item?.status === "active")
              .map((item) => item!.slug),
            serviceSlugs: services
              .filter((item) => item?.status === "active")
              .map((item) => item!.slug),
            equipmentTypeSlugs: [
              ...new Set(
                equipment
                  .filter((item) => item?.status === "active")
                  .map((item) => item!.slug),
              ),
            ],
            productSlugs: equipmentLinks.flatMap((link, index) => {
              const type = equipment[index];
              return type?.status === "active" && hasOwnEquipmentContent(link)
                ? [equipmentSlug(link, type)]
                : [];
            }),
            physicalCitySlugs: [
              ...new Set(
                cities
                  .filter((item) => item?.status === "active")
                  .map((item) => item!.slug),
              ),
            ],
          };
        }),
      ),
    };
  },
});
