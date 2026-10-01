import { v } from "convex/values";

import { mutation } from "../adminAnalytics/functions";
import {
  MAXIMUM_BIO_LENGTH,
  MAXIMUM_HEADLINE_LENGTH,
  assertMemberRole,
  assertNotRemovingLastOwner,
  ensureUniqueProfessionalSlug,
  findMembership,
  professionalError,
  requireProfessional,
  requireProfessionalAdmin,
  requireProfessionalMembersAdmin,
  requireProfessionalManageAccess,
  requireProfessionalPublisher,
  sanitizeDisplayName,
  sanitizeOptionalNarrative,
  sanitizeOptionalPersonName,
  sanitizeProfessionalSlug,
} from "./helpers";
import { professionalMemberRoleValidator } from "./validators";

export const createProfessional = mutation({
  args: {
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
  },
  returns: v.id("professionals"),
  handler: async (ctx, args) => {
    await requireProfessionalAdmin(ctx);
    const slug = sanitizeProfessionalSlug(args.slug);
    await ensureUniqueProfessionalSlug(ctx, slug);
    const firstName = sanitizeOptionalPersonName(args.firstName, "firstName");
    const lastName = sanitizeOptionalPersonName(args.lastName, "lastName");
    const headlineFr = sanitizeOptionalNarrative(
      args.headlineFr,
      "headlineFr",
      MAXIMUM_HEADLINE_LENGTH,
    );
    const headlineAr = sanitizeOptionalNarrative(
      args.headlineAr,
      "headlineAr",
      MAXIMUM_HEADLINE_LENGTH,
    );
    const headlineEn = sanitizeOptionalNarrative(
      args.headlineEn,
      "headlineEn",
      MAXIMUM_HEADLINE_LENGTH,
    );
    const bioFr = sanitizeOptionalNarrative(
      args.bioFr,
      "bioFr",
      MAXIMUM_BIO_LENGTH,
    );
    const bioAr = sanitizeOptionalNarrative(
      args.bioAr,
      "bioAr",
      MAXIMUM_BIO_LENGTH,
    );
    const bioEn = sanitizeOptionalNarrative(
      args.bioEn,
      "bioEn",
      MAXIMUM_BIO_LENGTH,
    );

    return await ctx.db.insert("professionals", {
      slug,
      displayName: sanitizeDisplayName(args.displayName),
      ...(firstName === undefined ? {} : { firstName }),
      ...(lastName === undefined ? {} : { lastName }),
      ...(headlineFr === undefined ? {} : { headlineFr }),
      ...(headlineAr === undefined ? {} : { headlineAr }),
      ...(headlineEn === undefined ? {} : { headlineEn }),
      ...(bioFr === undefined ? {} : { bioFr }),
      ...(bioAr === undefined ? {} : { bioAr }),
      ...(bioEn === undefined ? {} : { bioEn }),
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: Date.now(),
    });
  },
});

export const updateProfessionalProfile = mutation({
  args: {
    professionalId: v.id("professionals"),
    displayName: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    headlineFr: v.optional(v.string()),
    headlineAr: v.optional(v.string()),
    headlineEn: v.optional(v.string()),
    bioFr: v.optional(v.string()),
    bioAr: v.optional(v.string()),
    bioEn: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "ARCHIVED_PROFESSIONAL_IMMUTABLE",
        "Archived Professionals cannot be edited through profile updates.",
      );
    }

    const patch: {
      displayName?: string;
      firstName?: string;
      lastName?: string;
      headlineFr?: string;
      headlineAr?: string;
      headlineEn?: string;
      bioFr?: string;
      bioAr?: string;
      bioEn?: string;
      updatedAt: number;
    } = { updatedAt: Date.now() };

    if (args.displayName !== undefined) {
      patch.displayName = sanitizeDisplayName(args.displayName);
    }
    if (args.firstName !== undefined) {
      const firstName = sanitizeOptionalPersonName(args.firstName, "firstName");
      if (firstName !== undefined) patch.firstName = firstName;
    }
    if (args.lastName !== undefined) {
      const lastName = sanitizeOptionalPersonName(args.lastName, "lastName");
      if (lastName !== undefined) patch.lastName = lastName;
    }
    if (args.headlineFr !== undefined) {
      const headlineFr = sanitizeOptionalNarrative(
        args.headlineFr,
        "headlineFr",
        MAXIMUM_HEADLINE_LENGTH,
      );
      if (headlineFr !== undefined) patch.headlineFr = headlineFr;
    }
    if (args.headlineAr !== undefined) {
      const headlineAr = sanitizeOptionalNarrative(
        args.headlineAr,
        "headlineAr",
        MAXIMUM_HEADLINE_LENGTH,
      );
      if (headlineAr !== undefined) patch.headlineAr = headlineAr;
    }
    if (args.headlineEn !== undefined) {
      const headlineEn = sanitizeOptionalNarrative(
        args.headlineEn,
        "headlineEn",
        MAXIMUM_HEADLINE_LENGTH,
      );
      if (headlineEn !== undefined) patch.headlineEn = headlineEn;
    }
    if (args.bioFr !== undefined) {
      const bioFr = sanitizeOptionalNarrative(
        args.bioFr,
        "bioFr",
        MAXIMUM_BIO_LENGTH,
      );
      if (bioFr !== undefined) patch.bioFr = bioFr;
    }
    if (args.bioAr !== undefined) {
      const bioAr = sanitizeOptionalNarrative(
        args.bioAr,
        "bioAr",
        MAXIMUM_BIO_LENGTH,
      );
      if (bioAr !== undefined) patch.bioAr = bioAr;
    }
    if (args.bioEn !== undefined) {
      const bioEn = sanitizeOptionalNarrative(
        args.bioEn,
        "bioEn",
        MAXIMUM_BIO_LENGTH,
      );
      if (bioEn !== undefined) patch.bioEn = bioEn;
    }

    await ctx.db.patch("professionals", professional._id, patch);
    return null;
  },
});

