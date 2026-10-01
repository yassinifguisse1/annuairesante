/**
 * Pure display helpers for the Provider Lead Inbox (Step 10.3, read-only).
 *
 * These map stable Lead enum keys to `leadsInbox` message keys. Enum values are
 * never translated in the database. The arrays mirror the Convex validators in
 * `convex/leads/validators.ts`; a cross-check test keeps them in sync with the
 * message catalogs.
 */

export const LEAD_STATUS_KEYS = [
  "new",
  "contacted",
  "qualified",
  "in_progress",
  "won",
  "lost",
] as const;
export type LeadStatusKey = (typeof LEAD_STATUS_KEYS)[number];

export const LEAD_SOURCE_KEYS = [
  "professional_profile",
  "company_profile",
  "professional_directory",
  "company_directory",
  "home_care_service",
  "medical_equipment",
  "city",
  "other",
] as const;
export type LeadSourceKey = (typeof LEAD_SOURCE_KEYS)[number];

/** Filter values for the read-only status filter: every status plus "all". */
export const LEAD_STATUS_FILTERS = ["all", ...LEAD_STATUS_KEYS] as const;
export type LeadStatusFilter = (typeof LEAD_STATUS_FILTERS)[number];
export type LeadWorkspaceView = "inbox" | "pipeline";

export function isLeadStatusFilter(value: string): value is LeadStatusFilter {
  return (LEAD_STATUS_FILTERS as readonly string[]).includes(value);
}

/** Normalize a Next.js search-param value to a safe indexed status filter. */
export function resolveLeadStatusFilter(
  value: string | string[] | undefined,
): LeadStatusFilter {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate !== undefined && isLeadStatusFilter(candidate)
    ? candidate
    : "all";
}

/** Keep Inbox and Pipeline as URL-addressable views of the same Leads page. */
export function resolveLeadWorkspaceView(
  value: string | string[] | undefined,
): LeadWorkspaceView {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate === "pipeline" ? "pipeline" : "inbox";
}

function isLeadStatusKey(value: string): value is LeadStatusKey {
  return (LEAD_STATUS_KEYS as readonly string[]).includes(value);
}

function isLeadSourceKey(value: string): value is LeadSourceKey {
  return (LEAD_SOURCE_KEYS as readonly string[]).includes(value);
}

/** `leadsInbox` message key for a status label (defensive fallback to "new"). */
export function leadStatusLabelKey(status: string): string {
  return `status.${isLeadStatusKey(status) ? status : "new"}`;
}

/** `leadsInbox` message key for a source label (neutral fallback to "other"). */
export function leadSourceLabelKey(source: string): string {
  return `source.${isLeadSourceKey(source) ? source : "other"}`;
}
