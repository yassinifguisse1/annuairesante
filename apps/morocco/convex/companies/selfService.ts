import { v } from "convex/values";

import { query } from "../_generated/server";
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
  DEFAULT_COMPANY_ROLE_PERMISSIONS,
  companyMemberPermissionValidator,
  resolveCompanyPermissions,
  type CompanyMemberPermission,
  type CompanyMemberRole,
} from "../providers/permissions";
import { publicProfileImageValidator } from "../listingMedia/validators";
import {
  customEquipmentLabel,
  equipmentSlug,
  loadItemEquipmentType,
  pickEquipmentDetails,
  presentEquipmentCover,
} from "./equipmentHelpers";
import { equipmentDetailsValidator } from "./equipmentValidators";
import {
  MAXIMUM_BRANCH_CONTACTS,
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CATEGORIES,
  MAXIMUM_COMPANY_CONTACTS,
  MAXIMUM_COMPANY_EQUIPMENT,
  MAXIMUM_COMPANY_SERVICE_AREAS,
  MAXIMUM_COMPANY_SERVICES,
  assertCompanyMutable,
  clearOtherPrimaryCompanyBranches,
  companyError,
  presentCustomRoleName,
  requireCompanyBranchForCompany,
  requireCompanyManageAccess,
  requireCompanySubmitAccess,
  requireCompanyWorkspaceAccess,
  sanitizeBranchLabel,
  sanitizeCompanyDisplayName,
} from "./helpers";
import { presentManagedCompany } from "./present";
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

const workspaceIdentityValidator = v.object({
  companyId: v.id("companies"),
  slug: v.string(),
  displayName: v.string(),
  profileStatus: companyProfileStatusValidator,
  membershipRole: companyMemberRoleValidator,
});

async function isCompanySlugTaken(
  ctx: Parameters<typeof requireActiveCountryUser>[0],
  slug: string,
) {
  const existing = await ctx.db
    .query("companies")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  return existing !== null;
}

export const suggestMyCompanySlug = query({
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
      companyError(
        "INVALID_PROVIDER_SLUG",
        "Enter a Latin public URL before creating this Company.",
      );
    }
    const taken = await isCompanySlugTaken(ctx, requested);
    const suggestion = taken
      ? await findAvailableSlugVariant(
          (candidate) => isCompanySlugTaken(ctx, candidate),
          requested,
        )
      : requested;
    return { slug: requested, available: !taken, suggestion };
  },
});

export const createMyCompanyProfile = mutation({
  args: {
    displayName: v.string(),
    slug: v.string(),
  },
  returns: workspaceIdentityValidator,
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    await assertCanHoldProviderMembership(ctx, countryUser._id);
    const displayName = sanitizeCompanyDisplayName(args.displayName);
    const slug = requireRequestedSlug(args.slug);
    if (await isCompanySlugTaken(ctx, slug)) {
      const suggestion = await findAvailableSlugVariant(
        (candidate) => isCompanySlugTaken(ctx, candidate),
        slug,
      );
      duplicateSlugError("DUPLICATE_COMPANY_SLUG", suggestion);
    }

    const now = Date.now();
    const companyId = await ctx.db.insert("companies", {
      slug,
      displayName,
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: now,
    });
    await ctx.db.insert("companyMembers", {
      companyId,
      countryUserId: countryUser._id,
      role: "owner",
      status: "active",
      updatedAt: now,
    });

    return {
      companyId,
      slug,
      displayName,
      profileStatus: "draft" as const,
      membershipRole: "owner" as const,
    };
  },
});

export const submitMyCompanyForReview = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanySubmitAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    if (company.profileStatus !== "draft") {
      companyError(
        "INVALID_COMPANY_STATUS_TRANSITION",
        "Only a draft Company can be submitted for review.",
      );
    }
    await ctx.db.patch("companies", company._id, {
      profileStatus: "pending_review",
      updatedAt: Math.max(Date.now(), company.updatedAt + 1),
    });
    return null;
  },
});

export const withdrawMyCompanyFromReview = mutation({
  args: { companyId: v.id("companies") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanySubmitAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    if (company.profileStatus !== "pending_review") {
      companyError(
        "INVALID_COMPANY_STATUS_TRANSITION",
        "Only a Company under review can be withdrawn to draft.",
      );
    }
    await ctx.db.patch("companies", company._id, {
      profileStatus: "draft",
      updatedAt: Math.max(Date.now(), company.updatedAt + 1),
    });
    return null;
  },
});

