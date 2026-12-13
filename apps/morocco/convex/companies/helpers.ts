import { assertValidSlug } from "@annuaire-sante/seo/slug";
import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import { hasPermission, requirePermission } from "../authorization/helpers";
import {
  requireCity,
  requireNeighborhood,
  requireProvincePrefecture,
  requireRegion,
} from "../geography/helpers";
import { sanitizeProviderContactValue } from "../providers/contactValidation";
import {
  MAXIMUM_COMPANY_CUSTOM_ROLES,
  canAccessCompanyCrm,
  canAccessCompanyWorkspace,
  canManageCompanyTeam,
  hasCompanyPermission,
  type CompanyMemberPermission,
} from "../providers/permissions";
import {
  requireCompanyCategory,
  requireEquipmentType,
  requireService,
  requireServiceCategory,
} from "../taxonomies/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import type {
  CompanyContactType,
  CompanyMemberRole,
  CompanyServiceAreaScopeLevel,
} from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

export const MAXIMUM_COMPANY_MEMBERS = 64;
export const MAXIMUM_COMPANY_CATEGORIES = 16;
export const MAXIMUM_COMPANY_SERVICES = 64;
export const MAXIMUM_COMPANY_EQUIPMENT = 128;
export const MAXIMUM_COMPANY_BRANCHES = 32;
export const MAXIMUM_COMPANY_SERVICE_AREAS = 128;
export const MAXIMUM_COMPANY_CONTACTS = 32;
export const MAXIMUM_BRANCH_CONTACTS = 24;
export const MAXIMUM_COMPANY_DISPLAY_NAME_LENGTH = 160;
export const MAXIMUM_COMPANY_HEADLINE_LENGTH = 240;
export const MAXIMUM_COMPANY_DESCRIPTION_LENGTH = 8_000;

export function companyError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

function normalizeText(value: string): string {
  return value.trim().replaceAll(/\s+/g, " ");
}

export function sanitizeCompanySlug(value: string): string {
  try {
    return assertValidSlug(value.trim());
  } catch {
    companyError(
      "INVALID_COMPANY_SLUG",
      "Slug must be lowercase, ASCII-safe, human-readable, and hyphen-separated.",
    );
  }
}

export function sanitizeCompanyDisplayName(value: string): string {
  const name = normalizeText(value);
  if (name.length === 0 || name.length > MAXIMUM_COMPANY_DISPLAY_NAME_LENGTH) {
    companyError(
      "INVALID_COMPANY_DISPLAY_NAME",
      "displayName must contain between 1 and 160 characters.",
    );
  }
  return name;
}

export function sanitizeOptionalCompanyNarrative(
  value: string | undefined,
  field: string,
  maximumLength: number,
): string | undefined {
  if (value === undefined) return undefined;
  const text = value.trim();
  if (text.length === 0) return undefined;
  if (text.length > maximumLength) {
    companyError(
      "INVALID_COMPANY_CONTENT",
      field + " must contain at most " + maximumLength + " characters.",
    );
  }
  return text;
}

export function sanitizeBranchLabel(value: string | undefined) {
  return sanitizeOptionalCompanyNarrative(
    value,
    "branchLabel",
    MAXIMUM_COMPANY_DISPLAY_NAME_LENGTH,
  );
}

export function sanitizeCompanySortOrder(value: number): number;
export function sanitizeCompanySortOrder(value: undefined): undefined;
export function sanitizeCompanySortOrder(
  value: number | undefined,
): number | undefined;
export function sanitizeCompanySortOrder(value: number | undefined) {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(value) || value < 0 || value > 1_000_000) {
    companyError(
      "INVALID_SORT_ORDER",
      "sortOrder must be an integer between 0 and 1000000.",
    );
  }
  return value;
}

export function sanitizeCompanyContactValue(
  type: CompanyContactType,
  value: string,
) {
  return sanitizeProviderContactValue(type, value, companyError);
}

export async function requireCompany(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
): Promise<Doc<"companies">> {
  const company = await ctx.db.get("companies", companyId);
  if (company === null) {
    companyError("COMPANY_NOT_FOUND", "Company was not found.");
  }
  return company;
}

export function assertCompanyMutable(company: Doc<"companies">) {
  if (company.profileStatus === "archived") {
    companyError(
      "ARCHIVED_COMPANY_IMMUTABLE",
      "Archived Companies cannot be modified.",
    );
  }
}

