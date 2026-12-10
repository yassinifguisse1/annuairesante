import { ConvexError } from "convex/values";

import { countryConfig } from "../../config/country.ts";
import {
  LISTING_IMPORT_CHUNK_SIZE,
  LISTING_IMPORT_MAX_ROWS,
  findInFileDuplicates,
  hasBlockingIssue,
  listingNameKey,
  validateListingImportRow,
  type ListingImportIssue,
  type NormalizedListingImportRow,
} from "../../domain/listing-import.ts";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import type { ListingImportInputRow, ListingImportKind } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

/** How many same-name search hits are checked for a city match per row. */
const DUPLICATE_SEARCH_LIMIT = 8;
const RELATION_SCAN_LIMIT = 25;

export function listingImportError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export async function requireListingImporter(ctx: DatabaseCtx, kind: ListingImportKind) {
  return await requirePermission(ctx, kind === "professional" ? "professionals.manage" : "companies.manage");
}

export function assertRowCount(rows: readonly ListingImportInputRow[], limit: number) {
  if (rows.length === 0 || rows.length > limit) {
    listingImportError("INVALID_IMPORT_ROW_COUNT", `Send between 1 and ${limit} rows.`);
  }
  const numbers = new Set(rows.map((row) => row.rowNumber));
  if (numbers.size !== rows.length || rows.some((row) => !Number.isInteger(row.rowNumber) || row.rowNumber < 2)) {
    listingImportError("INVALID_IMPORT_ROW_COUNT", "Row numbers must be unique integers from 2.");
  }
}

export const PREVIEW_ROW_LIMIT = LISTING_IMPORT_MAX_ROWS;
export const COMMIT_ROW_LIMIT = LISTING_IMPORT_CHUNK_SIZE;

type ResolvedReferences = {
  taxonomyId?: Id<"professions"> | Id<"companyCategories">;
  specialtyId?: Id<"specialties">;
  city?: Doc<"cities">;
};

export type CheckedListingImportRow = {
  rowNumber: number;
  issues: ListingImportIssue[];
  normalized: NormalizedListingImportRow | null;
  references: ResolvedReferences;
};

/** Per-call caches so a file naming the same city or taxonomy many times reads it once. */
function createLookups(ctx: DatabaseCtx) {
  const cache = new Map<string, Promise<unknown>>();
  function memo<T>(key: string, load: () => Promise<T>): Promise<T> {
    if (!cache.has(key)) cache.set(key, load());
    return cache.get(key) as Promise<T>;
  }
  return {
    profession: (slug: string) => memo(`profession:${slug}`, () =>
      ctx.db.query("professions").withIndex("by_slug", (q) => q.eq("slug", slug)).first()),
    specialty: (slug: string) => memo(`specialty:${slug}`, () =>
      ctx.db.query("specialties").withIndex("by_slug", (q) => q.eq("slug", slug)).first()),
    companyCategory: (slug: string) => memo(`category:${slug}`, () =>
      ctx.db.query("companyCategories").withIndex("by_slug", (q) => q.eq("slug", slug)).first()),
    city: (slug: string) => memo(`city:${slug}`, () =>
      ctx.db.query("cities").withIndex("by_slug", (q) => q.eq("slug", slug)).first()),
    compatible: (professionId: Id<"professions">, specialtyId: Id<"specialties">) =>
      memo(`pair:${professionId}:${specialtyId}`, () =>
        ctx.db.query("professionSpecialties")
          .withIndex("by_profession_and_specialty", (q) => q.eq("professionId", professionId).eq("specialtyId", specialtyId))
          .first()),
  };
}

async function professionalIsInCity(ctx: DatabaseCtx, professionalId: Id<"professionals">, cityId: Id<"cities">) {
  const area = await ctx.db.query("professionalServiceAreas")
    .withIndex("by_professional_and_city", (q) => q.eq("professionalId", professionalId).eq("cityId", cityId))
    .first();
  if (area !== null) return true;
  const locations = await ctx.db.query("professionalLocations")
    .withIndex("by_professional", (q) => q.eq("professionalId", professionalId))
    .take(RELATION_SCAN_LIMIT);
  for (const link of locations) {
    const location = await ctx.db.get("locations", link.locationId);
    if (location?.cityId === cityId) return true;
  }
  return false;
}

