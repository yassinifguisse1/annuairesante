import { ADMIN_ACTIVITY_PERMISSIONS } from "@/convex/authorization/catalog";
import { pathnames } from "@/routing/pathnames";

// The module routes and their Convex functions also enforce these permissions.
export const ADMIN_REVIEW_MODULES = {
  moderation: {
    key: "professionals",
    href: pathnames.workspaceAdminProfessionals,
    permission: "professionals.publish",
  },
  companyModeration: {
    key: "companies",
    href: pathnames.workspaceAdminCompanies,
    permission: "companies.publish",
  },
  verification: {
    key: "verification",
    href: pathnames.workspaceAdminVerification,
    permission: "admin.verification.review",
  },
  claims: {
    key: "claims",
    href: pathnames.workspaceAdminClaims,
    permission: "claims.manage",
  },
} as const;

const overview = { key: "overview", href: pathnames.workspace.admin } as const;
const activity = { key: "activity", href: pathnames.workspaceAdminActivity } as const;
const team = { key: "teamAccess", href: pathnames.workspaceAdminTeam } as const;
const modules = [
  ...Object.values(ADMIN_REVIEW_MODULES),
  { key: "leads", href: pathnames.workspaceAdminLeads, permission: "admin.leads.review" },
  { key: "requests", href: pathnames.workspaceAdminRequests, permission: "privacy.requests.manage" },
  { key: "users", href: pathnames.workspaceAdminUsers, permission: "accounts.suspend" },
  { key: "quality", href: pathnames.workspaceAdminQuality, permission: ["professionals.manage", "companies.manage"] },
  { key: "geography", href: pathnames.workspaceAdminGeography, permission: "geography.manage" },
  { key: "taxonomies", href: pathnames.workspaceAdminTaxonomies, permission: "taxonomy.manage" },
] as const;

export type AdminNavigationItem = typeof overview | typeof activity | typeof team | (typeof modules)[number];

export function buildAdminNavigation(
  permissionKeys: readonly string[],
  accessLevel: "platform_owner" | "admin_worker" = "admin_worker",
): AdminNavigationItem[] {
  const items: AdminNavigationItem[] = [
    overview,
    ...modules.filter(({ permission }) => (typeof permission === "string" ? [permission] : permission)
      .some((key) => permissionKeys.includes(key))),
  ];
  if (Object.values(ADMIN_ACTIVITY_PERMISSIONS).some((permission) => permissionKeys.includes(permission))) {
    items.push(activity);
  }
  if (accessLevel === "platform_owner") items.push(team);
  return items;
}
