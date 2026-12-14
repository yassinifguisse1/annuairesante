import { v } from "convex/values";

import { query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { mutation } from "../listingQuality/trackedMutation";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { insertPhysicalLocation, updateLinkedPhysicalLocation } from "../geography/helpers";
import {
  duplicateSlugError,
  findAvailableSlugVariant,
  requireRequestedSlug,
  suggestSlugFromDisplayName,
} from "../providers/slug";
import { requireActiveCountryUser } from "../users/helpers";
import {
  DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS,
  professionalMemberPermissionValidator,
  resolveProfessionalPermissions,
  type ProfessionalMemberPermission,
  type ProfessionalMemberRole,
} from "../providers/permissions";
import {
  MAXIMUM_PROFESSIONAL_CONTACTS,
  MAXIMUM_PROFESSIONAL_LANGUAGES,
  MAXIMUM_PROFESSIONAL_LOCATIONS,
  MAXIMUM_PROFESSIONAL_PROFESSIONS,
  MAXIMUM_PROFESSIONAL_SERVICE_AREAS,
  MAXIMUM_PROFESSIONAL_SERVICES,
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
  assertProfessionalMutable,
  clearOtherPrimaryLocations,
  professionalError,
  requireProfessionalManageAccess,
  requireProfessionalSubmitAccess,
  requireProfessionalWorkspaceAccess,
  sanitizeDisplayName,
} from "./helpers";
import { presentManagedProfessional } from "./present";
import {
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

const workspaceIdentityValidator = v.object({
  professionalId: v.id("professionals"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: professionalProfileStatusValidator,
  membershipRole: professionalMemberRoleValidator,
});

async function isProfessionalSlugTaken(
  ctx: QueryCtx | MutationCtx,
  slug: string,
) {
  const existing = await ctx.db
    .query("professionals")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  return existing !== null;
}

export const suggestMyProfessionalSlug = query({
  args: {
    displayName: v.string(),
    slug: v.optional(v.string()),
  },
  returns: v.object({
    slug: v.string(),
    available: v.boolean(),
    suggestion: v.string(),
  }),
  handler: async (ctx, args) => {
    await requireActiveCountryUser(ctx);
    const requested =
      args.slug === undefined || args.slug.trim().length === 0
        ? suggestSlugFromDisplayName(args.displayName)
        : requireRequestedSlug(args.slug);
    if (requested.length === 0) {
      professionalError(
        "INVALID_PROVIDER_SLUG",
        "Enter a Latin public URL before creating this profile.",
      );
    }
    const taken = await isProfessionalSlugTaken(ctx, requested);
    const suggestion = taken
      ? await findAvailableSlugVariant(
          (candidate) => isProfessionalSlugTaken(ctx, candidate),
          requested,
        )
      : requested;
    return {
      slug: requested,
      available: !taken,
      suggestion,
    };
  },
});

export const createMyProfessionalProfile = mutation({
  args: {
    displayName: v.string(),
    slug: v.string(),
  },
  returns: workspaceIdentityValidator,
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    await assertCanHoldProviderMembership(ctx, countryUser._id);
    const displayName = sanitizeDisplayName(args.displayName);
    const slug = requireRequestedSlug(args.slug);
    if (await isProfessionalSlugTaken(ctx, slug)) {
      const suggestion = await findAvailableSlugVariant(
        (candidate) => isProfessionalSlugTaken(ctx, candidate),
        slug,
      );
      duplicateSlugError("DUPLICATE_PROFESSIONAL_SLUG", suggestion);
    }

    const now = Date.now();
    const professionalId = await ctx.db.insert("professionals", {
      slug,
      displayName,
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: now,
    });
    await ctx.db.insert("professionalMembers", {
      professionalId,
      countryUserId: countryUser._id,
      role: "owner",
      status: "active",
      updatedAt: now,
    });

    return {
      professionalId,
      slug,
      displayName,
      profileStatus: "draft" as const,
      membershipRole: "owner" as const,
    };
  },
});

export const submitMyProfessionalForReview = mutation({
  args: { professionalId: v.id("professionals") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalSubmitAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    if (professional.profileStatus !== "draft") {
      professionalError(
        "INVALID_PROFESSIONAL_STATUS_TRANSITION",
        "Only a draft Professional can be submitted for review.",
      );
    }
    await ctx.db.patch("professionals", professional._id, {
      profileStatus: "pending_review",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const withdrawMyProfessionalFromReview = mutation({
  args: { professionalId: v.id("professionals") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalSubmitAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    if (professional.profileStatus !== "pending_review") {
      professionalError(
        "INVALID_PROFESSIONAL_STATUS_TRANSITION",
        "Only a Professional under review can be withdrawn to draft.",
      );
    }
    await ctx.db.patch("professionals", professional._id, {
      profileStatus: "draft",
      updatedAt: Date.now(),
    });
    return null;
  },
});

const addressArgs = {
  regionId: v.id("regions"),
  provincePrefectureId: v.id("provincesPrefectures"),
  cityId: v.id("cities"),
  neighborhoodId: v.optional(v.id("neighborhoods")),
  addressLine1: v.string(),
  addressLine2: v.optional(v.string()),
  postalCode: v.optional(v.string()),
};

export const createMyProfessionalLocation = mutation({
  args: {
    professionalId: v.id("professionals"),
    ...addressArgs,
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
    isPrimary: v.optional(v.boolean()),
  },
  returns: v.id("professionalLocations"),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const current = await ctx.db
      .query("professionalLocations")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_LOCATIONS + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_LOCATIONS) {
      professionalError(
        "PROFESSIONAL_LOCATION_LIMIT",
        "This Professional has too many physical locations.",
      );
    }

    const locationId = await insertPhysicalLocation(ctx, args);

    const assignmentId = await ctx.db.insert("professionalLocations", {
      professionalId: args.professionalId,
      locationId,
      isPrimary: args.isPrimary ?? false,
      status: "active",
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryLocations(ctx, args.professionalId, assignmentId);
    }
    return assignmentId;
  },
});

export const updateMyProfessionalLocation = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionalLocationId: v.id("professionalLocations"),
    expectedLocationId: v.id("locations"),
    expectedUpdatedAt: v.number(),
    ...addressArgs,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);

    const assignment = await ctx.db.get(
      "professionalLocations",
      args.professionalLocationId,
    );
    if (
      assignment?.professionalId !== args.professionalId ||
      assignment.status !== "active"
    ) {
      professionalError(
        "PROFESSIONAL_LOCATION_NOT_FOUND",
        "This Professional location is no longer available.",
      );
    }
    const location = await ctx.db.get("locations", assignment.locationId);
    if (location?.status !== "active") {
      professionalError(
        "PROFESSIONAL_LOCATION_NOT_FOUND",
        "This Professional location is no longer available.",
      );
    }
    if (
      location._id !== args.expectedLocationId ||
      location.updatedAt !== args.expectedUpdatedAt
    ) {
      professionalError(
        "PROFESSIONAL_LOCATION_CHANGED",
        "The Physical Location changed after the editor was opened.",
      );
    }

    const updated = await updateLinkedPhysicalLocation(ctx, location, assignment._id, args);
    if (updated) {
      await ctx.db.patch("professionalLocations", assignment._id, updated);
    }
    return null;
  },
});

export const archiveMyProfessionalLocation = mutation({
  args: {
    professionalId: v.id("professionals"),
    locationId: v.id("locations"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const existing = await ctx.db
      .query("professionalLocations")
      .withIndex("by_professional_and_location", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("locationId", args.locationId),
      )
      .unique();
    if (existing === null) {
      professionalError(
        "PROFESSIONAL_LOCATION_NOT_FOUND",
        "This physical location is not linked to the Professional.",
      );
    }
    if (existing.status === "archived") return null;
    await ctx.db.patch("professionalLocations", existing._id, {
      status: "archived",
      isPrimary: false,
      updatedAt: Date.now(),
    });
    return null;
  },
});

const managedContactValidator = v.object({
  _id: v.id("professionalContactMethods"),
  type: v.union(
    v.literal("phone"),
    v.literal("whatsapp"),
    v.literal("email"),
    v.literal("website"),
  ),
  value: v.string(),
  isPrimary: v.boolean(),
  isPublic: v.boolean(),
  status: professionalRelationshipStatusValidator,
  sortOrder: v.optional(v.number()),
});

export const getProfessionalWorkspaceBySlug = query({
  args: { slug: v.string() },
  returns: v.union(
    v.object({
      membershipRole: v.union(professionalMemberRoleValidator, v.null()),
      membershipPermissions: v.array(professionalMemberPermissionValidator),
      managed: v.object({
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
      }),
      professions: v.array(
        catalogNameValidator.extend({
          assignmentId: v.id("professionalProfessions"),
          professionId: v.id("professions"),
          updatedAt: v.number(),
          key: v.string(),
          isPrimary: v.boolean(),
        }),
      ),
      specialties: v.array(
        catalogNameValidator.extend({
          assignmentId: v.id("professionalSpecialties"),
          specialtyId: v.id("specialties"),
          professionId: v.id("professions"),
          updatedAt: v.number(),
          key: v.string(),
          isPrimary: v.boolean(),
        }),
      ),
      services: v.array(
        catalogNameValidator.extend({
          assignmentId: v.id("professionalServices"),
          serviceId: v.id("services"),
          serviceCategoryId: v.id("serviceCategories"),
          key: v.string(),
        }),
      ),
      languages: v.array(
        catalogNameValidator.extend({
          assignmentId: v.id("professionalLanguages"),
          languageId: v.id("languages"),
          key: v.string(),
        }),
      ),
      locations: v.array(
        v.object({
          professionalLocationId: v.id("professionalLocations"),
          locationId: v.id("locations"),
          addressUpdatedAt: v.number(),
          regionId: v.id("regions"),
          provincePrefectureId: v.id("provincesPrefectures"),
          cityId: v.id("cities"),
          neighborhoodId: v.optional(v.id("neighborhoods")),
          isPrimary: v.boolean(),
          addressLine1: v.string(),
          addressLine2: v.optional(v.string()),
          postalCode: v.optional(v.string()),
          region: catalogNameValidator,
          provincePrefecture: catalogNameValidator,
          city: catalogNameValidator,
          neighborhood: v.optional(catalogNameValidator),
        }),
      ),
      serviceAreas: v.array(
        v.object({
          serviceAreaId: v.id("professionalServiceAreas"),
          updatedAt: v.number(),
          scopeLevel: serviceAreaScopeLevelValidator,
          regionId: v.id("regions"),
          provincePrefectureId: v.optional(v.id("provincesPrefectures")),
          cityId: v.optional(v.id("cities")),
          neighborhoodId: v.optional(v.id("neighborhoods")),
          region: catalogNameValidator,
          provincePrefecture: v.optional(catalogNameValidator),
          city: v.optional(catalogNameValidator),
          neighborhood: v.optional(catalogNameValidator),
        }),
      ),
      contactMethods: v.array(managedContactValidator),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    await requireActiveCountryUser(ctx);
    const slug = args.slug.trim();
    const professional = await ctx.db
      .query("professionals")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique();
    if (professional === null) return null;

    let membershipRole: ProfessionalMemberRole | null = null;
    let membershipPermissions: ProfessionalMemberPermission[] = [];
    try {
      const access = await requireProfessionalWorkspaceAccess(
        ctx,
        professional._id,
      );
      membershipRole = access.membership?.role ?? null;
      membershipPermissions = access.membership
        ? resolveProfessionalPermissions(
            access.membership.role,
            access.membership.permissions,
          )
        : [...DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS.owner];
    } catch {
      return null;
    }

    const [
      professionRows,
      specialtyRows,
      serviceRows,
      languageRows,
      locationRows,
      serviceAreaRows,
      contactRows,
    ] = await Promise.all([
      ctx.db
        .query("professionalProfessions")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_PROFESSIONS),
      ctx.db
        .query("professionalSpecialties")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_SPECIALTIES),
      ctx.db
        .query("professionalServices")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_SERVICES),
      ctx.db
        .query("professionalLanguages")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_LANGUAGES),
      ctx.db
        .query("professionalLocations")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_LOCATIONS),
      ctx.db
        .query("professionalServiceAreas")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professional._id).eq("status", "active"),
        )
        .take(MAXIMUM_PROFESSIONAL_SERVICE_AREAS),
      ctx.db
        .query("professionalContactMethods")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professional._id),
        )
        .take(MAXIMUM_PROFESSIONAL_CONTACTS),
    ]);

    const professions = (
      await Promise.all(
        professionRows.map(async (row) => {
          const profession = await ctx.db.get("professions", row.professionId);
          if (profession === null || profession.status !== "active") return null;
          return {
            assignmentId: row._id,
            professionId: profession._id,
            updatedAt: row.updatedAt,
            key: profession.key,
            slug: profession.slug,
            nameFr: profession.nameFr,
            nameAr: profession.nameAr,
            ...(profession.nameEn === undefined ? {} : { nameEn: profession.nameEn }),
            isPrimary: row.isPrimary,
          };
        }),
      )
    ).filter((row) => row !== null);

    const specialties = (
      await Promise.all(
        specialtyRows.map(async (row) => {
          const specialty = await ctx.db.get("specialties", row.specialtyId);
          if (specialty === null || specialty.status !== "active") return null;
          return {
            assignmentId: row._id,
            specialtyId: specialty._id,
            professionId: row.professionId,
            updatedAt: row.updatedAt,
            key: specialty.key,
            slug: specialty.slug,
            nameFr: specialty.nameFr,
            nameAr: specialty.nameAr,
            ...(specialty.nameEn === undefined ? {} : { nameEn: specialty.nameEn }),
            isPrimary: row.isPrimary ?? false,
          };
        }),
      )
    ).filter((row) => row !== null);

    const services = (
      await Promise.all(
        serviceRows.map(async (row) => {
          const service = await ctx.db.get("services", row.serviceId);
          if (service === null || service.status !== "active") return null;
          return {
            assignmentId: row._id,
            serviceId: service._id,
            serviceCategoryId: service.serviceCategoryId,
            key: service.key,
            slug: service.slug,
            nameFr: service.nameFr,
            nameAr: service.nameAr,
            ...(service.nameEn === undefined ? {} : { nameEn: service.nameEn }),
          };
        }),
      )
    ).filter((row) => row !== null);

    const languages = (
      await Promise.all(
        languageRows.map(async (row) => {
          const language = await ctx.db.get("languages", row.languageId);
          if (language === null || language.status !== "active") return null;
          return {
            assignmentId: row._id,
            languageId: language._id,
            key: language.key,
            slug: language.slug,
            nameFr: language.nameFr,
            nameAr: language.nameAr,
            ...(language.nameEn === undefined ? {} : { nameEn: language.nameEn }),
          };
        }),
      )
    ).filter((row) => row !== null);

    const locations = (
      await Promise.all(
        locationRows.map(async (row) => {
          const location = await ctx.db.get("locations", row.locationId);
          if (location === null || location.status !== "active") return null;
          const [region, provincePrefecture, city, neighborhood] =
            await Promise.all([
              ctx.db.get("regions", location.regionId),
              ctx.db.get("provincesPrefectures", location.provincePrefectureId),
              ctx.db.get("cities", location.cityId),
              location.neighborhoodId === undefined
                ? Promise.resolve(null)
                : ctx.db.get("neighborhoods", location.neighborhoodId),
            ]);
          if (
            region === null ||
            provincePrefecture === null ||
            city === null
          ) {
            return null;
          }
          return {
            professionalLocationId: row._id,
            locationId: location._id,
            addressUpdatedAt: location.updatedAt,
            regionId: region._id,
            provincePrefectureId: provincePrefecture._id,
            cityId: city._id,
            ...(neighborhood ? { neighborhoodId: neighborhood._id } : {}),
            isPrimary: row.isPrimary,
            addressLine1: location.addressLine1,
            ...(location.addressLine2 === undefined
              ? {}
              : { addressLine2: location.addressLine2 }),
            ...(location.postalCode === undefined
              ? {}
              : { postalCode: location.postalCode }),
            region: {
              slug: region.slug,
              nameFr: region.nameFr,
              nameAr: region.nameAr,
              ...(region.nameEn === undefined ? {} : { nameEn: region.nameEn }),
            },
            provincePrefecture: {
              slug: provincePrefecture.slug,
              nameFr: provincePrefecture.nameFr,
              nameAr: provincePrefecture.nameAr,
              ...(provincePrefecture.nameEn === undefined
                ? {}
                : { nameEn: provincePrefecture.nameEn }),
            },
            city: {
              slug: city.slug,
              nameFr: city.nameFr,
              nameAr: city.nameAr,
              ...(city.nameEn === undefined ? {} : { nameEn: city.nameEn }),
            },
            ...(neighborhood === null
              ? {}
              : {
                  neighborhood: {
                    slug: neighborhood.slug,
                    nameFr: neighborhood.nameFr,
                    nameAr: neighborhood.nameAr,
                    ...(neighborhood.nameEn === undefined
                      ? {}
                      : { nameEn: neighborhood.nameEn }),
                  },
                }),
          };
        }),
      )
    ).filter((row) => row !== null);

    const serviceAreas = (
      await Promise.all(
        serviceAreaRows.map(async (row) => {
          const region = await ctx.db.get("regions", row.regionId);
          if (region === null) return null;
          const provincePrefecture =
            row.provincePrefectureId === undefined
              ? null
              : await ctx.db.get("provincesPrefectures", row.provincePrefectureId);
          const city =
            row.cityId === undefined
              ? null
              : await ctx.db.get("cities", row.cityId);
          const neighborhood =
            row.neighborhoodId === undefined
              ? null
              : await ctx.db.get("neighborhoods", row.neighborhoodId);
          return {
            serviceAreaId: row._id,
            updatedAt: row.updatedAt,
            scopeLevel: row.scopeLevel,
            regionId: row.regionId,
            ...(row.provincePrefectureId === undefined
              ? {}
              : { provincePrefectureId: row.provincePrefectureId }),
            ...(row.cityId === undefined ? {} : { cityId: row.cityId }),
            ...(row.neighborhoodId === undefined
              ? {}
              : { neighborhoodId: row.neighborhoodId }),
            region: {
              slug: region.slug,
              nameFr: region.nameFr,
              nameAr: region.nameAr,
              ...(region.nameEn === undefined ? {} : { nameEn: region.nameEn }),
            },
            ...(provincePrefecture === null
              ? {}
              : {
                  provincePrefecture: {
                    slug: provincePrefecture.slug,
                    nameFr: provincePrefecture.nameFr,
                    nameAr: provincePrefecture.nameAr,
                    ...(provincePrefecture.nameEn === undefined
                      ? {}
                      : { nameEn: provincePrefecture.nameEn }),
                  },
                }),
            ...(city === null
              ? {}
              : {
                  city: {
                    slug: city.slug,
                    nameFr: city.nameFr,
                    nameAr: city.nameAr,
                    ...(city.nameEn === undefined ? {} : { nameEn: city.nameEn }),
                  },
                }),
            ...(neighborhood === null
              ? {}
              : {
                  neighborhood: {
                    slug: neighborhood.slug,
                    nameFr: neighborhood.nameFr,
                    nameAr: neighborhood.nameAr,
                    ...(neighborhood.nameEn === undefined
                      ? {}
                      : { nameEn: neighborhood.nameEn }),
                  },
                }),
          };
        }),
      )
    ).filter((row) => row !== null);

    return {
      membershipRole,
      membershipPermissions,
      managed: presentManagedProfessional(professional),
      professions,
      specialties,
      services,
      languages,
      locations,
      serviceAreas,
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
