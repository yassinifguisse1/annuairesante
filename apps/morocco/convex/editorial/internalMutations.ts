import { v } from "convex/values";

import { internalMutation } from "../_generated/server";
import {
  assertPrimaryPillar,
  assertSafeHttpUrl,
  editorialError,
} from "./helpers";
import {
  editorialBodyBlockValidator,
  editorialContributorRoleValidator,
  editorialEntityTypeValidator,
  editorialLocaleStatusValidator,
  editorialLocaleValidator,
  editorialRelationTypeValidator,
  editorialRoleValidator,
  editorialSearchVisibilityValidator,
} from "./validators";

function assertSlug(slug: string): void {
  if (
    slug.length > 120 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    editorialError("EDITORIAL_INVALID_SLUG", "The stable Public Slug is invalid.");
  }
}

function assertLocalizedPayload(args: {
  title: string;
  excerpt: string;
  introduction: string;
  seoTitle: string;
  seoDescription: string;
  body: unknown[];
  readingTimeMinutes: number;
}): void {
  if (!args.title.trim() || args.title.length > 240) {
    editorialError("EDITORIAL_INVALID_TITLE", "Title is required and must be at most 240 characters.");
  }
  if (args.excerpt.length > 600 || args.introduction.length > 4_000) {
    editorialError("EDITORIAL_COPY_TOO_LARGE", "Editorial summary fields exceed their limits.");
  }
  if (args.seoTitle.length > 240 || args.seoDescription.length > 500) {
    editorialError("EDITORIAL_SEO_TOO_LARGE", "SEO fields exceed their limits.");
  }
  if (args.body.length > 500 || args.readingTimeMinutes < 0 || args.readingTimeMinutes > 600) {
    editorialError("EDITORIAL_BODY_TOO_LARGE", "Editorial body or reading time exceeds its limit.");
  }
}

