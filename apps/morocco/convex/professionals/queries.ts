import { listingMediaActionValidator } from "../listingMedia/validators";
import { storedOpeningHoursValidator } from "../openingHours/validators";
import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationResult,
} from "convex/server";
import { ConvexError, v, type Infer } from "convex/values";

import { query } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import { affiliationStatusValidator } from "../affiliations/validators";
import { ADMIN_ACTIVITY_PERMISSIONS, type PermissionKey } from "../authorization/catalog";
import { hasPermission, requireAnyPermission, requirePermission } from "../authorization/helpers";
import { claimStatusValidator } from "../claims/validators";
import { appLocaleValidator } from "../localization";
import {
  loadPublicProfessionalCard,
  loadPublicProfessionalProfile,
} from "../publicDirectory/present";
import {
  publicProfessionalCardValidator,
  publicProfessionalProfileValidator,
} from "../publicDirectory/validators";
import { listingStatusActionValidator } from "../providers/validators";
import { requireActiveCountryUser } from "../users/helpers";
import { countryUserStatusValidator } from "../users/validators";
import { professionalVerificationLevelValidator, verificationRequestStatusValidator } from "../verification/validators";
import {
  MAXIMUM_PROFESSIONAL_CONTACTS,
  MAXIMUM_PROFESSIONAL_MEMBERS,
  requireProfessional,
  requireProfessionalManageAccess,
  requireProfessionalPublisher,
} from "./helpers";
import {
  listActiveLanguages,
  loadProfessionalPublicationReview,
  loadProfessionalPublicationRevision,
  loadPublicProfessional,
  presentManagedProfessional,
} from "./present";
import {
  professionalContactTypeValidator,
  professionalMemberRoleValidator,
  professionalMemberStatusValidator,
  professionalProfileStatusValidator,
  professionalRelationshipStatusValidator,
  professionalVerificationStatusValidator,
  serviceAreaScopeLevelValidator,
} from "./validators";

const catalogNameValidator = v.object({
  key: v.optional(v.string()),
  slug: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
});

const publicProfessionValidator = catalogNameValidator.extend({
  key: v.string(),
  isPrimary: v.boolean(),
});

const publicSpecialtyValidator = catalogNameValidator.extend({
  key: v.string(),
  isPrimary: v.boolean(),
});

const publicServiceValidator = catalogNameValidator.extend({
  key: v.string(),
});

const publicLanguageValidator = catalogNameValidator.extend({
  key: v.string(),
});

const publicContactValidator = v.object({
  type: professionalContactTypeValidator,
  value: v.string(),
  isPrimary: v.boolean(),
  sortOrder: v.optional(v.number()),
});

const publicLocationValidator = v.object({
  isPrimary: v.boolean(),
  addressLine1: v.string(),
  addressLine2: v.optional(v.string()),
  postalCode: v.optional(v.string()),
  region: catalogNameValidator,
  provincePrefecture: catalogNameValidator,
  city: catalogNameValidator,
  neighborhood: v.optional(catalogNameValidator),
  openingHours: v.optional(storedOpeningHoursValidator),
});

const publicServiceAreaValidator = v.object({
  scopeLevel: serviceAreaScopeLevelValidator,
  region: catalogNameValidator,
  provincePrefecture: v.optional(catalogNameValidator),
  city: v.optional(catalogNameValidator),
  neighborhood: v.optional(catalogNameValidator),
});

const publicProfessionalValidator = v.object({
  slug: v.string(),
  displayName: v.string(),
  firstName: v.optional(v.string()),
  lastName: v.optional(v.string()),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  bioFr: v.optional(v.string()),
  bioAr: v.optional(v.string()),
  bioEn: v.optional(v.string()),
  publishedAt: v.optional(v.number()),
  professions: v.array(publicProfessionValidator),
  customProfessions: v.array(v.string()),
  specialties: v.array(publicSpecialtyValidator),
  customSpecialties: v.array(v.string()),
  services: v.array(publicServiceValidator),
  customServices: v.array(v.string()),
  languages: v.array(publicLanguageValidator),
  customLanguages: v.array(v.string()),
  locations: v.array(publicLocationValidator),
  serviceAreas: v.array(publicServiceAreaValidator),
  contactMethods: v.array(publicContactValidator),
});

