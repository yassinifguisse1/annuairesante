import { v } from "convex/values";

import { mutation } from "../listingQuality/trackedMutation";
import {
  assertProfessionalMutable,
  professionalError,
  requireProfessionalManageAccess,
} from "./helpers";

export const MAXIMUM_CUSTOM_PROFESSIONS = 6;
export const MAX_CUSTOM_PROFESSION_LENGTH = 80;
export const MAXIMUM_CUSTOM_SPECIALTIES = 12;
export const MAX_CUSTOM_SPECIALTY_LENGTH = 100;
export const MAXIMUM_CUSTOM_SERVICES = 24;
export const MAX_CUSTOM_SERVICE_LENGTH = 100;
export const MAXIMUM_CUSTOM_LANGUAGES = 12;
export const MAX_CUSTOM_LANGUAGE_LENGTH = 60;
export const MIN_CUSTOM_LABEL_LENGTH = 2;

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

export function normalizeCustomLabel(raw: string): string {
  if (hasControlCharacters(raw)) {
    professionalError(
      "INVALID_PROFILE_CONTENT",
      "Custom labels must not contain control characters.",
    );
  }
  return raw.trim().replaceAll(/\s+/g, " ");
}

export function customLabelKey(label: string): string {
  return label
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .trim()
    .replaceAll(/\s+/g, " ")
    .toLowerCase();
}

export const addCustomProfession = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const label = normalizeCustomLabel(args.label);
    if (
      label.length < MIN_CUSTOM_LABEL_LENGTH ||
      label.length > MAX_CUSTOM_PROFESSION_LENGTH
    ) {
      professionalError(
        "INVALID_CUSTOM_PROFESSION",
        `Custom profession must contain between ${MIN_CUSTOM_LABEL_LENGTH} and ${MAX_CUSTOM_PROFESSION_LENGTH} characters.`,
      );
    }

    const existing = professional.customProfessions ?? [];
    const targetKey = customLabelKey(label);
    if (existing.some((item) => customLabelKey(item) === targetKey)) {
      professionalError(
        "DUPLICATE_CUSTOM_PROFESSION",
        "This custom profession is already on the Professional profile.",
      );
    }

    if (existing.length >= MAXIMUM_CUSTOM_PROFESSIONS) {
      professionalError(
        "CUSTOM_PROFESSION_LIMIT",
        "This Professional has reached the maximum number of custom professions.",
      );
    }

    const next = [...existing, label];
    await ctx.db.patch("professionals", professional._id, {
      customProfessions: next,
      updatedAt: Date.now(),
    });
    return next;
  },
});

export const removeCustomProfession = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const existing = professional.customProfessions ?? [];
    const targetKey = customLabelKey(args.label);
    const next = existing.filter((item) => customLabelKey(item) !== targetKey);

    if (next.length !== existing.length) {
      await ctx.db.patch("professionals", professional._id, {
        customProfessions: next.length > 0 ? next : undefined,
        updatedAt: Date.now(),
      });
    }
    return next;
  },
});

export const addCustomSpecialty = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const label = normalizeCustomLabel(args.label);
    if (
      label.length < MIN_CUSTOM_LABEL_LENGTH ||
      label.length > MAX_CUSTOM_SPECIALTY_LENGTH
    ) {
      professionalError(
        "INVALID_CUSTOM_SPECIALTY",
        `Custom specialty must contain between ${MIN_CUSTOM_LABEL_LENGTH} and ${MAX_CUSTOM_SPECIALTY_LENGTH} characters.`,
      );
    }

    const existing = professional.customSpecialties ?? [];
    const targetKey = customLabelKey(label);
    if (existing.some((item) => customLabelKey(item) === targetKey)) {
      professionalError(
        "DUPLICATE_CUSTOM_SPECIALTY",
        "This custom specialty is already on the Professional profile.",
      );
    }

    if (existing.length >= MAXIMUM_CUSTOM_SPECIALTIES) {
      professionalError(
        "CUSTOM_SPECIALTY_LIMIT",
        "This Professional has reached the maximum number of custom specialties.",
      );
    }

    const next = [...existing, label];
    await ctx.db.patch("professionals", professional._id, {
      customSpecialties: next,
      updatedAt: Date.now(),
    });
    return next;
  },
});

