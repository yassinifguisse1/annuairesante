export const WORKSPACE_KINDS = [
  "visitor",
  "professional",
  "company",
  "admin",
] as const;

export type WorkspaceKind = (typeof WORKSPACE_KINDS)[number];

const ADMIN_ROLE_KEYS = new Set([
  "platform_owner",
  "platform_admin",
  "country_admin",
  "country_staff",
]);
const PROFESSIONAL_ROLE_KEYS = new Set([
  "professional_owner",
  "professional_manager",
]);
const COMPANY_ROLE_KEYS = new Set([
  "company_owner",
  "company_manager",
  "company_sales",
  "company_staff",
]);

export function resolveWorkspaceKind(
  roleKeys: readonly string[],
): WorkspaceKind {
  if (roleKeys.some((key) => ADMIN_ROLE_KEYS.has(key))) {
    return "admin";
  }

  if (roleKeys.some((key) => PROFESSIONAL_ROLE_KEYS.has(key))) {
    return "professional";
  }

  if (roleKeys.some((key) => COMPANY_ROLE_KEYS.has(key))) {
    return "company";
  }

  return "visitor";
}
