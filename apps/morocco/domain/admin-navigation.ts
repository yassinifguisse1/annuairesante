import { pathnames } from "../routing/pathnames.ts";

export const ADMIN_NAV_GROUP_KEYS = [
  "platform",
  "operations",
  "configuration",
  "security",
] as const;

export type AdminNavGroupKey = (typeof ADMIN_NAV_GROUP_KEYS)[number];
export type AdminNavItemKey =
  | "overview"
  | "professionals"
  | "companies"
  | "claims"
  | "verification"
  | "leads"
  | "geography"
  | "taxonomies"
  | "roles"
  | "audit";

export type AdminNavItem = {
  key: AdminNavItemKey;
  href: string;
  permission?: string;
  anyOfPermissions?: readonly string[];
  allOfPermissions?: readonly string[];
  exact?: boolean;
};

export type AdminNavGroup = {
  key: AdminNavGroupKey;
  items: AdminNavItem[];
};

const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    key: "platform",
    items: [
      {
        key: "overview",
        href: pathnames.workspace.admin,
        permission: "admin.analytics.read",
        exact: true,
      },
      {
        key: "professionals",
        href: pathnames.workspaceAdminProfessionals,
        anyOfPermissions: ["admin.providers.review", "professionals.publish"],
      },
      {
        key: "companies",
        href: pathnames.workspaceAdminCompanies,
        permission: "admin.providers.review",
      },
    ],
  },
  {
    key: "operations",
    items: [
      {
        key: "claims",
        href: pathnames.workspaceAdminClaims,
        permission: "claims.manage",
      },
      {
        key: "verification",
        href: pathnames.workspaceAdminVerification,
        permission: "admin.verification.review",
      },
      {
        key: "leads",
        href: pathnames.workspaceAdminLeads,
        permission: "admin.leads.review",
      },
    ],
  },
  {
    key: "configuration",
    items: [
      {
        key: "geography",
        href: pathnames.workspaceAdminGeography,
        permission: "geography.manage",
      },
      {
        key: "taxonomies",
        href: pathnames.workspaceAdminTaxonomies,
        permission: "taxonomy.manage",
      },
    ],
  },
  {
    key: "security",
    items: [
      {
        key: "roles",
        href: pathnames.workspaceAdminRoles,
        allOfPermissions: [
          "platform.roles.manage",
          "platform.permissions.manage",
        ],
      },
      {
        key: "audit",
        href: pathnames.workspaceAdminAudit,
        permission: "platform.audit.read",
      },
    ],
  },
];

function isNavItemAllowed(item: AdminNavItem, permissions: Set<string>) {
  if (item.allOfPermissions !== undefined) {
    return item.allOfPermissions.every((permission) =>
      permissions.has(permission),
    );
  }
  if (item.anyOfPermissions !== undefined) {
    return item.anyOfPermissions.some((permission) => permissions.has(permission));
  }
  return item.permission === undefined || permissions.has(item.permission);
}

/**
 * Builds the Admin navigation from real routes and effective permissions only.
 * Backend route guards remain authoritative; this model controls discoverability.
 */
export function buildAdminNavigation(
  permissionKeys: readonly string[],
): AdminNavGroup[] {
  const permissions = new Set(permissionKeys);

  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => isNavItemAllowed(item, permissions)),
  })).filter((group) => group.items.length > 0);
}

export function isAdminNavItemActive(
  currentPath: string,
  item: Pick<AdminNavItem, "href" | "exact">,
) {
  if (item.exact) return currentPath === item.href;
  return currentPath === item.href || currentPath.startsWith(`${item.href}/`);
}