export const publishProfessional = mutation({
  args: { professionalId: v.id("professionals") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "ARCHIVED_PROFESSIONAL_IMMUTABLE",
        "Archived Professionals cannot be published.",
      );
    }
    const now = Date.now();
    await ctx.db.patch("professionals", professional._id, {
      profileStatus: "published",
      publishedAt: professional.publishedAt ?? now,
      updatedAt: now,
    });
    return null;
  },
});

export const suspendProfessional = mutation({
  args: { professionalId: v.id("professionals") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") {
      professionalError(
        "ARCHIVED_PROFESSIONAL_IMMUTABLE",
        "Archived Professionals cannot be suspended.",
      );
    }
    await ctx.db.patch("professionals", professional._id, {
      profileStatus: "suspended",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const archiveProfessional = mutation({
  args: { professionalId: v.id("professionals") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalPublisher(ctx);
    const professional = await requireProfessional(ctx, args.professionalId);
    if (professional.profileStatus === "archived") return null;
    await ctx.db.patch("professionals", professional._id, {
      profileStatus: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const assignProfessionalMember = mutation({
  args: {
    professionalId: v.id("professionals"),
    countryUserId: v.id("countryUsers"),
    role: professionalMemberRoleValidator,
  },
  returns: v.id("professionalMembers"),
  handler: async (ctx, args) => {
    await requireProfessionalMembersAdmin(ctx);
    await requireProfessional(ctx, args.professionalId);
    assertMemberRole(args.role);
    const countryUser = await ctx.db.get("countryUsers", args.countryUserId);
    if (countryUser === null || countryUser.status !== "active") {
      professionalError(
        "COUNTRY_USER_NOT_FOUND",
        "The membership target must be an active Morocco Country User.",
      );
    }

    const existing = await findMembership(
      ctx,
      args.professionalId,
      args.countryUserId,
    );
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active" && existing.role === args.role) {
        professionalError(
          "DUPLICATE_PROFESSIONAL_MEMBER",
          "This Country User already has this Professional membership.",
        );
      }
      if (existing.status === "active") {
        await assertNotRemovingLastOwner(
          ctx,
          args.professionalId,
          existing,
          args.role,
          "active",
        );
      }
      await ctx.db.patch("professionalMembers", existing._id, {
        role: args.role,
        status: "active",
        updatedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("professionalMembers", {
      professionalId: args.professionalId,
      countryUserId: args.countryUserId,
      role: args.role,
      status: "active",
      updatedAt: now,
    });
  },
});

export const updateProfessionalMemberRole = mutation({
  args: {
    membershipId: v.id("professionalMembers"),
    role: professionalMemberRoleValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalMembersAdmin(ctx);
    assertMemberRole(args.role);
    const membership = await ctx.db.get(
      "professionalMembers",
      args.membershipId,
    );
    if (membership === null) {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    await assertNotRemovingLastOwner(
      ctx,
      membership.professionalId,
      membership,
      args.role,
      membership.status,
    );
    await ctx.db.patch("professionalMembers", membership._id, {
      role: args.role,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const archiveProfessionalMember = mutation({
  args: { membershipId: v.id("professionalMembers") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalMembersAdmin(ctx);
    const membership = await ctx.db.get(
      "professionalMembers",
      args.membershipId,
    );
    if (membership === null) {
      professionalError("MEMBERSHIP_NOT_FOUND", "Membership was not found.");
    }
    if (membership.status === "archived") return null;
    await assertNotRemovingLastOwner(
      ctx,
      membership.professionalId,
      membership,
      membership.role,
      "archived",
    );
    await ctx.db.patch("professionalMembers", membership._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