const managedProfessionalValidator = v.object({
  _id: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  firstName: v.optional(v.string()),
  lastName: v.optional(v.string()),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  bioFr: v.optional(v.string()),
  bioAr: v.optional(v.string()),
  bioEn: v.optional(v.string()),
  profileStatus: professionalProfileStatusValidator,
  verificationStatus: professionalVerificationStatusValidator,
  publishedAt: v.optional(v.number()),
  customProfessions: v.optional(v.array(v.string())),
  customSpecialties: v.optional(v.array(v.string())),
  customServices: v.optional(v.array(v.string())),
  customLanguages: v.optional(v.array(v.string())),
  updatedAt: v.number(),
});

const adminListItemValidator = v.object({
  _id: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: professionalProfileStatusValidator,
  verificationStatus: professionalVerificationStatusValidator,
  updatedAt: v.number(),
  publishedAt: v.optional(v.number()),
});

const publicationReviewLocationValidator = v.object({
  isPrimary: v.boolean(),
  city: catalogNameValidator,
  region: catalogNameValidator,
  provincePrefecture: catalogNameValidator,
});

const publicationReviewServiceAreaValidator = v.object({
  scopeLevel: serviceAreaScopeLevelValidator,
  region: catalogNameValidator,
  provincePrefecture: v.optional(catalogNameValidator),
  city: v.optional(catalogNameValidator),
});

const publicationReviewItemValidator = v.object({
  professionalId: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  headlineFr: v.optional(v.string()),
  headlineAr: v.optional(v.string()),
  headlineEn: v.optional(v.string()),
  profileStatus: professionalProfileStatusValidator,
  verified: v.boolean(),
  updatedAt: v.number(),
  /** Pass back to `publishProfessional` as `expectedRevision`. */
  revision: v.string(),
  professions: v.array(publicProfessionValidator),
  customProfessions: v.array(v.string()),
  specialties: v.array(publicSpecialtyValidator),
  customSpecialties: v.array(v.string()),
  services: v.array(publicServiceValidator),
  locations: v.array(publicationReviewLocationValidator),
  serviceAreas: v.array(publicationReviewServiceAreaValidator),
});

const membershipSummaryValidator = v.object({
  membershipId: v.id("professionalMembers"),
  professionalId: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: professionalProfileStatusValidator,
  role: professionalMemberRoleValidator,
  status: professionalMemberStatusValidator,
});

