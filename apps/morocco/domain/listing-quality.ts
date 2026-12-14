/** Data-quality rules for Professional and Company listings, shared by Convex and the admin UI. */

export const listingQualityIssueTypes = [
  "missing_primary_taxonomy",
  "missing_location",
  "no_contact",
  "missing_description",
  "possible_duplicate",
  "published_incomplete",
  "missing_profile_image",
  "missing_opening_hours",
] as const;
export type ListingQualityIssueType = (typeof listingQualityIssueTypes)[number];

export const listingQualityViews = [...listingQualityIssueTypes, "stale"] as const;
export type ListingQualityView = (typeof listingQualityViews)[number];

export const listingQualityKinds = ["professional", "company"] as const;
export type ListingQualityKind = (typeof listingQualityKinds)[number];

export const STALE_DAY_OPTIONS = [30, 90, 180, 365] as const;
export const DEFAULT_STALE_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ListingQualityFacts = {
  profileStatus: "draft" | "pending_review" | "published" | "suspended" | "archived";
  hasPrimaryTaxonomy: boolean;
  hasLocation: boolean;
  hasContact: boolean;
  hasDescription: boolean;
  hasDuplicate: boolean;
  /** Recommended, not required: never part of `published_incomplete`. */
  hasProfileImage: boolean;
  /** Listing default or any active location/branch with at least one open day. */
  hasOpeningHours: boolean;
};

/** Issues of one listing. Archived listings are out of the directory and carry none. */
export function evaluateListingQuality(facts: ListingQualityFacts): ListingQualityIssueType[] {
  if (facts.profileStatus === "archived") return [];
  const issues: ListingQualityIssueType[] = [];
  if (!facts.hasPrimaryTaxonomy) issues.push("missing_primary_taxonomy");
  if (!facts.hasLocation) issues.push("missing_location");
  if (!facts.hasContact) issues.push("no_contact");
  if (!facts.hasDescription) issues.push("missing_description");
  if (facts.hasDuplicate) issues.push("possible_duplicate");
  if (!facts.hasProfileImage) issues.push("missing_profile_image");
  if (!facts.hasOpeningHours) issues.push("missing_opening_hours");
  if (facts.profileStatus === "published" && (!facts.hasPrimaryTaxonomy || !facts.hasLocation || !facts.hasContact)) {
    issues.push("published_incomplete");
  }
  return issues;
}

/** True when any localized text has visible content. */
export function hasAnyText(...values: ReadonlyArray<string | undefined>) {
  return values.some((value) => value !== undefined && value.trim().length > 0);
}

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function resolveListingQualityView(value: string | string[] | undefined): ListingQualityView {
  const view = single(value);
  return (listingQualityViews as readonly string[]).includes(view ?? "") ? view as ListingQualityView : "published_incomplete";
}

export function resolveListingQualityKind(
  value: string | string[] | undefined,
  allowed: { professional: boolean; company: boolean },
): ListingQualityKind {
  const kind = single(value);
  if (kind === "company" && allowed.company) return "company";
  return allowed.professional ? "professional" : "company";
}

export function resolveStaleDays(value: string | string[] | undefined): number {
  const days = Number(single(value));
  return (STALE_DAY_OPTIONS as readonly number[]).includes(days) ? days : DEFAULT_STALE_DAYS;
}

export function staleCutoff(now: number, days: number) {
  return now - days * DAY_MS;
}