export const createContent = internalMutation({
  args: {
    stablePublicSlug: v.string(),
    role: editorialRoleValidator,
    primaryPillarId: v.optional(v.id("editorialContents")),
    categoryId: v.id("editorialCategories"),
    featured: v.boolean(),
  },
  returns: v.id("editorialContents"),
  handler: async (ctx, args) => {
    assertSlug(args.stablePublicSlug);
    const duplicate = await ctx.db
      .query("editorialContents")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", args.stablePublicSlug))
      .unique();
    if (duplicate) editorialError("EDITORIAL_DUPLICATE_SLUG", "Stable Public Slug already exists.");
    if (!(await ctx.db.get(args.categoryId))) {
      editorialError("EDITORIAL_INVALID_CATEGORY", "Editorial Category does not exist.");
    }
    await assertPrimaryPillar(ctx, args);
    const now = Date.now();
    return await ctx.db.insert("editorialContents", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const createContentLocale = internalMutation({
  args: {
    contentId: v.id("editorialContents"),
    locale: editorialLocaleValidator,
    status: editorialLocaleStatusValidator,
    searchVisibility: editorialSearchVisibilityValidator,
    title: v.string(),
    excerpt: v.string(),
    introduction: v.string(),
    body: v.array(editorialBodyBlockValidator),
    imageSrc: v.string(),
    imageAlt: v.string(),
    seoTitle: v.string(),
    seoDescription: v.string(),
    readingTimeMinutes: v.number(),
    relationLabels: v.array(v.object({ relationKey: v.string(), label: v.string() })),
    publishedAt: v.optional(v.number()),
    contentUpdatedAt: v.number(),
    editorialReviewedAt: v.optional(v.number()),
  },
  returns: v.id("editorialContentLocales"),
  handler: async (ctx, args) => {
    if (!(await ctx.db.get(args.contentId))) {
      editorialError("EDITORIAL_INVALID_CONTENT", "Editorial Content does not exist.");
    }
    const duplicate = await ctx.db
      .query("editorialContentLocales")
      .withIndex("by_content_and_locale", (q) =>
        q.eq("contentId", args.contentId).eq("locale", args.locale),
      )
      .unique();
    if (duplicate) editorialError("EDITORIAL_DUPLICATE_LOCALE", "Localized content already exists.");
    if (args.status === "published" && args.publishedAt === undefined) {
      editorialError("EDITORIAL_PUBLISHED_AT_REQUIRED", "Published content requires publishedAt.");
    }
    assertLocalizedPayload(args);
    const now = Date.now();
    return await ctx.db.insert("editorialContentLocales", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const addContributor = internalMutation({
  args: {
    contentLocaleId: v.id("editorialContentLocales"),
    authorId: v.id("editorialAuthors"),
    role: editorialContributorRoleValidator,
  },
  returns: v.id("editorialContributors"),
  handler: async (ctx, args) => {
    if (!(await ctx.db.get(args.contentLocaleId)) || !(await ctx.db.get(args.authorId))) {
      editorialError("EDITORIAL_INVALID_CONTRIBUTOR", "Localized content or Author does not exist.");
    }
    const duplicate = await ctx.db
      .query("editorialContributors")
      .withIndex("by_content_locale_author_and_role", (q) =>
        q
          .eq("contentLocaleId", args.contentLocaleId)
          .eq("authorId", args.authorId)
          .eq("role", args.role),
      )
      .unique();
    if (duplicate) editorialError("EDITORIAL_DUPLICATE_CONTRIBUTOR", "Contributor already exists.");
    return await ctx.db.insert("editorialContributors", { ...args, createdAt: Date.now() });
  },
});

export const addSource = internalMutation({
  args: {
    contentLocaleId: v.id("editorialContentLocales"),
    title: v.string(),
    publisher: v.string(),
    url: v.string(),
    publicationDate: v.optional(v.string()),
    accessedAt: v.optional(v.number()),
    sortOrder: v.number(),
  },
  returns: v.id("editorialSources"),
  handler: async (ctx, args) => {
    if (!(await ctx.db.get(args.contentLocaleId))) {
      editorialError("EDITORIAL_INVALID_CONTENT_LOCALE", "Localized content does not exist.");
    }
    const now = Date.now();
    return await ctx.db.insert("editorialSources", {
      ...args,
      url: assertSafeHttpUrl(args.url),
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const addEntityRelation = internalMutation({
  args: {
    contentId: v.id("editorialContents"),
    relationType: editorialRelationTypeValidator,
    targetType: editorialEntityTypeValidator,
    targetId: v.string(),
  },
  returns: v.id("editorialEntityRelations"),
  handler: async (ctx, args) => {
    if (!(await ctx.db.get(args.contentId))) {
      editorialError("EDITORIAL_INVALID_CONTENT", "Editorial Content does not exist.");
    }
    const tableByType = {
      profession: "professions",
      specialty: "specialties",
      service_category: "serviceCategories",
      service: "services",
      company_category: "companyCategories",
      equipment_category: "equipmentCategories",
      equipment_type: "equipmentTypes",
      region: "regions",
      province_prefecture: "provincesPrefectures",
      city: "cities",
    } as const;
    const table = tableByType[args.targetType];
    const targetId = ctx.db.normalizeId(table, args.targetId);
    if (!targetId) editorialError("EDITORIAL_INVALID_TARGET", "Relationship target ID has the wrong type.");
    const target = await ctx.db.get(targetId);
    if (!target || !("slug" in target)) {
      editorialError("EDITORIAL_INVALID_TARGET", "Relationship target does not exist.");
    }
    const targetKey = `${args.targetType}:${target.slug}`;
    if (args.relationType === "primary") {
      const primary = await ctx.db
        .query("editorialEntityRelations")
        .withIndex("by_content_and_relation_type", (q) =>
          q.eq("contentId", args.contentId).eq("relationType", "primary"),
        )
        .first();
      if (primary) {
        editorialError("EDITORIAL_PRIMARY_RELATION_EXISTS", "Editorial Content already has a primary semantic relation.");
      }
    }
    const duplicate = await ctx.db
      .query("editorialEntityRelations")
      .withIndex("by_content_and_target_key", (q) =>
        q.eq("contentId", args.contentId).eq("targetKey", targetKey),
      )
      .unique();
    if (duplicate) editorialError("EDITORIAL_DUPLICATE_RELATION", "Relationship already exists.");
    return await ctx.db.insert("editorialEntityRelations", {
      contentId: args.contentId,
      relationType: args.relationType,
      targetType: args.targetType,
      targetId,
      targetKey,
      createdAt: Date.now(),
    });
  },
});
