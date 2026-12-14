import { v } from "convex/values";

import { listingNameKey } from "../../domain/listing-import.ts";
import { evaluateListingQuality, hasAnyText, type ListingQualityIssueType } from "../../domain/listing-quality.ts";
import { hasOpeningDays } from "../../lib/opening-hours.ts";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, type MutationCtx } from "../_generated/server";
import { listingRefValidator, type ListingRef } from "./validators";

/** Bounds for per-listing relation reads; listings have far fewer relations than this. */
const RELATION_LIMIT = 50;
const PEER_LIMIT = 10;
const BACKFILL_PAGE_SIZE = 50;

type ListingDoc = Doc<"professionals"> | Doc<"companies">;
type Facts = {
  hasPrimaryTaxonomy: boolean;
  hasLocation: boolean;
  hasContact: boolean;
  placeHasOpeningHours: boolean;
  cityIds: Set<Id<"cities">>;
};

function ownerFields(ref: ListingRef) {
  return ref.kind === "professional" ? { professionalId: ref.id } : { companyId: ref.id };
}

function refKey(ref: ListingRef) {
  return `${ref.kind}:${ref.id}`;
}

async function getListing(ctx: MutationCtx, ref: ListingRef): Promise<ListingDoc | null> {
  return ref.kind === "professional" ? await ctx.db.get("professionals", ref.id) : await ctx.db.get("companies", ref.id);
}

async function locationCity(ctx: MutationCtx, locationId: Id<"locations">) {
  return (await ctx.db.get("locations", locationId))?.cityId;
}

async function loadFacts(ctx: MutationCtx, ref: ListingRef): Promise<Facts> {
  const cityIds = new Set<Id<"cities">>();
  if (ref.kind === "professional") {
    const [professions, areas, locations, contact] = await Promise.all([
      ctx.db.query("professionalProfessions")
        .withIndex("by_professional_and_status", (q) => q.eq("professionalId", ref.id).eq("status", "active"))
        .take(RELATION_LIMIT),
      ctx.db.query("professionalServiceAreas")
        .withIndex("by_professional_and_status", (q) => q.eq("professionalId", ref.id).eq("status", "active"))
        .take(RELATION_LIMIT),
      ctx.db.query("professionalLocations")
        .withIndex("by_professional_and_status", (q) => q.eq("professionalId", ref.id).eq("status", "active"))
        .take(RELATION_LIMIT),
      ctx.db.query("professionalContactMethods")
        .withIndex("by_professional_and_status", (q) => q.eq("professionalId", ref.id).eq("status", "active"))
        .first(),
    ]);
    for (const area of areas) if (area.cityId) cityIds.add(area.cityId);
    for (const link of locations) {
      const cityId = await locationCity(ctx, link.locationId);
      if (cityId) cityIds.add(cityId);
    }
    return {
      hasPrimaryTaxonomy: professions.some((link) => link.isPrimary),
      hasLocation: areas.length > 0 || locations.length > 0,
      hasContact: contact !== null,
      placeHasOpeningHours: locations.some((link) => hasOpeningDays(link.openingHours)),
      cityIds,
    };
  }
  const [categories, areas, branches, contact] = await Promise.all([
    ctx.db.query("companyCategoryLinks")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", ref.id).eq("status", "active"))
      .take(RELATION_LIMIT),
    ctx.db.query("companyServiceAreas")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", ref.id).eq("status", "active"))
      .take(RELATION_LIMIT),
    ctx.db.query("companyBranches")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", ref.id).eq("status", "active"))
      .take(RELATION_LIMIT),
    ctx.db.query("companyContactMethods")
      .withIndex("by_company_and_status", (q) => q.eq("companyId", ref.id).eq("status", "active"))
      .first(),
  ]);
  for (const area of areas) if (area.cityId) cityIds.add(area.cityId);
  for (const branch of branches) {
    const cityId = await locationCity(ctx, branch.locationId);
    if (cityId) cityIds.add(cityId);
  }
  return {
    hasPrimaryTaxonomy: categories.some((link) => link.isPrimary),
    hasLocation: areas.length > 0 || branches.length > 0,
    hasContact: contact !== null,
    placeHasOpeningHours: branches.some((branch) => hasOpeningDays(branch.openingHours)),
    cityIds,
  };
}