export async function ensureUniqueCompanySlug(
  ctx: DatabaseCtx,
  slug: string,
  excludingId?: Id<"companies">,
) {
  const existing = await ctx.db
    .query("companies")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  if (existing !== null && existing._id !== excludingId) {
    companyError("DUPLICATE_COMPANY_SLUG", "Company slug is already in use.");
  }
}

export async function findCompanyMembership(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  countryUserId: Id<"countryUsers">,
) {
  return await ctx.db
    .query("companyMembers")
    .withIndex("by_company_and_user", (index) =>
      index.eq("companyId", companyId).eq("countryUserId", countryUserId),
    )
    .unique();
}

/**
 * The membership through which a Country User may act on a Company. An account
 * with effective administrative access never acts through a membership, even
 * one recorded before account separation was enforced, so an active membership
 * of such an account resolves to null here.
 */
export async function findActingCompanyMembership(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  countryUserId: Id<"countryUsers">,
) {
  const membership = await findCompanyMembership(ctx, companyId, countryUserId);
  if (membership?.status !== "active") return membership;
  return (await hasAdministrativeAccess(ctx, countryUserId)) ? null : membership;
}

/**
 * Memberships that occupy a Company Team seat: active and suspended. A removed
 * (archived) membership is kept so Lead assignment history stays resolvable,
 * but it no longer counts toward the team limit or blocks a new invitation.
 */
export async function listCurrentCompanyMembers(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const [active, suspended] = await Promise.all(
    (["active", "suspended"] as const).map((status) =>
      ctx.db
        .query("companyMembers")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", companyId).eq("status", status),
        )
        .take(MAXIMUM_COMPANY_MEMBERS + 1),
    ),
  );
  const rows = [...(active ?? []), ...(suspended ?? [])];
  if (rows.length > MAXIMUM_COMPANY_MEMBERS) {
    companyError(
      "COMPANY_MEMBER_LIMIT",
      "This Company has too many memberships.",
    );
  }
  return rows;
}

/** Every Custom Company Role of one Company, bounded by the role limit. */
export async function listCompanyCustomRoles(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  return await ctx.db
    .query("companyCustomRoles")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_COMPANY_CUSTOM_ROLES);
}

/**
 * A Custom Company Role of exactly this Company. A role of another Company is
 * reported as missing, so IDs cannot be probed across Companies.
 */
export async function requireCompanyCustomRole(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  customRoleId: Id<"companyCustomRoles">,
) {
  const customRole = await ctx.db.get("companyCustomRoles", customRoleId);
  if (customRole === null || customRole.companyId !== companyId) {
    companyError(
      "COMPANY_CUSTOM_ROLE_NOT_FOUND",
      "This custom role was not found in this Company.",
    );
  }
  return customRole;
}

/** Display name of the Custom Company Role on a membership or invitation, if any. */
export async function presentCustomRoleName(
  ctx: DatabaseCtx,
  row: Pick<Doc<"companyMembers">, "companyId" | "customRoleId">,
): Promise<{ customRoleName?: string }> {
  if (row.customRoleId === undefined) return {};
  const customRole = await ctx.db.get("companyCustomRoles", row.customRoleId);
  return customRole === null || customRole.companyId !== row.companyId
    ? {}
    : { customRoleName: customRole.name };
}

export function hasCompanyCrmAccess(
  membership: Pick<Doc<"companyMembers">, "role" | "permissions">,
): boolean {
  return canAccessCompanyCrm(membership);
}

export async function countActiveCompanyOwners(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const owners = await ctx.db
    .query("companyMembers")
    .withIndex("by_company_and_role", (index) =>
      index.eq("companyId", companyId).eq("role", "owner"),
    )
    .take(MAXIMUM_COMPANY_MEMBERS + 1);
  if (owners.length > MAXIMUM_COMPANY_MEMBERS) {
    companyError(
      "COMPANY_MEMBER_LIMIT",
      "This Company has too many memberships.",
    );
  }
  const accounts = await Promise.all(
    owners.filter((membership) => membership.status === "active")
      .map((membership) => ctx.db.get("countryUsers", membership.countryUserId)),
  );
  return accounts.filter((account) => account?.status === "active").length;
}

export async function requireCompanyMember(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findActingCompanyMembership(
    ctx,
    companyId,
    countryUser._id,
  );
  if (membership === null || membership.status !== "active") {
    companyError(
      "COMPANY_MEMBER_REQUIRED",
      "An active membership in this Company is required.",
    );
  }
  return { countryUser, membership };
}

