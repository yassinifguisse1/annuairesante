import { isValidSlug } from "@annuaire-sante/seo/slug";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { findCompanyMembership } from "../companies/helpers";
import {
  hasActiveCompanyMembership,
  hasActiveProfessionalMembership,
} from "../claims/helpers";
import { findMembership } from "../professionals/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import { listingNameKey } from "../../domain/listing-import.ts";
import { suggestProviderSlug } from "../../domain/provider-slug.ts";

/**
 * Provider Onboarding duplicate check: before a new draft is created, find an
 * existing listing the user should claim instead. Every read is bounded and
 * index-backed: at most two `by_slug` lookups plus two bounded full-text
 * searches on the existing `search_display_name` index.
 *
 * Only published listings are named back to the caller (their name and slug
 * are already public). An unpublished collision is reported as a boolean so
 * the form can explain that drafts cannot be claimed without revealing them.
 */

const MAXIMUM_NAME_LENGTH = 120;
const MAXIMUM_SEARCH_ROWS = 10;
const MAXIMUM_MATCHES = 3;

const onboardingMatchValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  claimable: v.boolean(),
  managedByYou: v.boolean(),
});

const listingKindValidator = v.union(
  v.literal("professional"),
  v.literal("company"),
);

type ListingKind = "professional" | "company";
type ListingDoc = Doc<"professionals"> | Doc<"companies">;
type ListingTable = "professionals" | "companies";

function tableFor(kind: ListingKind): ListingTable {
  return kind === "professional" ? "professionals" : "companies";
}

async function findBySlug(ctx: QueryCtx, kind: ListingKind, slug: string) {
  return await ctx.db
    .query(tableFor(kind))
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
}

async function searchByName(
  ctx: QueryCtx,
  kind: ListingKind,
  terms: string,
  profileStatus: "published" | "draft",
): Promise<ListingDoc[]> {
  return await ctx.db
    .query(tableFor(kind))
    .withSearchIndex("search_display_name", (index) =>
      index.search("displayName", terms).eq("profileStatus", profileStatus),
    )
    .take(MAXIMUM_SEARCH_ROWS);
}

async function isMember(
  ctx: QueryCtx,
  kind: ListingKind,
  listingId: Id<"professionals"> | Id<"companies">,
  countryUserId: Id<"countryUsers">,
) {
  const membership =
    kind === "professional"
      ? await findMembership(ctx, listingId as Id<"professionals">, countryUserId)
      : await findCompanyMembership(ctx, listingId as Id<"companies">, countryUserId);
  return membership?.status === "active";
}

async function hasActiveMembership(
  ctx: QueryCtx,
  kind: ListingKind,
  listingId: Id<"professionals"> | Id<"companies">,
) {
  return kind === "professional"
    ? await hasActiveProfessionalMembership(ctx, listingId as Id<"professionals">)
    : await hasActiveCompanyMembership(ctx, listingId as Id<"companies">);
}

export const findExistingListingForOnboarding = query({
  args: {
    type: listingKindValidator,
    displayName: v.string(),
    slug: v.optional(v.string()),
  },
  returns: v.object({
    matches: v.array(onboardingMatchValidator),
    unpublishedMatch: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const displayName = args.displayName.trim().slice(0, MAXIMUM_NAME_LENGTH);
    const nameKey = listingNameKey(displayName);

    const slugs = new Set<string>();
    const requested = args.slug?.trim() ?? "";
    if (isValidSlug(requested)) slugs.add(requested);
    const derived = suggestProviderSlug(displayName);
    if (isValidSlug(derived)) slugs.add(derived);

    const candidates = new Map<string, ListingDoc>();
    for (const slug of slugs) {
      const listing = await findBySlug(ctx, args.type, slug);
      if (listing !== null) candidates.set(listing._id, listing);
    }

    // Full-text search accepts up to 16 terms; exact comparison happens on
    // the shared name key (case, accents, punctuation and titles ignored).
    const terms = displayName
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 16)
      .join(" ");
    if (terms && nameKey.length >= 2) {
      const [published, drafts] = await Promise.all([
        searchByName(ctx, args.type, terms, "published"),
        searchByName(ctx, args.type, terms, "draft"),
      ]);
      for (const listing of [...published, ...drafts]) {
        if (listingNameKey(listing.displayName) === nameKey) {
          candidates.set(listing._id, listing);
        }
      }
    }

    const matches: Array<{
      slug: string;
      displayName: string;
      claimable: boolean;
      managedByYou: boolean;
    }> = [];
    let unpublishedMatch = false;
    for (const listing of candidates.values()) {
      const managedByYou = await isMember(
        ctx,
        args.type,
        listing._id,
        countryUser._id,
      );
      if (listing.profileStatus !== "published") {
        // The caller's own drafts are already in their workspace.
        if (!managedByYou) unpublishedMatch = true;
        continue;
      }
      if (matches.length >= MAXIMUM_MATCHES) continue;
      matches.push({
        slug: listing.slug,
        displayName: listing.displayName,
        claimable: !(await hasActiveMembership(ctx, args.type, listing._id)),
        managedByYou,
      });
    }

    return { matches, unpublishedMatch };
  },
});
