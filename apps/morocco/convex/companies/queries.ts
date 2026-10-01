import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { appLocaleValidator } from "../localization";
import {
  loadPublicCompanyCard,
  loadPublicCompanyProfile,
} from "../publicDirectory/present";
import {
  publicCompanyCardValidator,
  publicCompanyProfileValidator,
} from "../publicDirectory/validators";
import { requireActiveCountryUser } from "../users/helpers";
import {
  MAXIMUM_BRANCH_CONTACTS,
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CONTACTS,
  MAXIMUM_COMPANY_MEMBERS,
  companyError,
  requireCompany,
  requireCompanyManageAccess,
  requireCompanyWorkspaceTeamReadAccess,
} from "./helpers";
import { loadPublicCompany, presentManagedCompany } from "./present";
import {
  companyBranchStatusValidator,
  companyContactTypeValidator,
  companyMemberRoleValidator,
  companyProfileStatusValidator,
  companyRelationshipStatusValidator,
  companyServiceAreaScopeLevelValidator,
  companyVerificationStatusValidator,
} from "./validators";

const catalogNameValidator = v.object({
  key: v.optional(v.string()),
  slug: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
});

const publicContactValidator = v.object({
  type: companyContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
  sortOrder: v.optional(v.number()),
});

const publicLocationValidator = v.object({
  addressLine1: v.string(),
  addressLine2: v.optional(v.string()),
  postalCode: v.optional(v.string()),
  region: catalogNameValidator,
  provincePrefecture: catalogNameValidator,
  city: catalogNameValidator,
  neighborhood: v.optional(catalogNameValidator),
});

const publicServiceAreaValidator = v.object({
  scopeLevel: companyServiceAreaScopeLevelValidator,
  region: catalogNameValidator,
  provincePrefecture: v.optional(catalogNameValidator),
  city: v.optional(catalogNameValidator),
  neighborhood: v.optional(catalogNameValidator),
});

const publicCompanyValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  descriptionFr: v.optional(v.string()),
  descriptionAr: v.optional(v.string()),
  descriptionEn: v.optional(v.string()),
  verified: v.boolean(),
  publishedAt: v.optional(v.number()),
  categories: v.array(
    catalogNameValidator.extend({
      key: v.string(),
      isPrimary: v.boolean(),
    }),
  ),
  services: v.array(catalogNameValidator.extend({ key: v.string() })),
  equipment: v.array(
    catalogNameValidator.extend({
      key: v.string(),
      offersSale: v.boolean(),
      offersRental: v.boolean(),
      offersDelivery: v.boolean(),
      offersInstallation: v.boolean(),
      offersMaintenance: v.boolean(),
    }),
  ),
  contactMethods: v.array(publicContactValidator),
  branches: v.array(
    v.object({
      branchLabel: v.optional(v.string()),
      isPrimary: v.boolean(),
      location: publicLocationValidator,
      contactMethods: v.array(publicContactValidator),
    }),
  ),
  serviceAreas: v.array(publicServiceAreaValidator),
});

const managedCompanyValidator = v.object({
  _id: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  descriptionFr: v.optional(v.string()),
  descriptionAr: v.optional(v.string()),
  descriptionEn: v.optional(v.string()),
  profileStatus: companyProfileStatusValidator,
  verificationStatus: companyVerificationStatusValidator,
  publishedAt: v.optional(v.number()),
  updatedAt: v.number(),
});

const adminListItemValidator = v.object({
  _id: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: companyProfileStatusValidator,
  updatedAt: v.number(),
  publishedAt: v.optional(v.number()),
});

const managedContactValidator = v.object({
  _id: v.id("companyContactMethods"),
  type: companyContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: companyRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
});

const managedBranchContactValidator = v.object({
  _id: v.id("branchContactMethods"),
  type: companyContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: companyRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
});

const managedBranchValidator = v.object({
  _id: v.id("companyBranches"),
  locationId: v.id("locations"),
  branchLabel: v.optional(v.string()),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: companyBranchStatusValidator,
  updatedAt: v.number(),
  contactMethods: v.array(managedBranchContactValidator),
});

const membershipSummaryValidator = v.object({
  membershipId: v.id("companyMembers"),
  companyId: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: companyProfileStatusValidator,
  role: companyMemberRoleValidator,
  status: companyRelationshipStatusValidator,
});

