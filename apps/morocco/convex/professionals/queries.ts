import { isValidSlug } from "@annuaire-sante/seo/slug";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import { query } from "../_generated/server";
import { hasPermission, requirePermission } from "../authorization/helpers";
import { appLocaleValidator } from "../localization";
import {
  loadPublicProfessionalCard,
  loadPublicProfessionalProfile,
} from "../publicDirectory/present";
import {
  publicProfessionalCardValidator,
  publicProfessionalProfileValidator,
} from "../publicDirectory/validators";
import { requireActiveCountryUser } from "../users/helpers";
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
  loadPublicProfessional,
  presentManagedProfessional,
} from "./present";
import {
  professionalContactTypeValidator,
  professionalMemberRoleValidator,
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
  specialties: v.array(publicSpecialtyValidator),
  services: v.array(publicServiceValidator),
  languages: v.array(publicLanguageValidator),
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
  updatedAt: v.number(),
});

const adminListItemValidator = v.object({
  _id: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: professionalProfileStatusValidator,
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
  professions: v.array(publicProfessionValidator),
  specialties: v.array(publicSpecialtyValidator),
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
  status: professionalRelationshipStatusValidator,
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
      role: professionalMemberRoleValidator,
      status: professionalRelationshipStatusValidator,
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
    return memberships.map((membership) => ({
      membershipId: membership._id,
      countryUserId: membership.countryUserId,
      role: membership.role,
      status: membership.status,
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
        result.page.map((professional) =>
          loadProfessionalPublicationReview(ctx, professional),
        ),
      ),
    };
  },
});
