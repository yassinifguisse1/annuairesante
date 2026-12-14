import { pathnames } from "../routing/pathnames.ts";
import type { ProviderProfileStatus } from "./provider-completeness.ts";
import {
  canAccessCompanyCrm,
  canAccessCompanyWorkspace,
  canAccessProfessionalWorkspace,
  canManageProfessionalLeads,
  canViewCompanyTeam,
  canViewProfessionalTeam,
  hasCompanyPermission,
  hasProfessionalPermission,
  isCompanyMemberRole,
  isProfessionalMemberRole,
  type CompanyMemberPermission,
  type ProfessionalMemberPermission,
} from "./provider-team-permissions.ts";

/**
 * Navigation model for the universal account dashboard sidebar.
 *
 * This is pure data: it maps the current account state to the links the sidebar
 * renders. It carries no authorization. Administrative accounts never reach it:
 * they use only the Administrative Workspace. Discover links point at the real
 * public discovery hubs, never invented URLs.
 */
export type AccountNavItem = {
  key: string;
  href: string;
  /** Dot-path message key (e.g. "provider.overview", "navigation.companies"). */
  labelKey: string;
  /** When true the item is active only on an exact path match. */
  exact?: boolean;
};

export type AccountNavActivityImage = {
  url: string;
  width: number;
  height: number;
};

export type AccountNavActivityItem = {
  key: string;
  entityId?: string;
  href: string;
  slug: string;
  /** Raw entity display name — not a translation key. */
  label: string;
  type: ProviderActivityType;
  role: string;
  /** Set when the member holds a Custom Company Role. */
  customRoleName?: string;
  profileStatus?: ProviderProfileStatus;
  profileImage?: AccountNavActivityImage | null;
  canManageListing: boolean;
  canEditListing: boolean;
  canSubmitListing: boolean;
  canManageAffiliations: boolean;
  canViewLeads: boolean;
  canViewTeam: boolean;
};

export type AccountNavModel = {
  personal: AccountNavItem[];
  discover: AccountNavItem[];
  activities: AccountNavActivityItem[];
  landingHref: string;
  addActivityHref: string;
};

type ActivityInput = {
  type: ProviderActivityType;
  membershipId: string;
  professionalId?: string;
  companyId?: string;
  entityId?: string;
  slug: string;
  displayName: string;
  profileStatus?: ProviderProfileStatus;
  profileImage?: AccountNavActivityImage | null;
  role: string;
  customRoleName?: string;
  permissions?: readonly string[];
};

const providerActivityTypes = ["professional", "company"] as const;
export type ProviderActivityType = (typeof providerActivityTypes)[number];

export const providerWorkspacePaths = {
  professional: pathnames.workspaceProfessional,
  company: pathnames.workspaceCompany,
};

export const providerWorkspaceInboxPaths = {
  professional: pathnames.workspaceProfessionalLeads,
  company: pathnames.workspaceCompanyLeads,
};

export const providerEditorSections = {
  professional: ["profile", "practical", "profession", "services", "languages", "locations", "coverage", "contacts", "affiliations"],
  company: ["profile", "practical", "categories", "services", "equipment", "branches", "coverage", "contacts", "affiliations"],
} as const;

export type ProviderEditorSection<Type extends ProviderActivityType = ProviderActivityType> =
  (typeof providerEditorSections)[Type][number];
export type ProviderWorkspaceSection<Type extends ProviderActivityType = ProviderActivityType> =
  | ProviderEditorSection<Type>
  | "overview"
  | "verification";

export function resolveProviderEditorSection<Type extends ProviderActivityType>(type: Type, value: string | null | undefined) {
  const sections: readonly ProviderEditorSection<Type>[] = providerEditorSections[type];
  return sections.find((section) => section === value);
}

export function providerEditorHref<Type extends ProviderActivityType>(
  type: Type,
  slug: string,
  section?: ProviderEditorSection<Type>,
): { pathname: string; query: Record<string, string> } {
  return {
    pathname: providerWorkspacePaths[type](slug),
    query: { section: section ?? "profile" },
  };
}

