/**
 * Entity-scoped roles and granular permissions for Morocco Provider members
 * (Professionals and Companies).
 *
 * Pure module with no Convex runtime imports so it can be shared across Convex
 * functions, domain helpers tested under Node, and Next.js workspace UIs.
 *
 * Owner-only authorities (verification requests/evidence, unpublish/archive/delete
 * draft, promoting/demoting/removing Owners, and granting `team.manage`) are never
 * represented as delegable checkboxes and always require `role === "owner"`.
 */

export const PROFESSIONAL_MEMBER_ROLES = [
  "owner",
  "manager",
  "secretary",
  "editor",
] as const;

export type ProfessionalMemberRole = (typeof PROFESSIONAL_MEMBER_ROLES)[number];

export const PROFESSIONAL_INVITATION_ROLES = [
  "manager",
  "secretary",
  "editor",
] as const;

export type ProfessionalInvitationRole =
  (typeof PROFESSIONAL_INVITATION_ROLES)[number];

export const COMPANY_MEMBER_ROLES = [
  "owner",
  "manager",
  "sales",
  "staff",
] as const;

export type CompanyMemberRole = (typeof COMPANY_MEMBER_ROLES)[number];

/** Roles offered when sending a new Company Invitation. Staff is legacy-only. */
export const COMPANY_INVITATION_ROLES = ["sales", "manager"] as const;

export type CompanyInvitationRole = (typeof COMPANY_INVITATION_ROLES)[number];

/**
 * Custom Company Roles: named permission sets an Owner defines for one Company.
 * A member or invitation using one stores this built-in role, whose preset is
 * empty, so access comes only from the stored permissions.
 */
export const CUSTOM_COMPANY_ROLE_BASE = "staff" as const satisfies CompanyMemberRole;

export const MAXIMUM_COMPANY_CUSTOM_ROLES = 20;
export const MAXIMUM_COMPANY_CUSTOM_ROLE_NAME_LENGTH = 40;

/**
 * Built-in Company role labels in every supported language (`provider.role` in
 * the message catalogs; a test keeps them in step). A Custom Company Role may
 * not reuse one, so a member is never shown as "Owner" without being one.
 */
export const BUILT_IN_COMPANY_ROLE_LABELS: Readonly<
  Record<CompanyMemberRole, readonly string[]>
> = {
  owner: ["Propriétaire", "مالك", "Owner"],
  manager: ["Gestionnaire", "مدير", "Manager"],
  sales: ["Commercial", "مبيعات", "Sales"],
  staff: ["Équipe", "فريق", "Staff"],
};

/** Display form of a Custom Company Role name: visible characters, single spaces. */
export function normalizeCompanyRoleName(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\p{Cf}/gu, "")
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();
}

/** Comparison form of a role name: case and compatibility variants are equal. */
export function companyRoleNameKey(value: string): string {
  return normalizeCompanyRoleName(value.normalize("NFKC")).toLowerCase();
}

const builtInCompanyRoleNameKeys = new Set(
  Object.values(BUILT_IN_COMPANY_ROLE_LABELS).flat().map(companyRoleNameKey),
);

export function isBuiltInCompanyRoleName(value: string): boolean {
  return builtInCompanyRoleNameKeys.has(companyRoleNameKey(value));
}

export const PROFESSIONAL_MEMBER_PERMISSIONS = [
  "listing.edit",
  "listing.submit",
  "affiliations.manage",
  "leads.manage",
  "team.view",
  "team.manage",
] as const;

export type ProfessionalMemberPermission =
  (typeof PROFESSIONAL_MEMBER_PERMISSIONS)[number];

export const COMPANY_MEMBER_PERMISSIONS = [
  "listing.edit",
  "listing.submit",
  "affiliations.manage",
  "leads.manage",
  "leads.assigned",
  "team.view",
  "team.manage",
] as const;

export type CompanyMemberPermission =
  (typeof COMPANY_MEMBER_PERMISSIONS)[number];

export const DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS: Readonly<
  Record<ProfessionalMemberRole, readonly ProfessionalMemberPermission[]>
> = {
  owner: [
    "listing.edit",
    "listing.submit",
    "affiliations.manage",
    "leads.manage",
    "team.view",
    "team.manage",
  ],
  manager: [
    "listing.edit",
    "listing.submit",
    "affiliations.manage",
    "leads.manage",
    "team.view",
  ],
  secretary: ["leads.manage", "team.view"],
  editor: ["listing.edit", "listing.submit"],
};

export const DEFAULT_COMPANY_ROLE_PERMISSIONS: Readonly<
  Record<CompanyMemberRole, readonly CompanyMemberPermission[]>
