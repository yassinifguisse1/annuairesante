import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { mutation } from "../listingQuality/trackedMutation";
import { withPrimaryProfessionGuard } from "../verification/identityEdit";
import { requireProfession } from "../taxonomies/helpers";
import {
  MAXIMUM_PROFESSIONAL_LANGUAGES,
  MAXIMUM_PROFESSIONAL_PROFESSIONS,
  MAXIMUM_PROFESSIONAL_SERVICES,
  MAXIMUM_PROFESSIONAL_SPECIALTIES,
  assertProfessionHasNoActiveSpecialties,
  assertProfessionalMutable,
  clearOtherPrimaryProfessions,
  findProfessionAssignment,
  findSpecialtyAssignment,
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
    const { professional, countryUser } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    return await withPrimaryProfessionGuard(ctx, args.professionalId, countryUser._id, async () => {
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
          updatedAt: Math.max(now, existing.updatedAt + 1),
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
        await clearOtherPrimaryProfessions(
          ctx,
          args.professionalId,
          assignmentId,
        );
      }
      return assignmentId;
    });
  },
});

export const assignProfessions = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionIds: v.array(v.id("professions")),
    primaryProfessionId: v.optional(v.id("professions")),
  },
  returns: v.array(v.id("professionalProfessions")),
  handler: async (ctx, args) => {
    const { professional, countryUser } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);
    return await withPrimaryProfessionGuard(
      ctx,
      args.professionalId,
      countryUser._id,
      async () => {
        const uniqueIds = [...new Set(args.professionIds)];
        if (uniqueIds.length === 0) {
          professionalError(
            "INVALID_PROFESSION_SELECTION",
            "Select at least one profession to assign.",
          );
        }
        if (uniqueIds.length > MAXIMUM_PROFESSIONAL_PROFESSIONS) {
          professionalError(
            "PROFESSIONAL_PROFESSION_LIMIT",
            "This Professional has too many profession assignments.",
          );
        }
        if (
          args.primaryProfessionId !== undefined &&
          !uniqueIds.includes(args.primaryProfessionId)
        ) {
          professionalError(
            "INVALID_PROFESSION_SELECTION",
            "The selected primary profession must be part of the selection.",
          );
        }

        const current = await ctx.db
          .query("professionalProfessions")
          .withIndex("by_professional", (index) =>
            index.eq("professionalId", args.professionalId),
          )
          .take(MAXIMUM_PROFESSIONAL_PROFESSIONS + 1);

        const existingByProfession = new Map(
          current.map((row) => [row.professionId, row]),
        );

        let newInsertCount = 0;
        for (const professionId of uniqueIds) {
          const profession = await requireProfession(ctx, professionId);
          if (profession.status !== "active") {
            professionalError(
              "INACTIVE_PROFESSION",
              "Only an active profession can be assigned to a Professional.",
            );
          }
          const existing =
            existingByProfession.get(professionId) ??
            (await findProfessionAssignment(
              ctx,
              args.professionalId,
              professionId,
            ));
          if (existing !== null) {
            if (existing.status === "active") {
              professionalError(
                "DUPLICATE_PROFESSIONAL_PROFESSION",
                "This profession is already assigned to the Professional.",
              );
            }
            existingByProfession.set(professionId, existing);
          } else {
            newInsertCount += 1;
          }
        }

        if (current.length + newInsertCount > MAXIMUM_PROFESSIONAL_PROFESSIONS) {
          professionalError(
            "PROFESSIONAL_PROFESSION_LIMIT",
            "This Professional has too many profession assignments.",
          );
        }

        const now = Date.now();
        const assignedIds: Id<"professionalProfessions">[] = [];
        let primaryAssignmentId: Id<"professionalProfessions"> | null = null;

        for (const professionId of uniqueIds) {
          const existing = existingByProfession.get(professionId) ?? null;
          const isPrimary = args.primaryProfessionId === professionId;

          if (existing !== null) {
            await ctx.db.patch("professionalProfessions", existing._id, {
              status: "active",
              isPrimary,
              updatedAt: Math.max(now, existing.updatedAt + 1),
            });
            assignedIds.push(existing._id);
            if (isPrimary) primaryAssignmentId = existing._id;
          } else {
            const assignmentId = await ctx.db.insert("professionalProfessions", {
              professionalId: args.professionalId,
              professionId,
              isPrimary,
              status: "active",
              updatedAt: now,
            });
            assignedIds.push(assignmentId);
            if (isPrimary) primaryAssignmentId = assignmentId;
          }
        }

        if (primaryAssignmentId !== null) {
          await clearOtherPrimaryProfessions(
            ctx,
            args.professionalId,
            primaryAssignmentId,
          );
        }

        return assignedIds;
      },
    );
  },
});

