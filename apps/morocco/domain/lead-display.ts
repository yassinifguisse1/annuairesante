/**
 * Display and navigation helpers for the Provider CRM.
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

export const MANUAL_LEAD_SOURCE_KEYS = [
  "manual_phone",
  "manual_walk_in",
] as const;
export type ManualLeadSourceKey = (typeof MANUAL_LEAD_SOURCE_KEYS)[number];

export const LEAD_SOURCE_KEYS = [
  "professional_profile",
  "company_profile",
  "professional_directory",
  "company_directory",
  "home_care_service",
  "medical_equipment",
  "city",
  "manual_phone",
  "manual_walk_in",
  "other",
] as const;
export type LeadSourceKey = (typeof LEAD_SOURCE_KEYS)[number];

/**
 * Filter values for the status filter: every status plus "all", and "spam" for
 * Leads the Provider hid as spam (left out of every other filter and count).
 */
export const LEAD_STATUS_FILTERS = ["all", ...LEAD_STATUS_KEYS, "spam"] as const;
export type LeadStatusFilter = (typeof LEAD_STATUS_FILTERS)[number];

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

export type LeadView = "inbox" | "pipeline";

export const LEAD_ASSIGNMENT_SCOPES = ["all", "mine", "unassigned"] as const;
export type LeadAssignmentScope = (typeof LEAD_ASSIGNMENT_SCOPES)[number];

export function isLeadAssignmentScope(value: string): value is LeadAssignmentScope {
  return (LEAD_ASSIGNMENT_SCOPES as readonly string[]).includes(value);
}

/** Company Leads about equipment, or all the others. No value means both. */
export const LEAD_SUBJECTS = ["equipment", "other"] as const;
export type LeadSubject = (typeof LEAD_SUBJECTS)[number];

export function isLeadSubject(value: string): value is LeadSubject {
  return (LEAD_SUBJECTS as readonly string[]).includes(value);
}

export type LeadRouteSelection = {
  assignmentScope?: LeadAssignmentScope;
  subject?: LeadSubject;
  statusFilter: LeadStatusFilter;
  view: LeadView;
};

export type LeadRouteSearchParams = {
  scope?: string | string[] | undefined;
  status?: string | string[] | undefined;
  subject?: string | string[] | undefined;
  view?: string | string[] | undefined;
};

export function resolveLeadRouteSelection(
  searchParams: LeadRouteSearchParams,
): LeadRouteSelection {
  const { scope, status, subject, view } = searchParams;
  const subjectValue = Array.isArray(subject) ? subject[0] : subject;
  const scopeValue = Array.isArray(scope) ? scope[0] : scope;
  const viewValue = Array.isArray(view) ? view[0] : view;
  return {
    ...(scopeValue !== undefined && isLeadAssignmentScope(scopeValue) ? { assignmentScope: scopeValue } : {}),
    ...(subjectValue !== undefined && isLeadSubject(subjectValue) ? { subject: subjectValue } : {}),
    statusFilter: resolveLeadStatusFilter(status),
    // Spam Leads have no pipeline stage: the spam filter always uses the inbox.
    view: viewValue === "pipeline" && resolveLeadStatusFilter(status) !== "spam" ? "pipeline" : "inbox",
  };
}

export function leadRouteHref(path: string, { assignmentScope, statusFilter, subject, view }: LeadRouteSelection): string {
  const searchParams = new URLSearchParams();
  if (view === "pipeline") searchParams.set("view", view);
  if (statusFilter !== "all") searchParams.set("status", statusFilter);
  if (assignmentScope !== undefined && assignmentScope !== "all") searchParams.set("scope", assignmentScope);
  if (subject !== undefined) searchParams.set("subject", subject);
  const query = searchParams.toString();
  return query ? path + "?" + query : path;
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

/**
 * Translate the active inbox status filter into `exportProviderLeads` query
 * filters so exporting from the Spam tab exports only spam-hidden leads.
 */
export function resolveLeadExportFilters(
  statusFilter: LeadStatusFilter,
): { status?: LeadStatusKey; spamOnly?: true } {
  if (statusFilter === "spam") return { spamOnly: true };
  if (statusFilter === "all") return {};
  return { status: statusFilter };
}
