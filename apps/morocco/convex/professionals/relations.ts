import { v } from "convex/values";

import { mutation } from "../_generated/server";
import { requireProfession } from "../taxonomies/helpers";
import {
  MAXIMUM_PROFESSIONAL_LANGUAGES,
  MAXIMUM_PROFESSIONAL_PROFESSIONS,
  MAXIMUM_PROFESSIONAL_SERVICES,
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
  assertProfessionHasNoActiveSpecialties,
  clearOtherPrimaryProfessions,
  findProfessionAssignment,
  professionalError,
  requireActiveLanguage,
  requireActiveProfessionalProfession,
  requireAssignableService,
  requireCompatibleProfessionSpecialty,
  requireProfessionalManageAccess,
} from "./helpers";

export const assignProfession = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionId: v.id("professions"),
    isPrimary: v.optional(v.boolean()),
  },
  returns: v.id("professionalProfessions"),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const profession = await requireProfession(ctx, args.professionId);
    if (profession.status !== "active") {
      professionalError(
        "INACTIVE_PROFESSION",
        "Only an active profession can be assigned to a Professional.",
      );
    }
    const existing = await findProfessionAssignment(
      ctx,
      args.professionalId,
      args.professionId,
    );
    const now = Date.now();
    const isPrimary = args.isPrimary ?? existing?.isPrimary ?? false;

    if (existing !== null) {
      if (existing.status === "active") {
        professionalError(
          "DUPLICATE_PROFESSIONAL_PROFESSION",
          "This profession is already assigned to the Professional.",
        );
      }
      await ctx.db.patch("professionalProfessions", existing._id, {
        status: "active",
        isPrimary,
        updatedAt: now,
      });
      if (isPrimary) {
        await clearOtherPrimaryProfessions(
          ctx,
          args.professionalId,
          existing._id,
        );
      }
      return existing._id;
    }

    const current = await ctx.db
      .query("professionalProfessions")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_PROFESSIONS + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_PROFESSIONS) {
      professionalError(
        "PROFESSIONAL_PROFESSION_LIMIT",
        "This Professional has too many profession assignments.",
      );
    }

    const assignmentId = await ctx.db.insert("professionalProfessions", {
      professionalId: args.professionalId,
      professionId: args.professionId,
      isPrimary,
      status: "active",
      updatedAt: now,
    });
    if (isPrimary) {
      await clearOtherPrimaryProfessions(ctx, args.professionalId, assignmentId);
    }
    return assignmentId;
  },
});

export const removeProfession = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionId: v.id("professions"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const assignment = await findProfessionAssignment(
      ctx,
      args.professionalId,
      args.professionId,
    );
    if (assignment === null || assignment.status === "archived") return null;
    await assertProfessionHasNoActiveSpecialties(
      ctx,
      args.professionalId,
      args.professionId,
    );
    await ctx.db.patch("professionalProfessions", assignment._id, {
      status: "archived",
      isPrimary: false,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const assignSpecialty = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionId: v.id("professions"),
    specialtyId: v.id("specialties"),
    isPrimary: v.optional(v.boolean()),
  },
  returns: v.id("professionalSpecialties"),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    await requireActiveProfessionalProfession(
      ctx,
      args.professionalId,
      args.professionId,
    );
    await requireCompatibleProfessionSpecialty(
      ctx,
      args.professionId,
      args.specialtyId,
    );

    const existing = await ctx.db
      .query("professionalSpecialties")
      .withIndex("by_professional_and_specialty", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("specialtyId", args.specialtyId),
      )
      .unique();
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active") {
        professionalError(
          "DUPLICATE_PROFESSIONAL_SPECIALTY",
          "This specialty is already assigned to the Professional.",
        );
      }
      await ctx.db.patch("professionalSpecialties", existing._id, {
        professionId: args.professionId,
        isPrimary: args.isPrimary,
        status: "active",
        updatedAt: now,
      });
      return existing._id;
    }

    const current = await ctx.db
      .query("professionalSpecialties")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_SPECIALTIES + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_SPECIALTIES) {
      professionalError(
        "PROFESSIONAL_SPECIALTY_LIMIT",
        "This Professional has too many specialty assignments.",
      );
    }

    return await ctx.db.insert("professionalSpecialties", {
      professionalId: args.professionalId,
      professionId: args.professionId,
      specialtyId: args.specialtyId,
      ...(args.isPrimary === undefined ? {} : { isPrimary: args.isPrimary }),
      status: "active",
      updatedAt: now,
    });
  },
});

