import { v } from "convex/values";

import { query, type QueryCtx } from "../_generated/server";
import {
  MAX_ENTITY_GUIDES,
  MAX_PUBLIC_GUIDES,
  MAX_RELATED_GUIDES,
  projectPublicAuthor,
  projectPublicGuide,
} from "./helpers";
import {
  publicAuthorValidator,
  publicCategoryValidator,
  publicGuideValidator,
  publicLocaleArg,
} from "./publicValidators";

const roleArg = v.union(
  v.literal("pillar"),
  v.literal("cluster"),
  v.literal("standalone"),
);

async function publishedLocaleBySlug(
  ctx: QueryCtx,
  slug: string,
  locale: "fr" | "ar" | "en",
) {
  const content = await ctx.db
    .query("editorialContents")
    .withIndex("by_slug", (q) => q.eq("stablePublicSlug", slug))
    .unique();
  if (!content) return null;
  const localized = await ctx.db
    .query("editorialContentLocales")
    .withIndex("by_content_and_locale", (q) =>
      q.eq("contentId", content._id).eq("locale", locale),
    )
    .unique();
  return localized?.status === "published" ? localized : null;
}

export const getPublishedGuideBySlug = query({
  args: { slug: v.string(), locale: publicLocaleArg },
  returns: v.union(v.null(), publicGuideValidator),
  handler: async (ctx, args) => {
    const localized = await publishedLocaleBySlug(ctx, args.slug, args.locale);
    return localized ? await projectPublicGuide(ctx, localized) : null;
  },
});

export const listPublishedGuides = query({
  args: {
    locale: publicLocaleArg,
    categorySlug: v.optional(v.string()),
    searchText: v.optional(v.string()),
    excludeFeatured: v.optional(v.boolean()),
    offset: v.optional(v.number()),
    limit: v.optional(v.number()),
    role: v.optional(roleArg),
    indexableOnly: v.optional(v.boolean()),
  },
  returns: v.object({
    items: v.array(publicGuideValidator),
    total: v.number(),
    hasMore: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const candidates = await ctx.db
      .query("editorialContentLocales")
      .withIndex("by_locale_status_and_published", (q) =>
        q.eq("locale", args.locale).eq("status", "published"),
      )
      .order("desc")
      .take(MAX_PUBLIC_GUIDES);
    const projected = (
      await Promise.all(candidates.map((item) => projectPublicGuide(ctx, item)))
    ).filter((item) => item !== null);
    const normalizedSearch = args.searchText?.trim().toLocaleLowerCase(args.locale);
    const filtered = projected.filter((item) => {
      if (args.categorySlug && item.category.slug !== args.categorySlug) return false;
      if (args.excludeFeatured && item.featured) return false;
      if (args.role && item.role !== args.role) return false;
      if (args.indexableOnly && item.searchVisibility !== "index") return false;
      if (
        normalizedSearch &&
        !`${item.title} ${item.excerpt} ${item.category.name}`
          .toLocaleLowerCase(args.locale)
          .includes(normalizedSearch)
      ) {
        return false;
      }
      return true;
    });
    const offset = Math.max(0, Math.floor(args.offset ?? 0));
    const limit = Math.min(50, Math.max(1, Math.floor(args.limit ?? 12)));
    return {
      items: filtered.slice(offset, offset + limit),
      total: filtered.length,
      hasMore: offset + limit < filtered.length,
    };
  },
});

export const listPublishedGuideLocales = query({
  args: { slug: v.string() },
  returns: v.array(publicLocaleArg),
  handler: async (ctx, args) => {
    const content = await ctx.db
      .query("editorialContents")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", args.slug))
      .unique();
    if (!content) return [];
    const locales = await Promise.all(
      (["fr", "ar", "en"] as const).map(async (locale) => {
        const record = await ctx.db
          .query("editorialContentLocales")
          .withIndex("by_content_and_locale", (q) =>
            q.eq("contentId", content._id).eq("locale", locale),
          )
          .unique();
        return record?.status === "published" ? locale : null;
      }),
    );
    return locales.filter((locale) => locale !== null);
  },
});

export const listPublishedPillars = query({
  args: { locale: publicLocaleArg, limit: v.optional(v.number()) },
  returns: v.array(publicGuideValidator),
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("editorialContents")
      .withIndex("by_role", (q) => q.eq("role", "pillar"))
      .take(Math.min(50, Math.max(1, args.limit ?? 12)));
    const guides = await Promise.all(
      result.map(async (content) => {
        const localized = await ctx.db
          .query("editorialContentLocales")
          .withIndex("by_content_and_locale", (q) =>
            q.eq("contentId", content._id).eq("locale", args.locale),
          )
          .unique();
        return localized ? projectPublicGuide(ctx, localized) : null;
      }),
    );
    return guides.filter((item) => item !== null);
  },
});

export const listPublishedClustersForPillar = query({
  args: { pillarSlug: v.string(), locale: publicLocaleArg, limit: v.optional(v.number()) },
  returns: v.array(publicGuideValidator),
  handler: async (ctx, args) => {
    const pillar = await ctx.db
      .query("editorialContents")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", args.pillarSlug))
      .unique();
    if (!pillar || pillar.role !== "pillar") return [];
    const children = await ctx.db
      .query("editorialContents")
      .withIndex("by_primary_pillar", (q) => q.eq("primaryPillarId", pillar._id))
      .take(Math.min(50, Math.max(1, args.limit ?? 24)));
    const guides = await Promise.all(
      children.map(async (content) => {
        const localized = await ctx.db
          .query("editorialContentLocales")
          .withIndex("by_content_and_locale", (q) =>
            q.eq("contentId", content._id).eq("locale", args.locale),
          )
          .unique();
        return localized ? projectPublicGuide(ctx, localized) : null;
      }),
    );
    return guides.filter((item) => item !== null);
  },
});

