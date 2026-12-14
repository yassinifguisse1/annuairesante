import { listingMediaActionValidator } from "../listingMedia/validators";
import { storedOpeningHoursValidator } from "../openingHours/validators";
import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationResult,
} from "convex/server";
import { ConvexError, v, type Infer } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import { query } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import { affiliationStatusValidator } from "../affiliations/validators";
import { ADMIN_ACTIVITY_PERMISSIONS, type PermissionKey } from "../authorization/catalog";
import { requireAnyPermission, requirePermission } from "../authorization/helpers";
import { claimStatusValidator } from "../claims/validators";
import { appLocaleValidator } from "../localization";
import {
  loadPublicCompanyCard,
  loadPublicCompanyProfile,
} from "../publicDirectory/present";
import {
  publicCompanyCardValidator,
  publicCompanyProfileValidator,
} from "../publicDirectory/validators";
import { listingStatusActionValidator } from "../providers/validators";
import { requireActiveCountryUser } from "../users/helpers";
import { countryUserStatusValidator } from "../users/validators";
import { companyVerificationLevelValidator, verificationRequestStatusValidator } from "../verification/validators";
import {
  MAXIMUM_BRANCH_CONTACTS,
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CONTACTS,
  MAXIMUM_COMPANY_DISPLAY_NAME_LENGTH,
  MAXIMUM_COMPANY_MEMBERS,
  presentCustomRoleName,
  requireCompany,
  requireCompanyManageAccess,
  requireCompanyPublisher,
} from "./helpers";
import { loadPublicCompany, presentManagedCompany } from "./present";
import { loadCompanyPublicationReview } from "./publicationReview";
import {
  companyBranchStatusValidator,
  companyContactTypeValidator,
  companyMemberRoleValidator,
  companyMemberStatusValidator,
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
  customServices: v.array(v.string()),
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
      openingHours: v.optional(storedOpeningHoursValidator),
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
  customServices: v.optional(v.array(v.string())),
  updatedAt: v.number(),
});

const adminListItemValidator = v.object({
  _id: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: companyProfileStatusValidator,
  verificationStatus: companyVerificationStatusValidator,
  updatedAt: v.number(),
  publishedAt: v.optional(v.number()),
});

const historyKindValidator = v.union(
  v.literal("claims"),
  v.literal("verification"),
  v.literal("revocations"),
  v.literal("affiliations"),
  v.literal("members"),
  v.literal("status"),
  v.literal("media"),
);
type HistoryKind = Infer<typeof historyKindValidator>;

const historyPermissions = {
  claims: ADMIN_ACTIVITY_PERMISSIONS.claim,
  verification: ADMIN_ACTIVITY_PERMISSIONS.verification,
  revocations: ADMIN_ACTIVITY_PERMISSIONS.verification,
  affiliations: "affiliations.manage",
  members: "companies.members.manage",
  status: "companies.manage",
  media: "companies.manage",
} as const satisfies Record<HistoryKind, PermissionKey>;

const companyPublicationReviewValidator = publicCompanyProfileValidator.extend({
  companyId: v.id("companies"),
  revision: v.string(),
  profileStatus: companyProfileStatusValidator,
  verificationStatus: companyVerificationStatusValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
  publishedAt: v.optional(v.number()),
  canBrowsePublished: v.boolean(),
  canManageMembers: v.boolean(),
  historyKinds: v.array(historyKindValidator),
});

const historyMetadata = v.object({
  updatedAt: v.number(),
  eventId: v.optional(v.union(
    v.id("companyClaims"),
    v.id("companyVerificationRequests"),
    v.id("companyVerificationEvents"),
  )),
});
const historyItemValidator = v.union(
  historyMetadata.extend({ kind: v.literal("claims"), _id: v.id("companyClaims"), status: claimStatusValidator }),
  historyMetadata.extend({
    kind: v.literal("verification"), _id: v.id("companyVerificationRequests"),
    status: verificationRequestStatusValidator, level: companyVerificationLevelValidator,
  }),
  historyMetadata.extend({
    kind: v.literal("revocations"), _id: v.id("companyVerificationEvents"),
    status: v.literal("revoked"), previousStatus: companyVerificationStatusValidator,
  }),
  historyMetadata.extend({
    kind: v.literal("affiliations"), _id: v.id("professionalCompanyAffiliations"),
    status: affiliationStatusValidator, name: v.union(v.string(), v.null()),
  }),
  historyMetadata.extend({
    kind: v.literal("members"), _id: v.id("companyMembers"),
    status: companyMemberStatusValidator, name: v.union(v.string(), v.null()), role: companyMemberRoleValidator,
    customRoleName: v.optional(v.string()),
  }),
  historyMetadata.extend({
    kind: v.literal("status"), _id: v.id("companyStatusEvents"),
    status: companyProfileStatusValidator, previousStatus: companyProfileStatusValidator,
    action: listingStatusActionValidator, reason: v.optional(v.string()), name: v.union(v.string(), v.null()),
  }),
  historyMetadata.extend({
    kind: v.literal("media"), _id: v.id("listingMediaEvents"),
    action: listingMediaActionValidator, actorKind: v.union(v.literal("administrator"), v.literal("provider")),
    name: v.union(v.string(), v.null()),
  }),
);