export const updateProfessionAssignment = mutation({
  args: {
    professionalId: v.id("professionals"),
    assignmentId: v.id("professionalProfessions"),
    expectedUpdatedAt: v.number(),
    professionId: v.id("professions"),
    isPrimary: v.boolean(),
  },
  returns: v.id("professionalProfessions"),
  handler: async (ctx, args) => {
    const { professional, countryUser } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    return await withPrimaryProfessionGuard(ctx, args.professionalId, countryUser._id, async () => {
      const assignment = await ctx.db.get(
        "professionalProfessions",
        args.assignmentId,
      );
      if (
        assignment?.professionalId !== args.professionalId ||
        assignment.status !== "active" ||
        assignment.updatedAt !== args.expectedUpdatedAt
      ) {
        professionalError(
          "SETTINGS_ENTRY_CHANGED",
          "This profession assignment has changed.",
        );
      }
      if (
        assignment.professionId === args.professionId &&
        assignment.isPrimary === args.isPrimary
      )
        return assignment._id;

      const profession = await requireProfession(ctx, args.professionId);
      if (profession.status !== "active") {
        professionalError(
          "INACTIVE_PROFESSION",
          "Only an active profession can be assigned.",
        );
      }
      const target = await findProfessionAssignment(
        ctx,
        args.professionalId,
        args.professionId,
      );
      if (target?.status === "active" && target._id !== assignment._id) {
        professionalError(
          "DUPLICATE_PROFESSIONAL_PROFESSION",
          "This profession is already assigned.",
        );
      }
      if (assignment.professionId !== args.professionId) {
        await assertProfessionHasNoActiveSpecialties(
          ctx,
          args.professionalId,
          assignment.professionId,
        );
      }

      const updatedAt = Math.max(
        Date.now(),
        assignment.updatedAt + 1,
        (target?.updatedAt ?? 0) + 1,
      );
      const nextId = target?._id ?? assignment._id;
      if (nextId !== assignment._id) {
        await ctx.db.patch("professionalProfessions", assignment._id, {
          status: "archived",
          isPrimary: false,
          updatedAt,
        });
      }
      await ctx.db.patch("professionalProfessions", nextId, {
        professionId: args.professionId,
        status: "active",
        isPrimary: args.isPrimary,
        updatedAt,
      });
      if (args.isPrimary) {
        await clearOtherPrimaryProfessions(ctx, args.professionalId, nextId);
      }
      return nextId;
    });
  },
});

export const removeProfession = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionId: v.id("professions"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional, countryUser } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    return await withPrimaryProfessionGuard(ctx, args.professionalId, countryUser._id, async () => {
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
        updatedAt: Math.max(Date.now(), assignment.updatedAt + 1),
      });
      return null;
    });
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
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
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

    const existing = await findSpecialtyAssignment(
      ctx,
      args.professionalId,
      args.specialtyId,
    );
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
        updatedAt: Math.max(now, existing.updatedAt + 1),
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