export const getPublishedAuthorBySlug = query({
  args: { slug: v.string(), locale: publicLocaleArg },
  returns: v.union(v.null(), publicAuthorValidator),
  handler: async (ctx, args) => {
    const author = await ctx.db
      .query("editorialAuthors")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", args.slug))
      .unique();
    return author ? projectPublicAuthor(ctx, author, args.locale) : null;
  },
});

export const listPublishedAuthorLocales = query({
  args: { slug: v.string() },
  returns: v.array(publicLocaleArg),
  handler: async (ctx, args) => {
    const author = await ctx.db
      .query("editorialAuthors")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", args.slug))
      .unique();
    if (!author || author.status !== "public") return [];
    const contributions = await ctx.db
      .query("editorialContributors")
      .withIndex("by_author", (q) => q.eq("authorId", author._id))
      .take(MAX_PUBLIC_GUIDES);
    const available = new Set<"fr" | "ar" | "en">();
    for (const contribution of contributions) {
      if (contribution.role !== "author") continue;
      const localized = await ctx.db.get(contribution.contentLocaleId);
      if (localized?.status === "published") available.add(localized.locale);
    }
    const profileLocales = await Promise.all(
      (["fr", "ar", "en"] as const).map(async (locale) => ({
        locale,
        profile: await ctx.db
          .query("editorialAuthorLocales")
          .withIndex("by_author_and_locale", (q) =>
            q.eq("authorId", author._id).eq("locale", locale),
          )
          .unique(),
      })),
    );
    return profileLocales
      .filter(({ locale, profile }) => profile !== null && available.has(locale))
      .map(({ locale }) => locale);
  },
});

export const listPublishedGuidesByAuthor = query({
  args: { authorSlug: v.string(), locale: publicLocaleArg, limit: v.optional(v.number()) },
  returns: v.array(publicGuideValidator),
  handler: async (ctx, args) => {
    const author = await ctx.db
      .query("editorialAuthors")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", args.authorSlug))
      .unique();
    if (!author || author.status !== "public") return [];
    const contributions = await ctx.db
      .query("editorialContributors")
      .withIndex("by_author", (q) => q.eq("authorId", author._id))
      .take(MAX_PUBLIC_GUIDES);
    const guides = await Promise.all(
      contributions
        .filter((item) => item.role === "author")
        .map(async (item) => {
          const localized = await ctx.db.get(item.contentLocaleId);
          return localized && localized.locale === args.locale
            ? projectPublicGuide(ctx, localized)
            : null;
        }),
    );
    return guides
      .filter((item) => item !== null)
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
      .slice(0, Math.min(50, Math.max(1, args.limit ?? 24)));
  },
});

export const listRelatedPublishedGuides = query({
  args: { slug: v.string(), locale: publicLocaleArg, limit: v.optional(v.number()) },
  returns: v.array(publicGuideValidator),
  handler: async (ctx, args) => {
    const content = await ctx.db
      .query("editorialContents")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", args.slug))
      .unique();
    if (!content) return [];
    const edges = await ctx.db
      .query("editorialRelatedContents")
      .withIndex("by_content_and_sort_order", (q) => q.eq("contentId", content._id))
      .take(MAX_RELATED_GUIDES);
    const guides = await Promise.all(
      edges.map(async (edge) => {
        const localized = await ctx.db
          .query("editorialContentLocales")
          .withIndex("by_content_and_locale", (q) =>
            q.eq("contentId", edge.relatedContentId).eq("locale", args.locale),
          )
          .unique();
        return localized ? projectPublicGuide(ctx, localized) : null;
      }),
    );
    return guides
      .filter((item) => item !== null)
      .slice(0, Math.min(MAX_RELATED_GUIDES, Math.max(1, args.limit ?? 3)));
  },
});

export const listPublishedGuidesForEntity = query({
  args: {
    targetKey: v.string(),
    locale: publicLocaleArg,
    limit: v.optional(v.number()),
  },
  returns: v.array(publicGuideValidator),
  handler: async (ctx, args) => {
    const relations = await ctx.db
      .query("editorialEntityRelations")
      .withIndex("by_target_key", (q) => q.eq("targetKey", args.targetKey))
      .take(MAX_ENTITY_GUIDES);
    const guides = await Promise.all(
      relations.map(async (relation) => {
        const localized = await ctx.db
          .query("editorialContentLocales")
          .withIndex("by_content_and_locale", (q) =>
            q.eq("contentId", relation.contentId).eq("locale", args.locale),
          )
          .unique();
        return localized ? projectPublicGuide(ctx, localized) : null;
      }),
    );
    return guides
      .filter((item) => item !== null)
      .slice(0, Math.min(MAX_ENTITY_GUIDES, Math.max(1, args.limit ?? 6)));
  },
});

export const listEditorialCategories = query({
  args: { locale: publicLocaleArg },
  returns: v.array(publicCategoryValidator),
  handler: async (ctx, args) => {
    const categories = await ctx.db
      .query("editorialCategories")
      .withIndex("by_status_and_sort_order", (q) => q.eq("status", "active"))
      .take(64);
    const localized = await Promise.all(
      categories.map(async (category) => {
        const copy = await ctx.db
          .query("editorialCategoryLocales")
          .withIndex("by_category_and_locale", (q) =>
            q.eq("categoryId", category._id).eq("locale", args.locale),
          )
          .unique();
        return copy
          ? { id: category.stablePublicSlug, slug: category.stablePublicSlug, name: copy.name }
          : null;
      }),
    );
    return localized.filter((item) => item !== null);
  },
});