const languageDocumentValidator = v.object({
  _id: v.id("languages"),
  _creationTime: v.number(),
  key: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.string(),
  slug: v.string(),
  status: professionalRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

const managedContactValidator = publicContactValidator.extend({
  _id: v.id("professionalContactMethods"),
  isPublic: v.boolean(),
  status: professionalRelationshipStatusValidator,
});

export const PROFESSIONAL_BY_SLUG_INDEX = "by_slug" as const;

function normalizePublicSlug(value: string) {
  const slug = value.trim();
  return isValidSlug(slug) ? slug : null;
}

export const getPublishedProfessionalBySlug = query({
  args: { slug: v.string(), locale: appLocaleValidator },
  returns: v.union(publicProfessionalProfileValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;

    const professional = await ctx.db
      .query("professionals")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (professional === null || professional.profileStatus !== "published") {
      return null;
    }

    return await loadPublicProfessionalProfile(ctx, professional, args.locale);
  },
});

export const getPublishedProfessionalCardBySlug = query({
  args: { slug: v.string(), locale: appLocaleValidator },
  returns: v.union(publicProfessionalCardValidator, v.null()),
  handler: async (ctx, args) => {
    const slug = normalizePublicSlug(args.slug);
    if (slug === null) return null;

    const professional = await ctx.db
      .query("professionals")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (professional === null || professional.profileStatus !== "published") {
      return null;
    }

    return await loadPublicProfessionalCard(ctx, professional, args.locale);
  },
});

export const listProfessionals = query({
  args: {
    profileStatus: v.optional(professionalProfileStatusValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminListItemValidator),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "professionals.manage");
    const result = await (async () => {
      if (args.profileStatus === undefined) {
        return await ctx.db
          .query("professionals")
          .order("desc")
          .paginate(args.paginationOpts);
      }
      const profileStatus = args.profileStatus;
      return await ctx.db
        .query("professionals")
        .withIndex("by_profile_status", (index) =>
          index.eq("profileStatus", profileStatus),
        )
        .order("desc")
        .paginate(args.paginationOpts);
    })();

    return {
      ...result,
      page: result.page.map((professional) => ({
        _id: professional._id,
        slug: professional.slug,
        displayName: professional.displayName,
        profileStatus: professional.profileStatus,
        verificationStatus: professional.verificationStatus,
        updatedAt: professional.updatedAt,
        ...(professional.publishedAt === undefined
          ? {}
          : { publishedAt: professional.publishedAt }),
      })),
    };
  },
});

export const getProfessionalAdminDetail = query({
  args: { professionalId: v.id("professionals") },
  returns: v.union(
    publicProfessionalValidator.extend({
      managed: managedProfessionalValidator,
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "professionals.manage");
    const professional = await ctx.db.get("professionals", args.professionalId);
    if (professional === null) return null;
    const publicProfile = await loadPublicProfessional(ctx, professional);
    return {
      ...publicProfile,
      managed: presentManagedProfessional(professional),
    };
  },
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
  members: "professionals.members.manage",
  status: "professionals.manage",
  media: "professionals.manage",
} as const satisfies Record<HistoryKind, PermissionKey>;

const historyMetadata = v.object({
  updatedAt: v.number(),
  eventId: v.optional(v.union(
    v.id("professionalClaims"),
    v.id("professionalVerificationRequests"),
    v.id("professionalVerificationEvents"),
  )),
});
const historyItemValidator = v.union(
  historyMetadata.extend({ kind: v.literal("claims"), _id: v.id("professionalClaims"), status: claimStatusValidator }),
  historyMetadata.extend({
    kind: v.literal("verification"), _id: v.id("professionalVerificationRequests"),
    status: verificationRequestStatusValidator, level: professionalVerificationLevelValidator,
  }),
  historyMetadata.extend({
    kind: v.literal("revocations"), _id: v.id("professionalVerificationEvents"),
    status: v.literal("revoked"), previousStatus: professionalVerificationStatusValidator,
  }),
  historyMetadata.extend({
    kind: v.literal("affiliations"), _id: v.id("professionalCompanyAffiliations"),
    status: affiliationStatusValidator, name: v.union(v.string(), v.null()),
  }),
  historyMetadata.extend({
    kind: v.literal("members"), _id: v.id("professionalMembers"),
    status: professionalMemberStatusValidator, name: v.union(v.string(), v.null()), role: professionalMemberRoleValidator,
  }),
  historyMetadata.extend({
    kind: v.literal("status"), _id: v.id("professionalStatusEvents"),
    status: professionalProfileStatusValidator, previousStatus: professionalProfileStatusValidator,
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

export const getProfessionalOverviewAdmin = query({
  args: { slug: v.string(), locale: appLocaleValidator },
  returns: v.union(publicProfessionalProfileValidator.extend({
    professionalId: v.id("professionals"),
    profileStatus: professionalProfileStatusValidator,
    verificationStatus: professionalVerificationStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
    publishedAt: v.optional(v.number()),
    canBrowsePublished: v.boolean(),
    canManageMembers: v.boolean(),
    historyKinds: v.array(historyKindValidator),
    /** Pass back to `publishProfessional` as `expectedRevision`. */
    publicationRevision: v.string(),
  }), v.null()),
  handler: async (ctx, { slug, locale }) => {
    const { permissionKeys } = await requireAnyPermission(ctx, ["professionals.manage"]);
    if (!isValidSlug(slug)) return null;
    const professional = await ctx.db.query("professionals")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (!professional) return null;
    return {
      ...await loadPublicProfessionalProfile(ctx, professional, locale),
      professionalId: professional._id,
      profileStatus: professional.profileStatus,
      verificationStatus: professional.verificationStatus,
      createdAt: professional._creationTime,
      updatedAt: professional.updatedAt,
      ...(professional.publishedAt === undefined ? {} : { publishedAt: professional.publishedAt }),
      canBrowsePublished: permissionKeys.has("professionals.publish"),
      canManageMembers: permissionKeys.has("professionals.members.manage"),
      historyKinds: (Object.keys(historyPermissions) as HistoryKind[]).filter((kind) => permissionKeys.has(historyPermissions[kind])),
      publicationRevision: await loadProfessionalPublicationRevision(ctx, professional),
    };
  },
});

export const listProfessionalHistoryAdmin = query({
  args: {
    professionalId: v.id("professionals"),
    kind: historyKindValidator,
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(historyItemValidator),
  handler: async (ctx, { professionalId, kind, paginationOpts }) => {
    const { permissionKeys } = await requireAnyPermission(ctx, ["professionals.manage"]);
    if (!permissionKeys.has(historyPermissions[kind])) {
      throw new ConvexError({ code: "FORBIDDEN", message: "You do not have permission to view this listing history." });
    }
    await requireProfessional(ctx, professionalId);
    const options = { ...paginationOpts, numItems: Math.min(25, paginationOpts.numItems) };

    switch (kind) {
      case "claims": {
        const result = await ctx.db.query("professionalClaims")
          .withIndex("by_professional", (index) => index.eq("professionalId", professionalId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, ({ _id, status, updatedAt }) => ({
          _id, kind, status, updatedAt,
          ...(status === "approved" || status === "rejected" ? { eventId: _id } : {}),
        }));
      }
      case "verification": {
        const result = await ctx.db.query("professionalVerificationRequests")
          .withIndex("by_professional_and_submitted", (index) =>
            index.eq("professionalId", professionalId).gt("submittedAt", undefined),
          ).order("desc").paginate(options);
        return await mapHistoryPage(result, ({ _id, status, requestedLevel, updatedAt }) => ({
          _id, kind, status, level: requestedLevel, updatedAt,
          ...(status === "approved" || status === "rejected" ? { eventId: _id } : {}),
        }));
      }
      case "revocations": {
        const result = await ctx.db.query("professionalVerificationEvents")
          .withIndex("by_professional", (index) => index.eq("professionalId", professionalId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, ({ _id, previousStatus, createdAt }) => ({
          _id, kind, status: "revoked", previousStatus, updatedAt: createdAt, eventId: _id,
        }));
      }
      case "affiliations": {
        const result = await ctx.db.query("professionalCompanyAffiliations")
          .withIndex("by_professional", (index) => index.eq("professionalId", professionalId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async ({ _id, companyId, status, updatedAt }) => ({
          _id, kind, status, updatedAt, name: (await ctx.db.get("companies", companyId))?.displayName ?? null,
        }));
      }
      case "members": {
        const result = await ctx.db.query("professionalMembers")
          .withIndex("by_professional", (index) => index.eq("professionalId", professionalId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async ({ _id, countryUserId, role, status, updatedAt }) => ({
          _id, kind, status, role, updatedAt, name: (await ctx.db.get("countryUsers", countryUserId))?.displayName ?? null,
        }));
      }
      case "status": {
        const result = await ctx.db.query("professionalStatusEvents")
          .withIndex("by_professional", (index) => index.eq("professionalId", professionalId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async ({ _id, action, previousStatus, newStatus, reason, actorCountryUserId, createdAt }) => ({
          _id, kind, action, previousStatus, status: newStatus, updatedAt: createdAt,
          ...(reason === undefined ? {} : { reason }),
          name: (await ctx.db.get("countryUsers", actorCountryUserId))?.displayName ?? null,
        }));
      }
      case "media": {
        const result = await ctx.db.query("listingMediaEvents")
          .withIndex("by_professional_and_created", (index) => index.eq("professionalId", professionalId))
          .order("desc").paginate(options);
        return await mapHistoryPage(result, async ({ _id, action, actorKind, actorCountryUserId, createdAt }) => ({
          _id, kind, action, actorKind, updatedAt: createdAt,
          name: (await ctx.db.get("countryUsers", actorCountryUserId))?.displayName ?? null,
        }));
      }
    }
  },
});

export const getManagedProfessional = query({
  args: { professionalId: v.id("professionals") },
  returns: v.object({
    managed: managedProfessionalValidator,
    publicProfile: publicProfessionalValidator,
    contactMethods: v.array(managedContactValidator),
  }),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    const [publicProfile, contactRows] = await Promise.all([
      loadPublicProfessional(ctx, professional),
      ctx.db
        .query("professionalContactMethods")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professional._id),
        )
        .take(MAXIMUM_PROFESSIONAL_CONTACTS),
    ]);

    return {
      managed: presentManagedProfessional(professional),
      publicProfile,
      contactMethods: contactRows.map((row) => ({
        _id: row._id,
        type: row.type,
        value: row.value,
        isPrimary: row.isPrimary,
        isPublic: row.isPublic,
        status: row.status,
        ...(row.sortOrder === undefined ? {} : { sortOrder: row.sortOrder }),
      })),
    };
  },
});

export const getMyProfessionalMemberships = query({
  args: {},
  returns: v.array(membershipSummaryValidator),
  handler: async (ctx) => {
    const countryUser = await requireActiveCountryUser(ctx);
    // Administrative accounts never act through a membership.
    if (await hasAdministrativeAccess(ctx, countryUser._id)) return [];
    const memberships = await ctx.db
      .query("professionalMembers")
      .withIndex("by_user_and_status", (index) =>
        index.eq("countryUserId", countryUser._id).eq("status", "active"),
      )
      .take(MAXIMUM_PROFESSIONAL_MEMBERS);

    const summaries = await Promise.all(
      memberships.map(async (membership) => {
        const professional = await ctx.db.get(
          "professionals",
          membership.professionalId,
        );
        if (professional === null) return null;
        return {
          membershipId: membership._id,
          professionalId: professional._id,
          slug: professional.slug,
          displayName: professional.displayName,
          profileStatus: professional.profileStatus,
          role: membership.role,
          status: membership.status,
        };
      }),
    );

    return summaries.filter((row) => row !== null);
  },
});

export const listProfessionalMembers = query({
  args: { professionalId: v.id("professionals") },
  returns: v.array(
    v.object({
      membershipId: v.id("professionalMembers"),
      countryUserId: v.id("countryUsers"),
      displayName: v.union(v.string(), v.null()),
      accountStatus: v.union(countryUserStatusValidator, v.null()),
      role: professionalMemberRoleValidator,
      status: professionalMemberStatusValidator,
    }),
  ),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "professionals.members.manage");
    await requireProfessional(ctx, args.professionalId);
    const memberships = await ctx.db
      .query("professionalMembers")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_MEMBERS);
    return await Promise.all(memberships.map(async (membership) => {
      const account = await ctx.db.get("countryUsers", membership.countryUserId);
      return {
        membershipId: membership._id,
        countryUserId: membership.countryUserId,
        displayName: account?.displayName ?? null,
        accountStatus: account?.status ?? null,
        role: membership.role,
        status: membership.status,
      };
    }));
  },
});

export const listSpokenLanguages = query({
  args: {},
  returns: v.array(languageDocumentValidator),
  handler: async (ctx) => await listActiveLanguages(ctx),
});

export const getMyProfessionalPublishAdminAccess = query({
  args: {},
  returns: v.object({ displayName: v.string(), canBrowsePublished: v.boolean() }),
  handler: async (ctx) => {
    const user = await requireProfessionalPublisher(ctx);
    return {
      displayName: user.displayName,
      canBrowsePublished: await hasPermission(ctx, user._id, "professionals.manage"),
    };
  },
});

export const listProfessionalsPendingReviewAdmin = query({
  args: {
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(publicationReviewItemValidator),
  handler: async (ctx, args) => {
    await requireProfessionalPublisher(ctx);
    const result = await ctx.db
      .query("professionals")
      .withIndex("by_profile_status_and_updated", (index) =>
        index.eq("profileStatus", "pending_review"),
      )
      .order("desc")
      .paginate(args.paginationOpts);

    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (professional) => ({
          ...await loadProfessionalPublicationReview(ctx, professional),
          revision: await loadProfessionalPublicationRevision(ctx, professional),
        })),
      ),
    };
  },
});