export async function requireCompanyOwner(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const result = await requireCompanyMember(ctx, companyId);
  if (result.membership.role !== "owner") {
    companyError(
      "COMPANY_OWNER_REQUIRED",
      "An active owner membership in this Company is required.",
    );
  }
  return result;
}

export async function requireCompanyTeamManager(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const result = await requireCompanyMember(ctx, companyId);
  if (!canManageCompanyTeam(result.membership)) {
    companyError(
      "COMPANY_OWNER_REQUIRED",
      "An active owner or team manager membership in this Company is required.",
    );
  }
  return result;
}

export async function requireCompanyPermissionAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  permission: CompanyMemberPermission,
) {
  const company = await requireCompany(ctx, companyId);
  const countryUser = await requireActiveCountryUser(ctx);
  if (await hasPermission(ctx, countryUser._id, "companies.manage")) {
    return { company, countryUser, via: "admin" as const, membership: null };
  }

  const membership = await findActingCompanyMembership(
    ctx,
    companyId,
    countryUser._id,
  );
  if (
    membership !== null &&
    membership.status === "active" &&
    hasCompanyPermission(membership, permission)
  ) {
    return { company, countryUser, via: "member" as const, membership };
  }

  companyError(
    "FORBIDDEN",
    "You do not have permission to manage this Company.",
  );
}

export async function requireCompanyManageAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  return await requireCompanyPermissionAccess(ctx, companyId, "listing.edit");
}

export async function requireCompanySubmitAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  return await requireCompanyPermissionAccess(ctx, companyId, "listing.submit");
}

export async function requireCompanyWorkspaceAccess(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const company = await requireCompany(ctx, companyId);
  const countryUser = await requireActiveCountryUser(ctx);
  if (await hasPermission(ctx, countryUser._id, "companies.manage")) {
    return { company, countryUser, via: "admin" as const, membership: null };
  }

  const membership = await findActingCompanyMembership(
    ctx,
    companyId,
    countryUser._id,
  );
  if (
    membership !== null &&
    membership.status === "active" &&
    canAccessCompanyWorkspace(membership)
  ) {
    return { company, countryUser, via: "member" as const, membership };
  }

  companyError(
    "FORBIDDEN",
    "You do not have permission to access this Company workspace.",
  );
}

export async function requireCompanyAdmin(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "companies.manage");
}

export async function requireCompanyPublisher(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "companies.publish");
}

export async function requireCompanyMembersAdmin(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "companies.members.manage");
}

export async function assertNotRemovingLastCompanyOwner(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  current: Pick<Doc<"companyMembers">, "countryUserId" | "role" | "status">,
  nextRole: CompanyMemberRole,
  nextStatus: Doc<"companyMembers">["status"],
) {
  if (
    current.role === "owner" &&
    current.status === "active" &&
    (nextRole !== "owner" || nextStatus !== "active") &&
    (await ctx.db.get("countryUsers", current.countryUserId))?.status === "active" &&
    (await countActiveCompanyOwners(ctx, companyId)) <= 1
  ) {
    companyError(
      "LAST_COMPANY_OWNER_REQUIRED",
      "The last active Company owner cannot be removed or demoted.",
    );
  }
}

export async function requireActiveCompanyCategory(
  ctx: DatabaseCtx,
  categoryId: Id<"companyCategories">,
) {
  const category = await requireCompanyCategory(ctx, categoryId);
  if (category.status !== "active") {
    companyError(
      "INACTIVE_COMPANY_CATEGORY",
      "Only active Company Categories can be assigned.",
    );
  }
  return category;
}

export async function requireActiveCompanyService(
  ctx: DatabaseCtx,
  serviceId: Id<"services">,
) {
  const service = await requireService(ctx, serviceId);
  if (service.status !== "active") {
    companyError("INACTIVE_SERVICE", "Only active Services can be assigned.");
  }
  const category = await requireServiceCategory(ctx, service.serviceCategoryId);
  if (category.status !== "active") {
    companyError(
      "INACTIVE_SERVICE_CATEGORY",
      "A Service with an inactive category cannot be assigned.",
    );
  }
  return service;
}