function hasDescription(ref: ListingRef, listing: ListingDoc) {
  if (ref.kind === "professional") {
    const professional = listing as Doc<"professionals">;
    return hasAnyText(professional.bioFr, professional.bioAr, professional.bioEn);
  }
  const company = listing as Doc<"companies">;
  return hasAnyText(company.descriptionFr, company.descriptionAr, company.descriptionEn);
}

async function currentKeys(ctx: MutationCtx, ref: ListingRef) {
  return ref.kind === "professional"
    ? await ctx.db.query("listingNameKeys").withIndex("by_professional", (q) => q.eq("professionalId", ref.id)).take(RELATION_LIMIT)
    : await ctx.db.query("listingNameKeys").withIndex("by_company", (q) => q.eq("companyId", ref.id)).take(RELATION_LIMIT);
}

async function currentIssues(ctx: MutationCtx, ref: ListingRef) {
  return ref.kind === "professional"
    ? await ctx.db.query("listingQualityIssues").withIndex("by_professional", (q) => q.eq("professionalId", ref.id)).take(RELATION_LIMIT)
    : await ctx.db.query("listingQualityIssues").withIndex("by_company", (q) => q.eq("companyId", ref.id)).take(RELATION_LIMIT);
}

function keyOwner(key: Doc<"listingNameKeys">): ListingRef | null {
  if (key.listingKind === "professional" && key.professionalId) return { kind: "professional", id: key.professionalId };
  if (key.listingKind === "company" && key.companyId) return { kind: "company", id: key.companyId };
  return null;
}

/** Other listings sharing a normalized name in one of the given cities. */
async function findPeers(ctx: MutationCtx, ref: ListingRef, nameKey: string, cityIds: Iterable<Id<"cities">>) {
  const peers = new Map<string, ListingRef>();
  for (const cityId of cityIds) {
    const keys = await ctx.db.query("listingNameKeys")
      .withIndex("by_kind_name_city", (q) => q.eq("listingKind", ref.kind).eq("nameKey", nameKey).eq("cityId", cityId))
      .take(PEER_LIMIT + 1);
    for (const key of keys) {
      const owner = keyOwner(key);
      if (owner && refKey(owner) !== refKey(ref)) peers.set(refKey(owner), owner);
    }
  }
  return peers;
}

function issueFields(ref: ListingRef, listing: ListingDoc, issue: ListingQualityIssueType, now: number) {
  return {
    issue,
    listingKind: ref.kind,
    ...ownerFields(ref),
    slug: listing.slug,
    displayName: listing.displayName,
    profileStatus: listing.profileStatus,
    listingUpdatedAt: listing.updatedAt,
    detectedAt: now,
  };
}

async function upsertIssue(
  ctx: MutationCtx,
  ref: ListingRef,
  listing: ListingDoc,
  issue: ListingQualityIssueType,
  existing: Doc<"listingQualityIssues"> | undefined,
  now: number,
) {
  if (existing === undefined) {
    await ctx.db.insert("listingQualityIssues", issueFields(ref, listing, issue, now));
  } else if (
    existing.slug !== listing.slug
    || existing.displayName !== listing.displayName
    || existing.profileStatus !== listing.profileStatus
    || existing.listingUpdatedAt !== listing.updatedAt
  ) {
    await ctx.db.patch("listingQualityIssues", existing._id, {
      slug: listing.slug,
      displayName: listing.displayName,
      profileStatus: listing.profileStatus,
      listingUpdatedAt: listing.updatedAt,
    });
  }
}

/** Marks a peer as a possible duplicate without recomputing its other issues. */
async function flagPeerDuplicate(ctx: MutationCtx, peer: ListingRef, now: number) {
  const listing = await getListing(ctx, peer);
  if (listing === null || listing.profileStatus === "archived") return;
  const existing = (await currentIssues(ctx, peer)).find((row) => row.issue === "possible_duplicate");
  await upsertIssue(ctx, peer, listing, "possible_duplicate", existing, now);
}

/**
 * Recomputes the quality issues and name keys of one listing. With `cascade`, listings that
 * stop sharing a name and city with it are refreshed too, so their duplicate flag clears.
 */