async function mapHistoryPage<Row>(
  result: PaginationResult<Row>,
  present: (row: Row) => Infer<typeof historyItemValidator> | Promise<Infer<typeof historyItemValidator>>,
) {
  return { ...result, page: await Promise.all(result.page.map(present)) };
}

function presentAdminListItem({ _id, slug, displayName, profileStatus, verificationStatus, updatedAt, publishedAt }: Doc<"companies">) {
  return { _id, slug, displayName, profileStatus, verificationStatus, updatedAt, ...(publishedAt === undefined ? {} : { publishedAt }) };
}

function normalizeCompanySearch(search?: string) {
  const input = search?.trim().slice(0, MAXIMUM_COMPANY_DISPLAY_NAME_LENGTH);
  if (!input) return undefined;
  return input.match(/[\p{L}\p{N}]+/gu)?.slice(0, 16).join(" ") ?? "";
}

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
  customRoleName: v.optional(v.string()),
  status: companyMemberStatusValidator,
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
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminListItemValidator),
  handler: async (ctx, { profileStatus, search, paginationOpts }) => {
    await requirePermission(ctx, "companies.manage");
    const term = normalizeCompanySearch(search);
    if (term === "") return { page: [], isDone: true, continueCursor: "" };
    const companies = ctx.db.query("companies");
    const listings = term
      ? companies.withSearchIndex("search_display_name", (index) => {
          const matches = index.search("displayName", term);
          return profileStatus === undefined ? matches : matches.eq("profileStatus", profileStatus);
        })
      : profileStatus === undefined
        ? companies.order("desc")
        : companies.withIndex("by_profile_status_and_updated", (index) =>
            index.eq("profileStatus", profileStatus),
          ).order("desc");
    const result = await listings.paginate(paginationOpts);

    return {
      ...result,
      page: result.page.map(presentAdminListItem),
    };
  },
});

export const listCompaniesPendingReviewAdmin = query({
  args: { paginationOpts: paginationOptsValidator, search: v.optional(v.string()) },
  returns: paginationResultValidator(adminListItemValidator),
  handler: async (ctx, { paginationOpts, search }) => {
    await requireCompanyPublisher(ctx);
    const term = normalizeCompanySearch(search);
    if (term === "") return { page: [], isDone: true, continueCursor: "" };
    const pending = ctx.db.query("companies");
    const result = await (term
      ? pending.withSearchIndex("search_display_name", (q) =>
          q.search("displayName", term).eq("profileStatus", "pending_review"),
        )
      : pending.withIndex("by_profile_status_and_updated", (q) =>
          q.eq("profileStatus", "pending_review"),
        )
    ).paginate(paginationOpts);

    return {
      ...result,
      page: result.page.map(presentAdminListItem),
    };
  },
});

export const getCompanyPublicationReviewBySlug = query({
  args: { slug: v.string(), locale: appLocaleValidator },
  returns: v.union(companyPublicationReviewValidator, v.null()),
  handler: async (ctx, { slug, locale }) => {
    const { permissionKeys } = await requireAnyPermission(ctx, ["companies.publish"]);
    if (!isValidSlug(slug)) return null;
    const company = await ctx.db.query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!company) return null;

    const canBrowsePublished = permissionKeys.has("companies.manage");
    const { profile, revision } = await loadCompanyPublicationReview(ctx, company, locale);
    return {
      ...profile,
      companyId: company._id,
      revision,
      profileStatus: company.profileStatus,
      verificationStatus: company.verificationStatus,
      createdAt: company._creationTime,
      updatedAt: company.updatedAt,
      ...(company.publishedAt === undefined ? {} : { publishedAt: company.publishedAt }),
      canBrowsePublished,
      canManageMembers: canBrowsePublished && permissionKeys.has("companies.members.manage"),
      historyKinds: canBrowsePublished
        ? (Object.keys(historyPermissions) as HistoryKind[]).filter((kind) => permissionKeys.has(historyPermissions[kind]))
        : [],
    };
  },
});

