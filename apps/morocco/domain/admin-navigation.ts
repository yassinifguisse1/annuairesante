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
const modules = Object.values(ADMIN_REVIEW_MODULES);

export type AdminNavigationItem = typeof overview | typeof activity | (typeof modules)[number];

export function buildAdminNavigation(permissionKeys: readonly string[]): AdminNavigationItem[] {
  const items: AdminNavigationItem[] = [
    overview,
    ...modules.filter(({ permission }) => permissionKeys.includes(permission)),
  ];
  if (Object.values(ADMIN_ACTIVITY_PERMISSIONS).some((permission) => permissionKeys.includes(permission))) {
    items.push(activity);
  }
  return items;
}