const companyWorkspaceMemberValidator = v.object({
  displayName: v.string(),
  role: companyMemberRoleValidator,
  status: companyRelationshipStatusValidator,
});

function normalizePublicSlug(value: string) {
  const slug = value.trim();
  return isValidSlug(slug) ? slug : null;
}

export const getPublishedCompanyBySlug = query({
  args: { slug: v.string(), locale: appLocaleValidator },
  returns: v.union(publicCompanyProfileValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (company === null || company.profileStatus !== "published") return null;
    return await loadPublicCompanyProfile(ctx, company, args.locale);
  },
});

export const getPublishedCompanyCardBySlug = query({
  args: { slug: v.string(), locale: appLocaleValidator },
  returns: v.union(publicCompanyCardValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (company === null || company.profileStatus !== "published") return null;
    return await loadPublicCompanyCard(ctx, company, args.locale);
  },
});

export const listCompanies = query({
  args: {
    profileStatus: v.optional(companyProfileStatusValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminListItemValidator),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "companies.manage");
    const result =
      args.profileStatus === undefined
        ? await ctx.db
            .query("companies")
            .order("desc")
            .paginate(args.paginationOpts)
        : await ctx.db
            .query("companies")
            .withIndex("by_profile_status_and_updated", (index) =>
              index.eq("profileStatus", args.profileStatus!),
            )
            .order("desc")
            .paginate(args.paginationOpts);

    return {
      ...result,
      page: result.page.map((company) => ({
        _id: company._id,
        slug: company.slug,
        displayName: company.displayName,
        profileStatus: company.profileStatus,
        updatedAt: company.updatedAt,
        ...(company.publishedAt === undefined
          ? {}
          : { publishedAt: company.publishedAt }),
      })),
    };
  },
});

async function loadManagedCompanyData(
  ctx: Parameters<typeof loadPublicCompany>[0],
  company: Awaited<ReturnType<typeof requireCompany>>,
) {
  const [publicProfile, contacts, branches] = await Promise.all([
    loadPublicCompany(ctx, company),
    ctx.db
      .query("companyContactMethods")
      .withIndex("by_company", (index) => index.eq("companyId", company._id))
      .take(MAXIMUM_COMPANY_CONTACTS),
    ctx.db
      .query("companyBranches")
      .withIndex("by_company", (index) => index.eq("companyId", company._id))
      .take(MAXIMUM_COMPANY_BRANCHES),
  ]);
  const managedBranches = await Promise.all(
    branches.map(async (branch) => {
      const branchContacts = await ctx.db
        .query("branchContactMethods")
        .withIndex("by_branch", (index) => index.eq("branchId", branch._id))
        .take(MAXIMUM_BRANCH_CONTACTS);
      return {
        _id: branch._id,
        locationId: branch.locationId,
        ...(branch.branchLabel === undefined
          ? {}
          : { branchLabel: branch.branchLabel }),
        isPrimary: branch.isPrimary,
        isPublic: branch.isPublic,
        status: branch.status,
        updatedAt: branch.updatedAt,
        contactMethods: branchContacts.map((contact) => ({
          _id: contact._id,
          type: contact.type,
          value: contact.value,
          isPrimary: contact.isPrimary,
          isPublic: contact.isPublic,
          status: contact.status,
          ...(contact.sortOrder === undefined
            ? {}
            : { sortOrder: contact.sortOrder }),
        })),
      };
    }),
  );
  return {
    managed: presentManagedCompany(company),
    publicProfile,
    contactMethods: contacts.map((contact) => ({
      _id: contact._id,
      type: contact.type,
      value: contact.value,
      isPrimary: contact.isPrimary,
      isPublic: contact.isPublic,
      status: contact.status,
      ...(contact.sortOrder === undefined
        ? {}
        : { sortOrder: contact.sortOrder }),
    })),
    branches: managedBranches,
  };
}

const managedCompanyResultValidator = v.object({
  managed: managedCompanyValidator,
  publicProfile: publicCompanyValidator,
  contactMethods: v.array(managedContactValidator),
  branches: v.array(managedBranchValidator),
});

export const getManagedCompany = query({
  args: { companyId: v.id("companies") },
  returns: managedCompanyResultValidator,
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    return await loadManagedCompanyData(ctx, company);
  },
});