export const assignSpecialties = mutation({
  args: {
    professionalId: v.id("professionals"),
    professionId: v.id("professions"),
    specialtyIds: v.array(v.id("specialties")),
  },
  returns: v.array(v.id("professionalSpecialties")),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);
    await requireActiveProfessionalProfession(
      ctx,
      args.professionalId,
      args.professionId,
    );

    const uniqueIds = [...new Set(args.specialtyIds)];
    if (uniqueIds.length === 0) {
      professionalError(
        "INVALID_SPECIALTY_SELECTION",
        "Select at least one specialty to assign.",
      );
    }
    if (uniqueIds.length > MAXIMUM_PROFESSIONAL_SPECIALTIES) {
      professionalError(
        "PROFESSIONAL_SPECIALTY_LIMIT",
        "This Professional has too many specialty assignments.",
      );
    }

    const current = await ctx.db
      .query("professionalSpecialties")
      .withIndex("by_professional", (index) =>
        index.eq("professionalId", args.professionalId),
      )
      .take(MAXIMUM_PROFESSIONAL_SPECIALTIES + 1);
    const existingBySpecialty = new Map(
      current.map((row) => [row.specialtyId, row]),
    );

    let newInsertCount = 0;
    for (const specialtyId of uniqueIds) {
      await requireCompatibleProfessionSpecialty(
        ctx,
        args.professionId,
        specialtyId,
      );
      const existing =
        existingBySpecialty.get(specialtyId) ??
        (await findSpecialtyAssignment(ctx, args.professionalId, specialtyId));
      if (existing !== null) {
        if (existing.status === "active") {
          professionalError(
            "DUPLICATE_PROFESSIONAL_SPECIALTY",
            "This specialty is already assigned to the Professional.",
          );
        }
        existingBySpecialty.set(specialtyId, existing);
      } else {
        newInsertCount += 1;
      }
    }

    if (current.length + newInsertCount > MAXIMUM_PROFESSIONAL_SPECIALTIES) {
      professionalError(
        "PROFESSIONAL_SPECIALTY_LIMIT",
        "This Professional has too many specialty assignments.",
      );
    }

    const now = Date.now();
    const assignedIds: Id<"professionalSpecialties">[] = [];
    for (const specialtyId of uniqueIds) {
      const existing = existingBySpecialty.get(specialtyId) ?? null;
      if (existing !== null) {
        await ctx.db.patch("professionalSpecialties", existing._id, {
          professionId: args.professionId,
          status: "active",
          updatedAt: Math.max(now, existing.updatedAt + 1),
        });
        assignedIds.push(existing._id);
      } else {
        const assignmentId = await ctx.db.insert("professionalSpecialties", {
          professionalId: args.professionalId,
          professionId: args.professionId,
          specialtyId,
          status: "active",
          updatedAt: now,
        });
        assignedIds.push(assignmentId);
      }
    }

    return assignedIds;
  },
});

export const updateSpecialtyAssignment = mutation({
  args: {
    professionalId: v.id("professionals"),
    assignmentId: v.id("professionalSpecialties"),
    expectedUpdatedAt: v.number(),
    professionId: v.id("professions"),
    specialtyId: v.id("specialties"),
  },
  returns: v.id("professionalSpecialties"),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const assignment = await ctx.db.get(
      "professionalSpecialties",
      args.assignmentId,
    );
    if (
      assignment?.professionalId !== args.professionalId ||
      assignment.status !== "active" ||
      assignment.updatedAt !== args.expectedUpdatedAt
    ) {
      professionalError(
        "SETTINGS_ENTRY_CHANGED",
        "This specialty assignment has changed.",
      );
    }
    if (
      assignment.professionId === args.professionId &&
      assignment.specialtyId === args.specialtyId
    )
      return assignment._id;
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

    const target = await findSpecialtyAssignment(
      ctx,
      args.professionalId,
      args.specialtyId,
    );
    if (target?.status === "active" && target._id !== assignment._id) {
      professionalError(
        "DUPLICATE_PROFESSIONAL_SPECIALTY",
        "This specialty is already assigned.",
      );
    }

    const updatedAt = Math.max(
      Date.now(),
      assignment.updatedAt + 1,
      (target?.updatedAt ?? 0) + 1,
    );
    const nextId = target?._id ?? assignment._id;
    if (nextId !== assignment._id) {
      await ctx.db.patch("professionalSpecialties", assignment._id, {
        status: "archived",
        updatedAt,
      });
    }
    await ctx.db.patch("professionalSpecialties", nextId, {
      professionId: args.professionId,
      specialtyId: args.specialtyId,
      isPrimary: assignment.isPrimary,
      status: "active",
      updatedAt,
    });
    return nextId;
  },
});