export const listCompanyHistoryAdmin = query({
  args: {
    companyId: v.id("companies"),
    kind: historyKindValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(historyItemValidator),
  handler: async (ctx, { companyId, kind, paginationOpts }) => {
    const { permissionKeys } = await requireAnyPermission(ctx, ["companies.publish"]);
    if (!permissionKeys.has("companies.manage") || !permissionKeys.has(historyPermissions[kind])) {
      throw new ConvexError({ code: "FORBIDDEN", message: "You do not have permission to view this listing history." });
    }
    await requireCompany(ctx, companyId);
    const options = { ...paginationOpts, numItems: Math.min(25, paginationOpts.numItems) };

    switch (kind) {
      case "claims": {
        const result = await ctx.db.query("companyClaims")
          .withIndex("by_company", (index) => index.eq("companyId", companyId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, ({ _id, status, updatedAt }) => ({
          _id, kind, status, updatedAt,
          ...(status === "approved" || status === "rejected" ? { eventId: _id } : {}),
        }));
      }
      case "verification": {
        const result = await ctx.db.query("companyVerificationRequests")
          .withIndex("by_company_and_submitted_at", (index) =>
            index.eq("companyId", companyId).gt("submittedAt", undefined),
          ).order("desc").paginate(options);
        return await mapHistoryPage(result, ({ _id, status, requestedLevel, updatedAt }) => ({
          _id, kind, status, level: requestedLevel, updatedAt,
          ...(status === "approved" || status === "rejected" ? { eventId: _id } : {}),
        }));
      }
      case "revocations": {
        const result = await ctx.db.query("companyVerificationEvents")
          .withIndex("by_company", (index) => index.eq("companyId", companyId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, ({ _id, previousStatus, createdAt }) => ({
          _id, kind, status: "revoked", previousStatus, updatedAt: createdAt, eventId: _id,
        }));
      }
      case "affiliations": {
        const result = await ctx.db.query("professionalCompanyAffiliations")
          .withIndex("by_company", (index) => index.eq("companyId", companyId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async ({ _id, professionalId, status, updatedAt }) => ({
          _id, kind, status, updatedAt, name: (await ctx.db.get("professionals", professionalId))?.displayName ?? null,
        }));
      }
      case "members": {
        const result = await ctx.db.query("companyMembers")
          .withIndex("by_company", (index) => index.eq("companyId", companyId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async (row) => ({
          _id: row._id, kind, status: row.status, role: row.role, updatedAt: row.updatedAt,
          name: (await ctx.db.get("countryUsers", row.countryUserId))?.displayName ?? null,
          ...(await presentCustomRoleName(ctx, row)),
        }));
      }
      case "status": {
        const result = await ctx.db.query("companyStatusEvents")
          .withIndex("by_company", (index) => index.eq("companyId", companyId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async ({ _id, action, previousStatus, newStatus, reason, actorCountryUserId, createdAt }) => ({
          _id, kind, action, previousStatus, status: newStatus, updatedAt: createdAt,
          ...(reason === undefined ? {} : { reason }),
          name: (await ctx.db.get("countryUsers", actorCountryUserId))?.displayName ?? null,
        }));
      }
      case "media": {
        const result = await ctx.db.query("listingMediaEvents")
          .withIndex("by_company_and_created", (index) => index.eq("companyId", companyId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async ({ _id, action, actorKind, actorCountryUserId, createdAt }) => ({
          _id, kind, action, actorKind, updatedAt: createdAt,
          name: (await ctx.db.get("countryUsers", actorCountryUserId))?.displayName ?? null,
        }));
      }
    }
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
    // Administrative accounts never act through a membership.
    if (await hasAdministrativeAccess(ctx, countryUser._id)) return [];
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
          ...(await presentCustomRoleName(ctx, membership)),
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
      displayName: v.union(v.string(), v.null()),
      accountStatus: v.union(countryUserStatusValidator, v.null()),
      role: companyMemberRoleValidator,
      customRoleName: v.optional(v.string()),
      status: companyMemberStatusValidator,
    }),
  ),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "companies.members.manage");
    await requireCompany(ctx, args.companyId);
    const memberships = await ctx.db
      .query("companyMembers")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_MEMBERS);
    return await Promise.all(memberships.map(async (membership) => {
      const account = await ctx.db.get("countryUsers", membership.countryUserId);
      return {
        membershipId: membership._id,
        countryUserId: membership.countryUserId,
        displayName: account?.displayName ?? null,
        accountStatus: account?.status ?? null,
        role: membership.role,
        ...(await presentCustomRoleName(ctx, membership)),
        status: membership.status,
      };
    }));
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
