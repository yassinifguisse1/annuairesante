import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import { validateLocationHierarchy } from "../geography/helpers";
import {
  MAXIMUM_COMPANY_BRANCHES,
  assertCompanyMutable,
  clearOtherPrimaryCompanyBranches,
  companyError,
  requireCompany,
  requireCompanyAdmin,
  requireCompanyBranchForCompany,
  sanitizeBranchLabel,
} from "./helpers";

const editableBranchStatusValidator = v.union(
  v.literal("active"),
  v.literal("inactive"),
);

export const createCompanyBranch = mutation({
  args: {
    companyId: v.id("companies"),
    locationId: v.id("locations"),
    branchLabel: v.optional(v.string()),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.boolean(),
  },
  returns: v.id("companyBranches"),
  handler: async (ctx, args) => {
    await requireCompanyAdmin(ctx);
    const company = await requireCompany(ctx, args.companyId);
    assertCompanyMutable(company);
    const location = await ctx.db.get("locations", args.locationId);
    if (location === null || location.status !== "active") {
      companyError(
        "INVALID_BRANCH_LOCATION",
        "A Branch requires an active Physical Location.",
      );
    }
    await validateLocationHierarchy(ctx, {
      regionId: location.regionId,
      provincePrefectureId: location.provincePrefectureId,
      cityId: location.cityId,
      ...(location.neighborhoodId === undefined
        ? {}
        : { neighborhoodId: location.neighborhoodId }),
      status: "active",
    });
    const duplicate = await ctx.db
      .query("companyBranches")
      .withIndex("by_company_and_location", (index) =>
        index.eq("companyId", args.companyId).eq("locationId", args.locationId),
      )
      .unique();
    if (duplicate !== null) {
      companyError(
        "DUPLICATE_COMPANY_BRANCH_LOCATION",
        "This Physical Location is already linked to the Company.",
      );
    }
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
    const branchLabel = sanitizeBranchLabel(args.branchLabel);
    const branchId = await ctx.db.insert("companyBranches", {
      companyId: args.companyId,
      locationId: args.locationId,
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

export const updateCompanyBranch = mutation({
  args: {
    companyId: v.id("companies"),
    branchId: v.id("companyBranches"),
    branchLabel: v.optional(v.string()),
    isPrimary: v.optional(v.boolean()),
    isPublic: v.optional(v.boolean()),
    status: v.optional(editableBranchStatusValidator),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyAdmin(ctx);
    const company = await requireCompany(ctx, args.companyId);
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
    const branchLabel = sanitizeBranchLabel(args.branchLabel);
    const nextStatus = args.status ?? branch.status;
    const nextIsPrimary =
      nextStatus === "active" ? (args.isPrimary ?? branch.isPrimary) : false;
    await ctx.db.patch("companyBranches", branch._id, {
      ...(branchLabel === undefined ? {} : { branchLabel }),
      isPrimary: nextIsPrimary,
      ...(args.isPublic === undefined ? {} : { isPublic: args.isPublic }),
      ...(args.status === undefined ? {} : { status: args.status }),
      updatedAt: Date.now(),
    });
    if (nextIsPrimary) {
      await clearOtherPrimaryCompanyBranches(ctx, args.companyId, branch._id);
    }
    return null;
  },
});

export const archiveCompanyBranch = mutation({
  args: {
    companyId: v.id("companies"),
    branchId: v.id("companyBranches"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCompanyAdmin(ctx);
    await requireCompany(ctx, args.companyId);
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