export const getCompanyAdminDetail = query({
  args: { companyId: v.id("companies") },
  returns: v.union(managedCompanyResultValidator, v.null()),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "companies.manage");
    const company = await ctx.db.get("companies", args.companyId);
    return company === null ? null : await loadManagedCompanyData(ctx, company);
  },
});

export const getMyCompanyMemberships = query({
  args: {},
  returns: v.array(membershipSummaryValidator),
  handler: async (ctx) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const memberships = await ctx.db
      .query("companyMembers")
      .withIndex("by_user_and_status", (index) =>
        index.eq("countryUserId", countryUser._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_MEMBERS);
    const summaries = await Promise.all(
      memberships.map(async (membership) => {
        const company = await ctx.db.get("companies", membership.companyId);
        if (company === null) return null;
        return {
          membershipId: membership._id,
          companyId: company._id,
          slug: company.slug,
          displayName: company.displayName,
          profileStatus: company.profileStatus,
          role: membership.role,
          status: membership.status,
        };
      }),
    );
    return summaries.filter((row) => row !== null);
  },
});

export const listCompanyMembers = query({
  args: { companyId: v.id("companies") },
  returns: v.array(
    v.object({
      membershipId: v.id("companyMembers"),
      countryUserId: v.id("countryUsers"),
      role: companyMemberRoleValidator,
      status: companyRelationshipStatusValidator,
    }),
  ),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "companies.members.manage");
    await requireCompany(ctx, args.companyId);
    const memberships = await ctx.db
      .query("companyMembers")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_MEMBERS);
    return memberships.map((membership) => ({
      membershipId: membership._id,
      countryUserId: membership.countryUserId,
      role: membership.role,
      status: membership.status,
    }));
  },
});

/**
 * Privacy-safe, read-only Team roster for the Company workspace. This is a
 * Company-membership boundary, not a platform membership-administration API.
 */
export const listCompanyWorkspaceMembers = query({
  args: { companyId: v.id("companies") },
  returns: v.array(companyWorkspaceMemberValidator),
  handler: async (ctx, args) => {
    await requireCompanyWorkspaceTeamReadAccess(ctx, args.companyId);
    const memberships = await ctx.db
      .query("companyMembers")
      .withIndex("by_company", (index) =>
        index.eq("companyId", args.companyId),
      )
      .take(MAXIMUM_COMPANY_MEMBERS + 1);
    if (memberships.length > MAXIMUM_COMPANY_MEMBERS) {
      companyError(
        "COMPANY_MEMBER_LIMIT",
        "This Company has too many memberships.",
      );
    }

    const members = await Promise.all(
      memberships.map(async (membership) => {
        const countryUser = await ctx.db.get(
          "countryUsers",
          membership.countryUserId,
        );
        if (countryUser === null) {
          companyError(
            "COMPANY_MEMBER_ACCOUNT_NOT_FOUND",
            "Company member account was not found.",
          );
        }
        return {
          displayName: countryUser.displayName,
          role: membership.role,
          status: membership.status,
        };
      }),
    );

    return members.sort((left, right) =>
      left.displayName.localeCompare(right.displayName, "fr"),
    );
  },
});

export const listCompanyBranches = query({
  args: { companyId: v.id("companies") },
  returns: v.array(managedBranchValidator),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "companies.manage");
    await requireCompany(ctx, args.companyId);
    const branches = await ctx.db
      .query("companyBranches")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_BRANCHES);
    return await Promise.all(
      branches.map(async (branch) => {
        const contacts = await ctx.db
          .query("branchContactMethods")
          .withIndex("by_branch", (index) => index.eq("branchId", branch._id))
          .take(MAXIMUM_BRANCH_CONTACTS);
        return {
          _id: branch._id,
          locationId: branch.locationId,
          ...(branch.branchLabel === undefined
            ? {}
            : { branchLabel: branch.branchLabel }),
          isPrimary: branch.isPrimary,
          isPublic: branch.isPublic,
          status: branch.status,
          updatedAt: branch.updatedAt,
          contactMethods: contacts.map((contact) => ({
            _id: contact._id,
            type: contact.type,
            value: contact.value,
            isPrimary: contact.isPrimary,
            isPublic: contact.isPublic,
            status: contact.status,
            ...(contact.sortOrder === undefined
              ? {}
              : { sortOrder: contact.sortOrder }),
          })),
        };
      }),
    );
  },
});