/**
 * Company Equipment is a product catalogue of its own: the workspace opens it
 * from the sidebar, next to Verification, not among the listing details.
 */
export function isListingDetailSection(section: ProviderEditorSection) {
  return section !== "equipment";
}

/** Listing detail sections an activity's member may open, in display order. */
export function visibleProviderEditorSections(
  activity: Pick<AccountNavActivityItem, "type" | "canEditListing" | "canManageAffiliations">,
): readonly ProviderEditorSection[] {
  const sections: readonly ProviderEditorSection[] = providerEditorSections[activity.type];
  return sections.filter(isListingDetailSection).filter((section) =>
    section === "affiliations" ? activity.canManageAffiliations : activity.canEditListing,
  );
}

/** Message key under `provider` for a section: companies word two of them differently. */
export function providerSectionLabelKey(type: ProviderActivityType, section: ProviderWorkspaceSection) {
  if (type === "company" && section === "profile") return "nav.companyProfile";
  if (type === "company" && section === "practical") return "nav.companyPractical";
  return `nav.${section}` as const;
}

export function resolveProviderWorkspaceSection<Type extends ProviderActivityType>(
  type: Type,
  value: string | null,
): ProviderWorkspaceSection<Type> {
  if (value === "verification") return value;
  return resolveProviderEditorSection(type, value) ?? "overview";
}

export function providerWorkspaceSectionHref(
  href: string,
  section: Exclude<ProviderWorkspaceSection, "overview">,
) {
  return { pathname: href, query: { section } };
}

export function getProviderWorkspaceRoute(pathname: string) {
  for (const type of providerActivityTypes) {
    const prefix = providerWorkspacePaths[type]("");
    if (!pathname.startsWith(prefix)) continue;
    const slug = pathname.slice(prefix.length).split("/", 1)[0];
    if (slug) return { type, slug, href: providerWorkspacePaths[type](slug) };
  }
  return undefined;
}

export function getAccountEditorActivity(searchParams: Pick<URLSearchParams, "get"> | null) {
  for (const type of providerActivityTypes) {
    const slug = searchParams?.get(type)?.trim();
    if (slug) return { type, slug, href: providerWorkspacePaths[type](slug) };
  }
  return undefined;
}

export function canManageProviderActivity(role: string): boolean {
  return role === "owner" || role === "manager";
}

export function providerActivityEntryHref(activity: AccountNavActivityItem) {
  if (activity.canManageListing) return activity.href;
  if (activity.canViewLeads) return providerWorkspaceInboxPaths[activity.type](activity.slug);
  return activity.type === "company"
    ? pathnames.workspaceCompanyMembers(activity.slug)
    : pathnames.workspaceProfessionalMembers(activity.slug);
}

function resolveActivityCapabilities(activity: ActivityInput) {
  if (activity.type === "professional") {
    if (!isProfessionalMemberRole(activity.role)) {
      return {
        canManageListing: false,
        canEditListing: false,
        canSubmitListing: false,
        canManageAffiliations: false,
        canViewLeads: false,
        canViewTeam: false,
      };
    }
    const access = {
      role: activity.role,
      ...(activity.permissions !== undefined
        ? { permissions: activity.permissions as readonly ProfessionalMemberPermission[] }
        : {}),
    };
    return {
      canManageListing: canAccessProfessionalWorkspace(access),
      canEditListing: hasProfessionalPermission(access, "listing.edit"),
      canSubmitListing: hasProfessionalPermission(access, "listing.submit"),
      canManageAffiliations: hasProfessionalPermission(access, "affiliations.manage"),
      canViewLeads: canManageProfessionalLeads(access),
      canViewTeam: canViewProfessionalTeam(access),
    };
  }

  if (!isCompanyMemberRole(activity.role)) {
    return {
      canManageListing: false,
      canEditListing: false,
      canSubmitListing: false,
      canManageAffiliations: false,
      canViewLeads: false,
      canViewTeam: false,
    };
  }
  const access = {
    role: activity.role,
    ...(activity.permissions !== undefined
      ? { permissions: activity.permissions as readonly CompanyMemberPermission[] }
      : {}),
  };
  return {
    canManageListing: canAccessCompanyWorkspace(access),
    canEditListing: hasCompanyPermission(access, "listing.edit"),
    canSubmitListing: hasCompanyPermission(access, "listing.submit"),
    canManageAffiliations: hasCompanyPermission(access, "affiliations.manage"),
    canViewLeads: canAccessCompanyCrm(access),
    canViewTeam: canViewCompanyTeam(access),
  };
}