const branchAddressArgs = {
  regionId: v.id("regions"),
  provincePrefectureId: v.id("provincesPrefectures"),
  cityId: v.id("cities"),
  neighborhoodId: v.optional(v.id("neighborhoods")),
  addressLine1: v.string(),
  addressLine2: v.optional(v.string()),
  postalCode: v.optional(v.string()),
};

export const createMyCompanyBranch = mutation({
  args: {
    companyId: v.id("companies"),
    ...branchAddressArgs,
    latitude: v.optional(v.number()),
    longitude: v.optional(v.number()),
    branchLabel: v.optional(v.string()),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.boolean(),
  },
  returns: v.id("companyBranches"),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const branches = await ctx.db
      .query("companyBranches")
      .withIndex("by_company", (index) => index.eq("companyId", args.companyId))
      .take(MAXIMUM_COMPANY_BRANCHES + 1);
    if (branches.length >= MAXIMUM_COMPANY_BRANCHES) {
      companyError(
        "COMPANY_BRANCH_LIMIT",
        "This Company has too many Branches.",
      );
    }

    const locationId = await insertPhysicalLocation(ctx, args);

    const branchLabel = sanitizeBranchLabel(args.branchLabel);
    const branchId = await ctx.db.insert("companyBranches", {
      companyId: args.companyId,
      locationId,
      ...(branchLabel === undefined ? {} : { branchLabel }),
      isPrimary: args.isPrimary ?? false,
      isPublic: args.isPublic,
      status: "active",
      updatedAt: Date.now(),
    });
    if (args.isPrimary) {
      await clearOtherPrimaryCompanyBranches(ctx, args.companyId, branchId);
    }
    return branchId;
  },
});

const editableBranchStatusValidator = v.union(
  v.literal("active"),
  v.literal("inactive"),
);

export const updateMyCompanyBranch = mutation({
  args: {
    companyId: v.id("companies"),
    branchId: v.id("companyBranches"),
    expectedUpdatedAt: v.optional(v.number()),
    address: v.optional(
      v.object({
        expectedLocationId: v.id("locations"),
        expectedUpdatedAt: v.number(),
        ...branchAddressArgs,
      }),
    ),
    branchLabel: v.optional(v.union(v.string(), v.null())),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.optional(v.boolean()),
    status: v.optional(editableBranchStatusValidator),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const branch = await requireCompanyBranchForCompany(
      ctx,
      args.companyId,
      args.branchId,
    );
    if (branch.status === "archived") {
      companyError(
        "ARCHIVED_COMPANY_BRANCH_IMMUTABLE",
        "Archived Company Branches cannot be updated.",
      );
    }
    if (
      args.expectedUpdatedAt !== undefined &&
      branch.updatedAt !== args.expectedUpdatedAt
    ) {
      companyError(
        "SETTINGS_ENTRY_CHANGED",
        "This Company Branch has changed.",
      );
    }
    const branchLabel = sanitizeBranchLabel(args.branchLabel ?? undefined);
    const nextStatus = args.status ?? branch.status;
    const nextIsPrimary =
      nextStatus === "active" ? (args.isPrimary ?? branch.isPrimary) : false;
    let locationId = branch.locationId;
    if (args.address) {
      const location = await ctx.db.get("locations", branch.locationId);
      if (location?.status !== "active") {
        companyError(
          "COMPANY_BRANCH_LOCATION_UNAVAILABLE",
          "The Branch address is no longer available.",
        );
      }
      if (
        location._id !== args.address.expectedLocationId ||
        location.updatedAt !== args.address.expectedUpdatedAt
      ) {
        companyError(
          "SETTINGS_ENTRY_CHANGED",
          "This Branch address has changed.",
        );
      }
      const updated = await updateLinkedPhysicalLocation(
        ctx,
        location,
        branch._id,
        args.address,
      );
      locationId = updated?.locationId ?? locationId;
    }
    await ctx.db.patch("companyBranches", branch._id, {
      ...(args.branchLabel === null || branchLabel !== undefined
        ? { branchLabel }
        : {}),
      isPrimary: nextIsPrimary,
      locationId,
      ...(args.isPublic === undefined ? {} : { isPublic: args.isPublic }),
      ...(args.status === undefined ? {} : { status: args.status }),
      updatedAt: Math.max(Date.now(), branch.updatedAt + 1),
    });
    if (nextIsPrimary) {
      await clearOtherPrimaryCompanyBranches(ctx, args.companyId, branch._id);
    }
    return null;
  },
});