async function companyIsInCity(ctx: DatabaseCtx, companyId: Id<"companies">, cityId: Id<"cities">) {
  const areas = await ctx.db.query("companyServiceAreas")
    .withIndex("by_company", (q) => q.eq("companyId", companyId))
    .take(RELATION_SCAN_LIMIT);
  if (areas.some((area) => area.cityId === cityId)) return true;
  const branches = await ctx.db.query("companyBranches")
    .withIndex("by_company", (q) => q.eq("companyId", companyId))
    .take(RELATION_SCAN_LIMIT);
  for (const branch of branches) {
    const location = await ctx.db.get("locations", branch.locationId);
    if (location?.cityId === cityId) return true;
  }
  return false;
}

/** Finds an existing listing with the same normalized name in the same city, through the name search index. */
async function hasLikelyDuplicate(
  ctx: DatabaseCtx,
  kind: ListingImportKind,
  row: NormalizedListingImportRow,
  cityId: Id<"cities">,
) {
  if (row.nameKey.length === 0) return false;
  if (kind === "professional") {
    const hits = await ctx.db.query("professionals")
      .withSearchIndex("search_display_name", (q) => q.search("displayName", row.displayName))
      .take(DUPLICATE_SEARCH_LIMIT);
    for (const hit of hits) {
      if (listingNameKey(hit.displayName) === row.nameKey && await professionalIsInCity(ctx, hit._id, cityId)) return true;
    }
    return false;
  }
  const hits = await ctx.db.query("companies")
    .withSearchIndex("search_display_name", (q) => q.search("displayName", row.displayName))
    .take(DUPLICATE_SEARCH_LIMIT);
  for (const hit of hits) {
    if (listingNameKey(hit.displayName) === row.nameKey && await companyIsInCity(ctx, hit._id, cityId)) return true;
  }
  return false;
}

/**
 * Validates rows against the format rules and the database: existing slugs, taxonomy and
 * geography slugs, and likely duplicates. Rows are checked independently of earlier chunks,
 * so a commit re-checks everything it writes.
 */
export async function checkListingImportRows(
  ctx: DatabaseCtx,
  kind: ListingImportKind,
  rows: readonly ListingImportInputRow[],
): Promise<CheckedListingImportRow[]> {
  const lookups = createLookups(ctx);
  const shaped = rows.map((row) => ({ rowNumber: row.rowNumber, ...validateListingImportRow(kind, row, {
    phonePrefix: countryConfig.phonePrefix, nationalNumberLength: countryConfig.phoneNationalNumberLength,
  }) }));
  const inFile = findInFileDuplicates(shaped);
  const checked: CheckedListingImportRow[] = [];
  for (const row of shaped) {
    const issues = [...row.issues, ...(inFile.get(row.rowNumber) ?? [])];
    const references: ResolvedReferences = {};
    const normalized = row.normalized;
    if (normalized !== null) {
      const existing = kind === "professional"
        ? await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", normalized.slug)).first()
        : await ctx.db.query("companies").withIndex("by_slug", (q) => q.eq("slug", normalized.slug)).first();
      if (existing !== null) issues.push({ code: "slug_taken", severity: "error", column: "slug" });

      if (kind === "professional") {
        const profession = await lookups.profession(normalized.taxonomySlug);
        if (profession === null || profession.status !== "active") {
          issues.push({ code: "unknown_profession", severity: "error", column: "profession" });
        } else {
          references.taxonomyId = profession._id;
          if (normalized.specialtySlug !== undefined) {
            const specialty = await lookups.specialty(normalized.specialtySlug);
            if (specialty === null || specialty.status !== "active") {
              issues.push({ code: "unknown_specialty", severity: "error", column: "specialty" });
            } else {
              const pair = await lookups.compatible(profession._id, specialty._id);
              if (pair === null || pair.status !== "active") {
                issues.push({ code: "specialty_mismatch", severity: "error", column: "specialty" });
              } else {
                references.specialtyId = specialty._id;
              }
            }
          }
        }
      } else {
        const category = await lookups.companyCategory(normalized.taxonomySlug);
        if (category === null || category.status !== "active") {
          issues.push({ code: "unknown_category", severity: "error", column: "category" });
        } else {
          references.taxonomyId = category._id;
        }
      }

      const city = await lookups.city(normalized.citySlug);
      if (city === null || city.status !== "active") {
        issues.push({ code: "unknown_city", severity: "error", column: "city" });
      } else {
        references.city = city;
        if (await hasLikelyDuplicate(ctx, kind, normalized, city._id)) {
          issues.push({ code: "likely_duplicate", severity: "warning", column: "display_name" });
        }
      }
    }
    checked.push({
      rowNumber: row.rowNumber,
      issues,
      normalized: hasBlockingIssue(issues) ? null : normalized,
      references,
    });
  }
  return checked;
}