export async function refreshListing(ctx: MutationCtx, ref: ListingRef, cascade: boolean) {
  const now = Date.now();
  const [listing, oldKeys, oldIssues] = await Promise.all([getListing(ctx, ref), currentKeys(ctx, ref), currentIssues(ctx, ref)]);

  const keep = listing !== null && listing.profileStatus !== "archived";
  const facts = keep ? await loadFacts(ctx, ref) : null;
  const nameKey = keep ? listingNameKey(listing.displayName) : "";
  const wanted = new Set(keep && nameKey.length > 0 ? [...facts!.cityIds] : []);

  // Peers through keys this listing is about to lose may need their duplicate flag cleared.
  const removedKeys = oldKeys.filter((key) => key.nameKey !== nameKey || !wanted.has(key.cityId));
  const formerPeers = new Map<string, ListingRef>();
  if (cascade) {
    for (const key of removedKeys) {
      for (const [id, peer] of await findPeers(ctx, ref, key.nameKey, [key.cityId])) formerPeers.set(id, peer);
    }
  }
  for (const key of removedKeys) await ctx.db.delete("listingNameKeys", key._id);
  const kept = new Set(oldKeys.filter((key) => !removedKeys.includes(key)).map((key) => key.cityId));
  for (const cityId of wanted) {
    if (!kept.has(cityId)) await ctx.db.insert("listingNameKeys", { listingKind: ref.kind, ...ownerFields(ref), nameKey, cityId });
  }

  const peers = keep ? await findPeers(ctx, ref, nameKey, wanted) : new Map<string, ListingRef>();
  const issues = keep
    ? evaluateListingQuality({
      profileStatus: listing.profileStatus,
      hasPrimaryTaxonomy: facts!.hasPrimaryTaxonomy,
      hasLocation: facts!.hasLocation,
      hasContact: facts!.hasContact,
      hasDescription: hasDescription(ref, listing),
      hasDuplicate: peers.size > 0,
      hasProfileImage: listing.profileImage !== undefined,
      hasOpeningHours: hasOpeningDays(listing.openingHours) || facts!.placeHasOpeningHours,
    })
    : [];

  const byIssue = new Map(oldIssues.map((row) => [row.issue, row]));
  for (const row of oldIssues) {
    if (!issues.includes(row.issue)) await ctx.db.delete("listingQualityIssues", row._id);
  }
  for (const issue of issues) await upsertIssue(ctx, ref, listing!, issue, byIssue.get(issue), now);

  for (const peer of peers.values()) await flagPeerDuplicate(ctx, peer, now);
  for (const [id, peer] of formerPeers) {
    if (!peers.has(id)) {
      await ctx.scheduler.runAfter(0, internal.listingQuality.refresh.refreshListingQuality, { ref: peer, cascade: false });
    }
  }
}

export const refreshListingQuality = internalMutation({
  args: { ref: listingRefValidator, cascade: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await refreshListing(ctx, args.ref, args.cascade);
    return null;
  },
});

/**
 * Backfills issues for every existing listing, one page per transaction, rescheduling itself
 * until both tables are done. Run once after deploying: `listingQuality/refresh:backfillListingQuality`.
 */
export const backfillListingQuality = internalMutation({
  args: {
    kind: v.optional(v.union(v.literal("professional"), v.literal("company"))),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const kind = args.kind ?? "professional";
    const paginationOpts = { numItems: BACKFILL_PAGE_SIZE, cursor: args.cursor ?? null };
    const page = kind === "professional"
      ? await ctx.db.query("professionals").paginate(paginationOpts)
      : await ctx.db.query("companies").paginate(paginationOpts);
    for (const listing of page.page) {
      await refreshListing(ctx, kind === "professional"
        ? { kind, id: listing._id as Id<"professionals"> }
        : { kind, id: listing._id as Id<"companies"> }, false);
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.listingQuality.refresh.backfillListingQuality, { kind, cursor: page.continueCursor });
    } else if (kind === "professional") {
      await ctx.scheduler.runAfter(0, internal.listingQuality.refresh.backfillListingQuality, { kind: "company", cursor: null });
    }
    return null;
  },
});