> = {
  owner: [
    "listing.edit",
    "listing.submit",
    "affiliations.manage",
    "leads.manage",
    "team.view",
    "team.manage",
  ],
  manager: [
    "listing.edit",
    "listing.submit",
    "affiliations.manage",
    "leads.manage",
    "team.view",
  ],
  sales: ["leads.assigned"],
  staff: [],
};

const professionalPermissionSet = new Set<string>(PROFESSIONAL_MEMBER_PERMISSIONS);
const companyPermissionSet = new Set<string>(COMPANY_MEMBER_PERMISSIONS);

export function isProfessionalMemberRole(value: string): value is ProfessionalMemberRole {
  return (PROFESSIONAL_MEMBER_ROLES as readonly string[]).includes(value);
}

export function isCompanyMemberRole(value: string): value is CompanyMemberRole {
  return (COMPANY_MEMBER_ROLES as readonly string[]).includes(value);
}

/**
 * Deduplicate and canonically order Professional permissions.
 * `team.manage` always implies `team.view`.
 */
export function normalizeProfessionalPermissions(
  permissions: readonly ProfessionalMemberPermission[],
): ProfessionalMemberPermission[] {
  const present = new Set<ProfessionalMemberPermission>();
  for (const permission of permissions) {
    if (professionalPermissionSet.has(permission)) {
      present.add(permission);
    }
  }
  if (present.has("team.manage")) {
    present.add("team.view");
  }
  return PROFESSIONAL_MEMBER_PERMISSIONS.filter((permission) => present.has(permission));
}

/**
 * Deduplicate and canonically order Company permissions.
 * `team.manage` implies `team.view`; `leads.manage` supersedes `leads.assigned`.
 */
export function normalizeCompanyPermissions(
  permissions: readonly CompanyMemberPermission[],
): CompanyMemberPermission[] {
  const present = new Set<CompanyMemberPermission>();
  for (const permission of permissions) {
    if (companyPermissionSet.has(permission)) {
      present.add(permission);
    }
  }
  if (present.has("team.manage")) {
    present.add("team.view");
  }
  if (present.has("leads.manage")) {
    present.delete("leads.assigned");
  }
  return COMPANY_MEMBER_PERMISSIONS.filter((permission) => present.has(permission));
}

/**
 * Effective permissions for a Professional membership. Owners always have all
 * permissions; legacy rows without a stored `permissions` array inherit their
 * role preset.
 */
export function resolveProfessionalPermissions(
  role: ProfessionalMemberRole,
  storedPermissions?: readonly ProfessionalMemberPermission[],
): ProfessionalMemberPermission[] {
  if (role === "owner") {
    return [...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS.owner];
  }
  if (storedPermissions !== undefined) {
    return normalizeProfessionalPermissions(storedPermissions);
  }
  return [...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS[role]];
}

/**
 * Effective permissions for a Company membership. Owners always have all
 * permissions; legacy rows without a stored `permissions` array inherit their
 * role preset.
 */
export function resolveCompanyPermissions(
  role: CompanyMemberRole,
  storedPermissions?: readonly CompanyMemberPermission[],
): CompanyMemberPermission[] {
  if (role === "owner") {
    return [...DEFAULT_COMPANY_ROLE_PERMISSIONS.owner];
  }
  if (storedPermissions !== undefined) {
    return normalizeCompanyPermissions(storedPermissions);
  }
  return [...DEFAULT_COMPANY_ROLE_PERMISSIONS[role]];
}

export function samePermissionList<T extends string>(
  left: readonly T[],
  right: readonly T[],
): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function isCustomProfessionalPermissions(
  role: ProfessionalMemberRole,
  permissions: readonly ProfessionalMemberPermission[],
): boolean {
  if (role === "owner") return false;
  return !samePermissionList(
    normalizeProfessionalPermissions(permissions),
    DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS[role],
  );
}

export function isCustomCompanyPermissions(
  role: CompanyMemberRole,
  permissions: readonly CompanyMemberPermission[],
): boolean {
  if (role === "owner") return false;
  return !samePermissionList(
    normalizeCompanyPermissions(permissions),
    DEFAULT_COMPANY_ROLE_PERMISSIONS[role],
  );
}

type ProfessionalMembershipAccess = {
  role: ProfessionalMemberRole;
  permissions?: readonly ProfessionalMemberPermission[];
};

type CompanyMembershipAccess = {
  role: CompanyMemberRole;
  permissions?: readonly CompanyMemberPermission[];
};

export function hasProfessionalPermission(
  membership: ProfessionalMembershipAccess,
  permission: ProfessionalMemberPermission,
): boolean {
  if (membership.role === "owner") return true;
  const effective = resolveProfessionalPermissions(membership.role, membership.permissions);
  if (permission === "team.view") {
    return effective.includes("team.view") || effective.includes("team.manage");
  }
  return effective.includes(permission);
}