export const removeSpecialty = mutation({
  args: {
    professionalId: v.id("professionals"),
    specialtyId: v.id("specialties"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const existing = await ctx.db
      .query("professionalSpecialties")
      .withIndex("by_professional_and_specialty", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("specialtyId", args.specialtyId),
      )
      .unique();
    if (existing === null || existing.status === "archived") return null;
    await ctx.db.patch("professionalSpecialties", existing._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const assignService = mutation({
  args: {
    professionalId: v.id("professionals"),
    serviceId: v.id("services"),
  },
  returns: v.id("professionalServices"),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    await requireAssignableService(ctx, args.serviceId);
    const existing = await ctx.db
      .query("professionalServices")
      .withIndex("by_professional_and_service", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("serviceId", args.serviceId),
      )
      .unique();
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active") {
        professionalError(
          "DUPLICATE_PROFESSIONAL_SERVICE",
          "This service is already assigned to the Professional.",
        );
      }
      await ctx.db.patch("professionalServices", existing._id, {
        status: "active",
        updatedAt: now,
      });
      return existing._id;
    }

    const current = await ctx.db
      .query("professionalServices")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_SERVICES + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_SERVICES) {
      professionalError(
        "PROFESSIONAL_SERVICE_LIMIT",
        "This Professional has too many service assignments.",
      );
    }

    return await ctx.db.insert("professionalServices", {
      professionalId: args.professionalId,
      serviceId: args.serviceId,
      status: "active",
      updatedAt: now,
    });
  },
});

export const removeService = mutation({
  args: {
    professionalId: v.id("professionals"),
    serviceId: v.id("services"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const existing = await ctx.db
      .query("professionalServices")
      .withIndex("by_professional_and_service", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("serviceId", args.serviceId),
      )
      .unique();
    if (existing === null || existing.status === "archived") return null;
    await ctx.db.patch("professionalServices", existing._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const assignLanguage = mutation({
  args: {
    professionalId: v.id("professionals"),
    languageId: v.id("languages"),
  },
  returns: v.id("professionalLanguages"),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    await requireActiveLanguage(ctx, args.languageId);
    const existing = await ctx.db
      .query("professionalLanguages")
      .withIndex("by_professional_and_language", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("languageId", args.languageId),
      )
      .unique();
    const now = Date.now();
    if (existing !== null) {
      if (existing.status === "active") {
        professionalError(
          "DUPLICATE_PROFESSIONAL_LANGUAGE",
          "This language is already assigned to the Professional.",
        );
      }
      await ctx.db.patch("professionalLanguages", existing._id, {
        status: "active",
        updatedAt: now,
      });
      return existing._id;
    }

    const current = await ctx.db
      .query("professionalLanguages")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_LANGUAGES + 1);
    if (current.length >= MAXIMUM_PROFESSIONAL_LANGUAGES) {
      professionalError(
        "PROFESSIONAL_LANGUAGE_LIMIT",
        "This Professional has too many language assignments.",
      );
    }

    return await ctx.db.insert("professionalLanguages", {
      professionalId: args.professionalId,
      languageId: args.languageId,
      status: "active",
      updatedAt: now,
    });
  },
});

export const removeLanguage = mutation({
  args: {
    professionalId: v.id("professionals"),
    languageId: v.id("languages"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireProfessionalManageAccess(ctx, args.professionalId);
    const existing = await ctx.db
      .query("professionalLanguages")
      .withIndex("by_professional_and_language", (index) =>
        index
          .eq("professionalId", args.professionalId)
          .eq("languageId", args.languageId),
      )
      .unique();
    if (existing === null || existing.status === "archived") return null;
    await ctx.db.patch("professionalLanguages", existing._id, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