export async function requireActiveCompanyEquipmentType(
  ctx: DatabaseCtx,
  equipmentTypeId: Id<"equipmentTypes">,
) {
  const equipmentType = await requireEquipmentType(ctx, equipmentTypeId);
  if (equipmentType.status !== "active") {
    companyError(
      "INACTIVE_EQUIPMENT_TYPE",
      "Only active Equipment Types can be assigned.",
    );
  }
  return equipmentType;
}

export function assertEquipmentCapabilities(capabilities: {
  offersSale: boolean;
  offersRental: boolean;
  offersDelivery: boolean;
  offersInstallation: boolean;
  offersMaintenance: boolean;
}) {
  if (!Object.values(capabilities).some(Boolean)) {
    companyError(
      "EMPTY_EQUIPMENT_CAPABILITIES",
      "At least one equipment capability must be enabled.",
    );
  }
}

export async function clearOtherPrimaryCompanyCategories(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  keepId: Id<"companyCategoryLinks">,
) {
  const primaries = await ctx.db
    .query("companyCategoryLinks")
    .withIndex("by_company_status_and_primary", (index) =>
      index
        .eq("companyId", companyId)
        .eq("status", "active")
        .eq("isPrimary", true),
    )
    .take(MAXIMUM_COMPANY_CATEGORIES + 1);
  if (primaries.length > MAXIMUM_COMPANY_CATEGORIES) {
    companyError("COMPANY_CATEGORY_LIMIT", "Company Category limit exceeded.");
  }
  await Promise.all(
    primaries
      .filter((row) => row._id !== keepId)
      .map((row) =>
        ctx.db.patch("companyCategoryLinks", row._id, {
          isPrimary: false,
          updatedAt: Math.max(Date.now(), row.updatedAt + 1),
        }),
      ),
  );
}

export async function clearOtherPrimaryCompanyBranches(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  keepId: Id<"companyBranches">,
) {
  const primaries = await ctx.db
    .query("companyBranches")
    .withIndex("by_company_status_and_primary", (index) =>
      index
        .eq("companyId", companyId)
        .eq("status", "active")
        .eq("isPrimary", true),
    )
    .take(MAXIMUM_COMPANY_BRANCHES + 1);
  if (primaries.length > MAXIMUM_COMPANY_BRANCHES) {
    companyError("COMPANY_BRANCH_LIMIT", "Company Branch limit exceeded.");
  }
  await Promise.all(
    primaries
      .filter((row) => row._id !== keepId)
      .map((row) =>
        ctx.db.patch("companyBranches", row._id, {
          isPrimary: false,
          updatedAt: Math.max(Date.now(), row.updatedAt + 1),
        }),
      ),
  );
}

export async function clearOtherPrimaryCompanyContacts(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  type: CompanyContactType,
  keepId: Id<"companyContactMethods">,
) {
  const primaries = await ctx.db
    .query("companyContactMethods")
    .withIndex("by_company_type_status_and_primary", (index) =>
      index
        .eq("companyId", companyId)
        .eq("type", type)
        .eq("status", "active")
        .eq("isPrimary", true),
    )
    .take(MAXIMUM_COMPANY_CONTACTS + 1);
  await Promise.all(
    primaries
      .filter((row) => row._id !== keepId)
      .map((row) =>
        ctx.db.patch("companyContactMethods", row._id, {
          isPrimary: false,
          updatedAt: Date.now(),
        }),
      ),
  );
}

export async function clearOtherPrimaryBranchContacts(
  ctx: MutationCtx,
  branchId: Id<"companyBranches">,
  type: CompanyContactType,
  keepId: Id<"branchContactMethods">,
) {
  const primaries = await ctx.db
    .query("branchContactMethods")
    .withIndex("by_branch_type_status_and_primary", (index) =>
      index
        .eq("branchId", branchId)
        .eq("type", type)
        .eq("status", "active")
        .eq("isPrimary", true),
    )
    .take(MAXIMUM_BRANCH_CONTACTS + 1);
  await Promise.all(
    primaries
      .filter((row) => row._id !== keepId)
      .map((row) =>
        ctx.db.patch("branchContactMethods", row._id, {
          isPrimary: false,
          updatedAt: Date.now(),
        }),
      ),
  );
}

export async function requireCompanyBranch(
  ctx: DatabaseCtx,
  branchId: Id<"companyBranches">,
) {
  const branch = await ctx.db.get("companyBranches", branchId);
  if (branch === null) {
    companyError("COMPANY_BRANCH_NOT_FOUND", "Company Branch was not found.");
  }
  return branch;
}