export const removeSpecialty = mutation({
  args: {
    professionalId: v.id("professionals"),
    specialtyId: v.id("specialties"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const existing = await findSpecialtyAssignment(
      ctx,
      args.professionalId,
      args.specialtyId,
    );
    if (existing === null || existing.status === "archived") return null;
    await ctx.db.patch("professionalSpecialties", existing._id, {
      status: "archived",
      updatedAt: Math.max(Date.now(), existing.updatedAt + 1),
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
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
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

export const updateServiceAssignment = mutation({
  args: {
    professionalId: v.id("professionals"),
    assignmentId: v.id("professionalServices"),
    expectedServiceId: v.id("services"),
    serviceId: v.id("services"),
  },
  returns: v.id("professionalServices"),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const assignment = await ctx.db.get(
      "professionalServices",
      args.assignmentId,
    );
    if (
      assignment?.professionalId !== args.professionalId ||
      assignment.status !== "active" ||
      assignment.serviceId !== args.expectedServiceId
    ) {
      professionalError(
        "SETTINGS_ENTRY_CHANGED",
        "This service assignment has changed.",
      );
    }
    if (assignment.serviceId === args.serviceId) return assignment._id;

    await requireAssignableService(ctx, args.serviceId);
    const target = await ctx.db
      .query("professionalServices")
      .withIndex("by_professional_and_service", (q) =>
        q
          .eq("professionalId", args.professionalId)
          .eq("serviceId", args.serviceId),
      )
      .unique();
    if (target?.status === "active") {
      professionalError(
        "DUPLICATE_PROFESSIONAL_SERVICE",
        "This service is already assigned to the Professional.",
      );
    }

    const updatedAt = Date.now();
    if (target) {
      await ctx.db.patch("professionalServices", target._id, {
        status: "active",
        updatedAt,
      });
      await ctx.db.patch("professionalServices", assignment._id, {
        status: "archived",
        updatedAt,
      });
    } else {
      await ctx.db.patch("professionalServices", assignment._id, {
        serviceId: args.serviceId,
        updatedAt,
      });
    }
    return target?._id ?? assignment._id;
  },
});

export const removeService = mutation({
  args: {
    professionalId: v.id("professionals"),
    serviceId: v.id("services"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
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
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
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

export const updateLanguageAssignment = mutation({
  args: {
    professionalId: v.id("professionals"),
    assignmentId: v.id("professionalLanguages"),
    expectedLanguageId: v.id("languages"),
    languageId: v.id("languages"),
  },
  returns: v.id("professionalLanguages"),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
    const assignment = await ctx.db.get(
      "professionalLanguages",
      args.assignmentId,
    );
    if (
      assignment?.professionalId !== args.professionalId ||
      assignment.status !== "active" ||
      assignment.languageId !== args.expectedLanguageId
    ) {
      professionalError(
        "SETTINGS_ENTRY_CHANGED",
        "This language assignment has changed.",
      );
    }
    if (assignment.languageId === args.languageId) return assignment._id;

    await requireActiveLanguage(ctx, args.languageId);
    const target = await ctx.db
      .query("professionalLanguages")
      .withIndex("by_professional_and_language", (q) =>
        q
          .eq("professionalId", args.professionalId)
          .eq("languageId", args.languageId),
      )
      .unique();
    if (target?.status === "active") {
      professionalError(
        "DUPLICATE_PROFESSIONAL_LANGUAGE",
        "This language is already assigned to the Professional.",
      );
    }

    const updatedAt = Date.now();
    if (target) {
      await ctx.db.patch("professionalLanguages", target._id, {
        status: "active",
        updatedAt,
      });
      await ctx.db.patch("professionalLanguages", assignment._id, {
        status: "archived",
        updatedAt,
      });
    } else {
      await ctx.db.patch("professionalLanguages", assignment._id, {
        languageId: args.languageId,
        updatedAt,
      });
    }
    return target?._id ?? assignment._id;
  },
});

export const removeLanguage = mutation({
  args: {
    professionalId: v.id("professionals"),
    languageId: v.id("languages"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(ctx, args.professionalId);
    assertProfessionalMutable(professional);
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
