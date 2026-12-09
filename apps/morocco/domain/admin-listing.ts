import {
  providerEditorSections,
  type ProviderActivityType,
  type ProviderEditorSection,
} from "./account-navigation.ts";
import { pathnames } from "../routing/pathnames.ts";

/**
 * Editor sections an administrator can use on a listing. Affiliations stay
 * with the listing's own members, so they are not part of administration.
 */
export function adminEditorSections<Type extends ProviderActivityType>(type: Type) {
  const sections: readonly ProviderEditorSection<Type>[] = providerEditorSections[type];
  return sections.filter((section) => section !== "affiliations");
}

export type AdminListingSection<Type extends ProviderActivityType = ProviderActivityType> =
  "overview" | "members" | ProviderEditorSection<Type>;

export function resolveAdminListingSection<Type extends ProviderActivityType>(
  type: Type,
  value: string | string[] | undefined,
): AdminListingSection<Type> {
  const section = Array.isArray(value) ? value[0] : value;
  if (section === "members") return "members";
  return adminEditorSections(type).find((entry) => entry === section) ?? "overview";
}

export function adminListingHref(
  type: ProviderActivityType,
  slug: string,
  section: AdminListingSection,
  query: Record<string, string> = {},
) {
  return {
    pathname: type === "company"
      ? pathnames.workspaceAdminCompanyDetail(slug)
      : pathnames.workspaceAdminProfessionalDetail(slug),
    query: { ...query, ...(section === "overview" ? {} : { section }) },
  };
}

export const adminListingStatusFilters = ["all", "draft", "pending_review", "published", "suspended", "archived"] as const;
export type AdminListingStatusFilter = (typeof adminListingStatusFilters)[number];

export function resolveAdminListingStatusFilter(value: string | string[] | undefined): AdminListingStatusFilter {
  const status = Array.isArray(value) ? value[0] : value;
  return adminListingStatusFilters.find((entry) => entry === status) ?? "all";
}
