import { legalConfig, legalMailtoHref } from "../config/legal.ts";
import { pathnames } from "../routing/pathnames.ts";

export type ClaimListingKind = "professional" | "company";

/** Claims workspace with one listing preselected (`?type=&slug=`). */
export function claimListingHref(kind: ClaimListingKind, slug: string): string {
  const params = new URLSearchParams({ type: kind, slug });
  return `${pathnames.workspaceClaims}?${params.toString()}`;
}

/** Reads the `?type=&slug=` prefill written by {@link claimListingHref}. */
export function readClaimPrefill(searchParams: {
  get(name: string): string | null;
}): { kind: ClaimListingKind; slug: string } | null {
  const type = searchParams.get("type");
  const slug = searchParams.get("slug")?.trim() ?? "";
  if (slug.length === 0 || slug.length > 120) return null;
  return {
    kind: type === "company" ? "company" : "professional",
    slug,
  };
}

export function onboardingHref(kind: ClaimListingKind): string {
  return `${pathnames.workspaceOnboarding}?type=${kind}`;
}

/**
 * Contact route for "this listing is already managed" disputes: a mailto to
 * the data-rights address (or the general contact address) from the typed
 * legal configuration. While the owner has not provided either address, it
 * falls back to the privacy notice, which explains how to reach the team.
 */
export function platformContactHref(
  subject: string,
): { kind: "mailto"; href: string } | { kind: "page"; href: string } {
  const mailto =
    legalMailtoHref(legalConfig.dataRightsEmail) ??
    legalMailtoHref(legalConfig.contactEmail);
  if (mailto !== null) {
    return {
      kind: "mailto",
      href: `${mailto}?subject=${encodeURIComponent(subject)}`,
    };
  }
  return { kind: "page", href: pathnames.privacyNotice };
}