export async function requireCompanyBranchForCompany(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  branchId: Id<"companyBranches">,
) {
  const branch = await requireCompanyBranch(ctx, branchId);
  if (branch.companyId !== companyId) {
    companyError(
      "COMPANY_BRANCH_SCOPE_MISMATCH",
      "This Branch does not belong to the authorized Company.",
    );
  }
  return branch;
}

export async function requireCompanyBranchManageAccess(
  ctx: DatabaseCtx,
  branchId: Id<"companyBranches">,
) {
  const branch = await requireCompanyBranch(ctx, branchId);
  const access = await requireCompanyManageAccess(ctx, branch.companyId);
  return { branch, ...access };
}

export async function validateCompanyServiceAreaHierarchy(
  ctx: DatabaseCtx,
  area: {
    scopeLevel: CompanyServiceAreaScopeLevel;
    regionId: Id<"regions">;
    provincePrefectureId?: Id<"provincesPrefectures">;
    cityId?: Id<"cities">;
    neighborhoodId?: Id<"neighborhoods">;
  },
) {
  const region = await requireRegion(ctx, area.regionId);
  if (region.status !== "active") {
    companyError("INACTIVE_REGION", "Service Area Region must be active.");
  }

  if (area.scopeLevel === "region") {
    if (
      area.provincePrefectureId !== undefined ||
      area.cityId !== undefined ||
      area.neighborhoodId !== undefined
    ) {
      companyError(
        "INVALID_SERVICE_AREA_SCOPE",
        "Region scope accepts only regionId.",
      );
    }
    return;
  }

  if (area.provincePrefectureId === undefined) {
    companyError(
      "INVALID_SERVICE_AREA_SCOPE",
      "Province/Prefecture is required for this scope.",
    );
  }
  const province = await requireProvincePrefecture(
    ctx,
    area.provincePrefectureId,
  );
  if (province.status !== "active" || province.regionId !== area.regionId) {
    companyError(
      "INCONSISTENT_SERVICE_AREA_HIERARCHY",
      "Province/Prefecture must be active and belong to the Region.",
    );
  }

  if (area.scopeLevel === "province_prefecture") {
    if (area.cityId !== undefined || area.neighborhoodId !== undefined) {
      companyError(
        "INVALID_SERVICE_AREA_SCOPE",
        "Province/Prefecture scope cannot include City or Neighborhood.",
      );
    }
    return;
  }

  if (area.cityId === undefined) {
    companyError(
      "INVALID_SERVICE_AREA_SCOPE",
      "City is required for this scope.",
    );
  }
  const city = await requireCity(ctx, area.cityId);
  if (
    city.status !== "active" ||
    city.regionId !== area.regionId ||
    city.provincePrefectureId !== area.provincePrefectureId
  ) {
    companyError(
      "INCONSISTENT_SERVICE_AREA_HIERARCHY",
      "City must be active and belong to the selected hierarchy.",
    );
  }

  if (area.scopeLevel === "city") {
    if (area.neighborhoodId !== undefined) {
      companyError(
        "INVALID_SERVICE_AREA_SCOPE",
        "City scope cannot include Neighborhood.",
      );
    }
    return;
  }

  if (area.neighborhoodId === undefined) {
    companyError(
      "INVALID_SERVICE_AREA_SCOPE",
      "Neighborhood is required for Neighborhood scope.",
    );
  }
  const neighborhood = await requireNeighborhood(ctx, area.neighborhoodId);
  if (neighborhood.status !== "active" || neighborhood.cityId !== area.cityId) {
    companyError(
      "INCONSISTENT_SERVICE_AREA_HIERARCHY",
      "Neighborhood must be active and belong to the selected City.",
    );
  }
}

export async function findCompanyServiceArea(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  area: {
    scopeLevel: CompanyServiceAreaScopeLevel;
    regionId: Id<"regions">;
    provincePrefectureId?: Id<"provincesPrefectures">;
    cityId?: Id<"cities">;
    neighborhoodId?: Id<"neighborhoods">;
  },
) {
  return await ctx.db
    .query("companyServiceAreas")
    .withIndex("by_company_and_scope", (index) =>
      index
        .eq("companyId", companyId)
        .eq("scopeLevel", area.scopeLevel)
        .eq("regionId", area.regionId)
        .eq("provincePrefectureId", area.provincePrefectureId)
        .eq("cityId", area.cityId)
        .eq("neighborhoodId", area.neighborhoodId),
    )
    .unique();
}