export const archiveMyCompanyBranch = mutation({
  args: {
    companyId: v.id("companies"),
    branchId: v.id("companyBranches"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { company } = await requireCompanyManageAccess(ctx, args.companyId);
    assertCompanyMutable(company);
    const branch = await requireCompanyBranchForCompany(
      ctx,
      args.companyId,
      args.branchId,
    );
    if (branch.status === "archived") return null;
    await ctx.db.patch("companyBranches", branch._id, {
      status: "archived",
      isPrimary: false,
      isPublic: false,
      updatedAt: Date.now(),
    });
    return null;
  },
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

export const getCompanyWorkspaceBySlug = query({
  args: { slug: v.string() },
  returns: v.union(
    v.object({
      membershipRole: v.union(companyMemberRoleValidator, v.null()),
      membershipCustomRoleName: v.optional(v.string()),
      membershipPermissions: v.array(companyMemberPermissionValidator),
      managed: v.object({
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
      }),
      categories: v.array(
        catalogNameValidator.extend({
          assignmentId: v.id("companyCategoryLinks"),
          updatedAt: v.number(),
          companyCategoryId: v.id("companyCategories"),
          key: v.string(),
          isPrimary: v.boolean(),
        }),
      ),
      services: v.array(
        catalogNameValidator.extend({
          assignmentId: v.id("companyServices"),
          serviceId: v.id("services"),
          serviceCategoryId: v.id("serviceCategories"),
          key: v.string(),
        }),
      ),
      equipment: v.array(
        catalogNameValidator.extend({
          equipmentId: v.id("companyEquipment"),
          updatedAt: v.number(),
          /** These three are absent on equipment missing from the catalogue. */
          equipmentTypeId: v.optional(v.id("equipmentTypes")),
          equipmentCategoryId: v.optional(v.id("equipmentCategories")),
          key: v.optional(v.string()),
          offersSale: v.boolean(),
          offersRental: v.boolean(),
          offersDelivery: v.boolean(),
          offersInstallation: v.boolean(),
          offersMaintenance: v.boolean(),
          /** Public product URL part. */
          productSlug: v.string(),
          details: equipmentDetailsValidator,
          image: v.union(publicProfileImageValidator, v.null()),
        }),
      ),
      serviceAreas: v.array(
        v.object({
          serviceAreaId: v.id("companyServiceAreas"),
          updatedAt: v.number(),
          scopeLevel: companyServiceAreaScopeLevelValidator,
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
      branches: v.array(
        v.object({
          _id: v.id("companyBranches"),
          locationId: v.id("locations"),
          addressUpdatedAt: v.number(),
          regionId: v.id("regions"),
          provincePrefectureId: v.id("provincesPrefectures"),
          cityId: v.id("cities"),
          neighborhoodId: v.optional(v.id("neighborhoods")),
          branchLabel: v.optional(v.string()),
          isPrimary: v.boolean(),
          isPublic: v.boolean(),
          status: companyBranchStatusValidator,
          updatedAt: v.number(),
          addressLine1: v.string(),
          addressLine2: v.optional(v.string()),
          postalCode: v.optional(v.string()),
          region: catalogNameValidator,
          provincePrefecture: catalogNameValidator,
          city: catalogNameValidator,
          neighborhood: v.optional(catalogNameValidator),
          contactMethods: v.array(managedBranchContactValidator),
        }),
      ),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    await requireActiveCountryUser(ctx);
    const company = await ctx.db
      .query("companies")
      .withIndex("by_slug", (index) => index.eq("slug", args.slug.trim()))
      .unique();
    if (company === null) return null;

    let membershipRole: CompanyMemberRole | null = null;
    let membershipCustomRoleName: string | undefined;
    let membershipPermissions: CompanyMemberPermission[] = [];
    try {
      const access = await requireCompanyWorkspaceAccess(ctx, company._id);
      membershipRole = access.membership?.role ?? null;
      membershipPermissions = access.membership
        ? resolveCompanyPermissions(
            access.membership.role,
            access.membership.permissions,
          )
        : [...DEFAULT_COMPANY_ROLE_PERMISSIONS.owner];
      if (access.membership) {
        ({ customRoleName: membershipCustomRoleName } = await presentCustomRoleName(ctx, access.membership));
      }
    } catch {
      return null;
    }

    const [
      categoryRows,
      serviceRows,
      equipmentRows,
      serviceAreaRows,
      contacts,
      branches,
    ] = await Promise.all([
      ctx.db
        .query("companyCategoryLinks")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", company._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_CATEGORIES),
      ctx.db
        .query("companyServices")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", company._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_SERVICES),
      ctx.db
        .query("companyEquipment")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", company._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_EQUIPMENT),
      ctx.db
        .query("companyServiceAreas")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", company._id).eq("status", "active"),
        )
        .take(MAXIMUM_COMPANY_SERVICE_AREAS),
      ctx.db
        .query("companyContactMethods")
        .withIndex("by_company", (index) => index.eq("companyId", company._id))
        .take(MAXIMUM_COMPANY_CONTACTS),
      ctx.db
        .query("companyBranches")
        .withIndex("by_company", (index) => index.eq("companyId", company._id))
        .take(MAXIMUM_COMPANY_BRANCHES),
    ]);

    const categories = (
      await Promise.all(
        categoryRows.map(async (row) => {
          const category = await ctx.db.get(
            "companyCategories",
            row.companyCategoryId,
          );
          if (category === null || category.status !== "active") return null;
          return {
            assignmentId: row._id,
            updatedAt: row.updatedAt,
            companyCategoryId: category._id,
            key: category.key,
            slug: category.slug,
            nameFr: category.nameFr,
            nameAr: category.nameAr,
            ...(category.nameEn === undefined ? {} : { nameEn: category.nameEn }),
            isPrimary: row.isPrimary,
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

    const equipment = (
      await Promise.all(
        equipmentRows.map(async (row) => {
          const equipmentType = await loadItemEquipmentType(ctx, row);
          if (equipmentType === undefined) return null;
          return {
            equipmentId: row._id,
            updatedAt: row.updatedAt,
            ...(equipmentType === null
              ? {}
              : {
                  equipmentTypeId: equipmentType._id,
                  equipmentCategoryId: equipmentType.equipmentCategoryId,
                  key: equipmentType.key,
                }),
            ...(equipmentType === null
              ? customEquipmentLabel(row)
              : {
                  slug: equipmentType.slug,
                  nameFr: equipmentType.nameFr,
                  nameAr: equipmentType.nameAr,
                  ...(equipmentType.nameEn === undefined
                    ? {}
                    : { nameEn: equipmentType.nameEn }),
                }),
            offersSale: row.offersSale,
            offersRental: row.offersRental,
            offersDelivery: row.offersDelivery,
            offersInstallation: row.offersInstallation,
            offersMaintenance: row.offersMaintenance,
            productSlug: equipmentSlug(row, equipmentType),
            details: pickEquipmentDetails(row),
            image: await presentEquipmentCover(ctx, row._id),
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
              : await ctx.db.get(
                  "provincesPrefectures",
                  row.provincePrefectureId,
                );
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

    const managedBranches = (
      await Promise.all(
        branches
          .filter((branch) => branch.status !== "archived")
          .map(async (branch) => {
            const [location, branchContacts] = await Promise.all([
              ctx.db.get("locations", branch.locationId),
              ctx.db
                .query("branchContactMethods")
                .withIndex("by_branch", (index) =>
                  index.eq("branchId", branch._id),
                )
                .take(MAXIMUM_BRANCH_CONTACTS),
            ]);
            if (location === null) return null;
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
              _id: branch._id,
              locationId: branch.locationId,
              addressUpdatedAt: location.updatedAt,
              regionId: region._id,
              provincePrefectureId: provincePrefecture._id,
              cityId: city._id,
              ...(neighborhood ? { neighborhoodId: neighborhood._id } : {}),
              ...(branch.branchLabel === undefined
                ? {}
                : { branchLabel: branch.branchLabel }),
              isPrimary: branch.isPrimary,
              isPublic: branch.isPublic,
              status: branch.status,
              updatedAt: branch.updatedAt,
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
      )
    ).filter((row) => row !== null);

    return {
      membershipRole,
      ...(membershipCustomRoleName === undefined ? {} : { membershipCustomRoleName }),
      membershipPermissions,
      managed: presentManagedCompany(company),
      categories,
      services,
      equipment,
      serviceAreas,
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
  },
});