export const removeCustomSpecialty = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const existing = professional.customSpecialties ?? [];
    const targetKey = customLabelKey(args.label);
    const next = existing.filter((item) => customLabelKey(item) !== targetKey);

    if (next.length !== existing.length) {
      await ctx.db.patch("professionals", professional._id, {
        customSpecialties: next.length > 0 ? next : undefined,
        updatedAt: Date.now(),
      });
    }
    return next;
  },
});

export const addCustomService = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const label = normalizeCustomLabel(args.label);
    if (
      label.length < MIN_CUSTOM_LABEL_LENGTH ||
      label.length > MAX_CUSTOM_SERVICE_LENGTH
    ) {
      professionalError(
        "INVALID_CUSTOM_SERVICE",
        `Custom service must contain between ${MIN_CUSTOM_LABEL_LENGTH} and ${MAX_CUSTOM_SERVICE_LENGTH} characters.`,
      );
    }

    const existing = professional.customServices ?? [];
    const targetKey = customLabelKey(label);
    if (existing.some((item) => customLabelKey(item) === targetKey)) {
      professionalError(
        "DUPLICATE_CUSTOM_SERVICE",
        "This custom service is already on the Professional profile.",
      );
    }

    if (existing.length >= MAXIMUM_CUSTOM_SERVICES) {
      professionalError(
        "CUSTOM_SERVICE_LIMIT",
        "This Professional has reached the maximum number of custom services.",
      );
    }

    const next = [...existing, label];
    await ctx.db.patch("professionals", professional._id, {
      customServices: next,
      updatedAt: Date.now(),
    });
    return next;
  },
});

export const removeCustomService = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const existing = professional.customServices ?? [];
    const targetKey = customLabelKey(args.label);
    const next = existing.filter((item) => customLabelKey(item) !== targetKey);

    if (next.length !== existing.length) {
      await ctx.db.patch("professionals", professional._id, {
        customServices: next.length > 0 ? next : undefined,
        updatedAt: Date.now(),
      });
    }
    return next;
  },
});

export const addCustomLanguage = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const label = normalizeCustomLabel(args.label);
    if (
      label.length < MIN_CUSTOM_LABEL_LENGTH ||
      label.length > MAX_CUSTOM_LANGUAGE_LENGTH
    ) {
      professionalError(
        "INVALID_CUSTOM_LANGUAGE",
        `Custom language must contain between ${MIN_CUSTOM_LABEL_LENGTH} and ${MAX_CUSTOM_LANGUAGE_LENGTH} characters.`,
      );
    }

    const existing = professional.customLanguages ?? [];
    const targetKey = customLabelKey(label);
    if (existing.some((item) => customLabelKey(item) === targetKey)) {
      professionalError(
        "DUPLICATE_CUSTOM_LANGUAGE",
        "This custom language is already on the Professional profile.",
      );
    }

    if (existing.length >= MAXIMUM_CUSTOM_LANGUAGES) {
      professionalError(
        "CUSTOM_LANGUAGE_LIMIT",
        "This Professional has reached the maximum number of custom languages.",
      );
    }

    const next = [...existing, label];
    await ctx.db.patch("professionals", professional._id, {
      customLanguages: next,
      updatedAt: Date.now(),
    });
    return next;
  },
});

export const removeCustomLanguage = mutation({
  args: {
    professionalId: v.id("professionals"),
    label: v.string(),
  },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const { professional } = await requireProfessionalManageAccess(
      ctx,
      args.professionalId,
    );
    assertProfessionalMutable(professional);

    const existing = professional.customLanguages ?? [];
    const targetKey = customLabelKey(args.label);
    const next = existing.filter((item) => customLabelKey(item) !== targetKey);

    if (next.length !== existing.length) {
      await ctx.db.patch("professionals", professional._id, {
        customLanguages: next.length > 0 ? next : undefined,
        updatedAt: Date.now(),
      });
    }
    return next;
  },
});