export function buildAccountNavigation(options: {
  activities: readonly ActivityInput[];
}): AccountNavModel {
  const activities = options.activities
    .map((activity): AccountNavActivityItem | null => {
      const capabilities = resolveActivityCapabilities(activity);
      if (
        !capabilities.canManageListing &&
        !capabilities.canViewLeads &&
        !capabilities.canViewTeam
      ) {
        return null;
      }
      const entityId =
        activity.entityId ??
        (activity.type === "professional" ? activity.professionalId : activity.companyId);
      return {
        key: activity.membershipId,
        ...(entityId ? { entityId } : {}),
        href: providerWorkspacePaths[activity.type](activity.slug),
        label: activity.displayName,
        slug: activity.slug,
        type: activity.type,
        role: activity.role,
        ...(activity.customRoleName === undefined ? {} : { customRoleName: activity.customRoleName }),
        ...(activity.profileStatus ? { profileStatus: activity.profileStatus } : {}),
        ...(activity.profileImage ? { profileImage: activity.profileImage } : {}),
        ...capabilities,
      };
    })
    .filter((activity): activity is AccountNavActivityItem => activity !== null);
  const landingActivity =
    activities.find((activity) => activity.canManageListing) ??
    activities.find((activity) => activity.canViewLeads) ??
    activities[0];

  return {
    personal: [
      {
        key: "claims",
        href: pathnames.workspaceClaims,
        labelKey: "provider.myClaims",
      },
    ],
    discover: [
      {
        key: "professionals",
        href: pathnames.professionalsHub,
        labelKey: "navigation.professionals",
      },
      {
        key: "companies",
        href: pathnames.companiesHub,
        labelKey: "navigation.companies",
      },
      {
        key: "equipment",
        href: pathnames.equipmentHub,
        labelKey: "navigation.medicalEquipment",
      },
      {
        key: "homeCare",
        href: pathnames.homeCareHub,
        labelKey: "navigation.homeCare",
      },
    ],
    activities,
    landingHref: landingActivity
      ? providerActivityEntryHref(landingActivity)
      // A new account starts by adding its listing, not in its settings.
      : options.activities.length === 0 ? pathnames.workspaceOnboarding : pathnames.workspaceAccount,
    addActivityHref: pathnames.workspaceOnboarding,
  };
}

/** Where an administrative account goes when it opens an account route. */
export function resolveAdministrativeAccountRoute(pathname: string): string {
  return pathname.replace(/\/$/, "") === pathnames.workspaceAccount
    ? pathnames.workspaceAdminAccount
    : pathnames.workspace.admin;
}

/**
 * Active-state matching against a locale-stripped pathname (next-intl's
 * `usePathname` returns paths without the `/fr|/ar|/en` prefix), so it is safe
 * across locales without hard-coded English paths. Exact items (Overview) match
 * only their own path; others also match nested sub-paths.
 */
export function isAccountNavItemActive(
  currentPath: string,
  item: { href: string; exact?: boolean },
): boolean {
  if (item.exact) return currentPath === item.href;
  return currentPath === item.href || currentPath.startsWith(`${item.href}/`);
}
