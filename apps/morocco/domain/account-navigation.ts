import { pathnames } from "../routing/pathnames.ts";

/**
 * Navigation model for the universal account dashboard sidebar.
 *
 * This is pure data: it maps the current account state to the links the sidebar
 * renders. It carries no authorization — `showAdministration` is a visibility
 * hint mirroring `getMyAccountContext().hasAdminAccess`; every admin route keeps
 * its own server-side permission checks. Discover links point at the real public
 * discovery hubs, never invented URLs.
 */
export type AccountNavItem = {
  key: string;
  href: string;
  /** Dot-path message key (e.g. "provider.overview", "navigation.companies"). */
  labelKey: string;
  /** When true the item is active only on an exact path match. */
  exact?: boolean;
};

export type AccountNavActivityItem = {
  key: string;
  href: string;
  /** Raw entity display name — not a translation key. */
  label: string;
  type: "professional" | "company";
};

export type AccountNavModel = {
  personal: AccountNavItem[];
  discover: AccountNavItem[];
  activities: AccountNavActivityItem[];
  addActivityHref: string;
  showAdministration: boolean;
  administrationHref: string;
};

type ActivityInput = {
  type: "professional" | "company";
  membershipId: string;
  slug: string;
  displayName: string;
};

export function buildAccountNavigation(options: {
  activities: readonly ActivityInput[];
  hasAdminAccess: boolean;
}): AccountNavModel {
  return {
    personal: [
      {
        key: "overview",
        href: pathnames.workspaceHome,
        labelKey: "provider.overview",
        exact: true,
      },
      {
        key: "claims",
        href: pathnames.workspaceClaims,
        labelKey: "provider.myClaims",
      },
      {
        key: "account",
        href: pathnames.workspaceAccount,
        labelKey: "navigation.accountSettings",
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
    activities: options.activities.map((activity) => ({
      key: activity.membershipId,
      href:
        activity.type === "professional"
          ? pathnames.workspaceProfessional(activity.slug)
          : pathnames.workspaceCompany(activity.slug),
      label: activity.displayName,
      type: activity.type,
    })),
    addActivityHref: pathnames.workspaceOnboarding,
    showAdministration: options.hasAdminAccess,
    administrationHref: pathnames.workspace.admin,
  };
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