export function hasCompanyPermission(
  membership: CompanyMembershipAccess,
  permission: CompanyMemberPermission,
): boolean {
  if (membership.role === "owner") return true;
  const effective = resolveCompanyPermissions(membership.role, membership.permissions);
  if (permission === "team.view") {
    return effective.includes("team.view") || effective.includes("team.manage");
  }
  if (permission === "leads.assigned") {
    return effective.includes("leads.assigned") || effective.includes("leads.manage");
  }
  return effective.includes(permission);
}

export function canAccessProfessionalWorkspace(
  membership: ProfessionalMembershipAccess,
): boolean {
  return (
    hasProfessionalPermission(membership, "listing.edit") ||
    hasProfessionalPermission(membership, "listing.submit") ||
    hasProfessionalPermission(membership, "affiliations.manage")
  );
}

export function canAccessCompanyWorkspace(
  membership: CompanyMembershipAccess,
): boolean {
  return (
    hasCompanyPermission(membership, "listing.edit") ||
    hasCompanyPermission(membership, "listing.submit") ||
    hasCompanyPermission(membership, "affiliations.manage")
  );
}

export function canManageProfessionalLeads(
  membership: ProfessionalMembershipAccess,
): boolean {
  return hasProfessionalPermission(membership, "leads.manage");
}

export function canManageAllCompanyLeads(
  membership: CompanyMembershipAccess,
): boolean {
  return hasCompanyPermission(membership, "leads.manage");
}

export function canAccessCompanyCrm(
  membership: CompanyMembershipAccess,
): boolean {
  return (
    hasCompanyPermission(membership, "leads.manage") ||
    hasCompanyPermission(membership, "leads.assigned")
  );
}

export function getCompanyCrmScope(
  membership: CompanyMembershipAccess,
): "all" | "assigned" | "none" {
  if (canManageAllCompanyLeads(membership)) return "all";
  if (hasCompanyPermission(membership, "leads.assigned")) return "assigned";
  return "none";
}

export function canViewProfessionalTeam(
  membership: ProfessionalMembershipAccess,
): boolean {
  return hasProfessionalPermission(membership, "team.view");
}

export function canManageProfessionalTeam(
  membership: ProfessionalMembershipAccess,
): boolean {
  return membership.role === "owner" || hasProfessionalPermission(membership, "team.manage");
}

export function canViewCompanyTeam(
  membership: CompanyMembershipAccess,
): boolean {
  return hasCompanyPermission(membership, "team.view");
}

export function canManageCompanyTeam(
  membership: CompanyMembershipAccess,
): boolean {
  return membership.role === "owner" || hasCompanyPermission(membership, "team.manage");
}

/**
 * Whether a viewer with team-management authority can edit or remove a specific
 * target member. Owners may manage anyone (subject to the last-owner guard);
 * non-owners with `team.manage` may only manage non-owners who do not hold
 * `team.manage`, and never themselves.
 */
export function canManageTargetProfessionalMember(
  viewer: ProfessionalMembershipAccess & { membershipId: string },
  target: ProfessionalMembershipAccess & { membershipId: string },
): boolean {
  if (!canManageProfessionalTeam(viewer)) return false;
  if (viewer.role === "owner") return true;
  if (viewer.membershipId === target.membershipId) return false;
  if (target.role === "owner") return false;
  if (hasProfessionalPermission(target, "team.manage")) return false;
  return true;
}

export function canManageTargetCompanyMember(
  viewer: CompanyMembershipAccess & { membershipId: string },
  target: CompanyMembershipAccess & { membershipId: string },
): boolean {
  if (!canManageCompanyTeam(viewer)) return false;
  if (viewer.role === "owner") return true;
  if (viewer.membershipId === target.membershipId) return false;
  if (target.role === "owner") return false;
  if (hasCompanyPermission(target, "team.manage")) return false;
  return true;
}

/**
 * Permissions stored on a non-owner row when persisting custom permissions.
 * Returns `undefined` when storing an Owner (implicit all).
 */
export function storedProfessionalPermissions(
  role: ProfessionalMemberRole,
  permissions?: readonly ProfessionalMemberPermission[],
): ProfessionalMemberPermission[] | undefined {
  if (role === "owner") return undefined;
  return permissions === undefined
    ? undefined
    : normalizeProfessionalPermissions(permissions);
}

export function storedCompanyPermissions(
  role: CompanyMemberRole,
  permissions?: readonly CompanyMemberPermission[],
): CompanyMemberPermission[] | undefined {
  if (role === "owner") return undefined;
  return permissions === undefined
    ? undefined
    : normalizeCompanyPermissions(permissions);
}
