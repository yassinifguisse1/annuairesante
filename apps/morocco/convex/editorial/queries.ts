import { paginationOptsValidator, paginationResultValidator, type PaginationOptions } from "convex/server";
import { v } from "convex/values";
import { query, type QueryCtx } from "../_generated/server";
import { editorialError, projectPublicAuthor, projectPublicGuide, resolvePublicGuide } from "./helpers";
import { publicAuthorValidator, publicCategoryValidator, publicGuideValidator, publicLocaleArg } from "./publicValidators";

const roleArg = v.union(v.literal("pillar"), v.literal("cluster"), v.literal("standalone"));
const filters = {
  locale: publicLocaleArg, categorySlug: v.optional(v.string()), searchText: v.optional(v.string()),
  excludeFeatured: v.optional(v.boolean()), featuredOnly: v.optional(v.boolean()),
  role: v.optional(roleArg), indexableOnly: v.optional(v.boolean()), authorSlug: v.optional(v.string()),
  targetKey: v.optional(v.string()), pillarSlug: v.optional(v.string()),
  paginationOpts: paginationOptsValidator,
};
type Filters = {
  locale: "fr" | "ar" | "en"; categorySlug?: string; searchText?: string;
  excludeFeatured?: boolean; featuredOnly?: boolean; role?: "pillar" | "cluster" | "standalone";
  indexableOnly?: boolean; authorSlug?: string; targetKey?: string; pillarSlug?: string;
  paginationOpts: PaginationOptions;
};
function assertPage(opts: PaginationOptions) {
  if (!Number.isSafeInteger(opts.numItems) || opts.numItems < 1 || opts.numItems > 50) {
    editorialError("EDITORIAL_INVALID_PAGE_SIZE", "Editorial pages request between 1 and 50 candidates.");
  }
}
async function localeBySlug(ctx: QueryCtx, slug: string, locale: "fr" | "ar" | "en") {
  const content = await ctx.db.query("editorialContents").withIndex("by_slug", q => q.eq("stablePublicSlug", slug)).unique();
  if (!content) return null;
  return ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", q => q.eq("contentId", content._id).eq("locale", locale)).unique();
}
async function eligiblePage(ctx: QueryCtx, args: Filters) {
  assertPage(args.paginationOpts);
  const candidates = await ctx.db.query("editorialContentLocales")
    .withIndex("by_locale_status_and_published", q => q.eq("locale", args.locale).eq("status", "published"))
    .order("desc").paginate(args.paginationOpts);
  const requestedAuthor = args.authorSlug
    ? await ctx.db.query("editorialAuthors").withIndex("by_slug", q => q.eq("stablePublicSlug", args.authorSlug!)).unique()
    : null;
  const requestedAuthorLocale = requestedAuthor?.status === "public"
    ? await ctx.db.query("editorialAuthorLocales").withIndex("by_author_and_locale", q => q.eq("authorId", requestedAuthor._id).eq("locale", args.locale)).unique()
    : null;
  const search = args.searchText?.trim().toLocaleLowerCase(args.locale);
  const page: NonNullable<Awaited<ReturnType<typeof resolvePublicGuide>>>[] = [];
  for (const localized of candidates.page) {
    if (args.indexableOnly && localized.searchVisibility !== "index") continue;
    const resolved = await resolvePublicGuide(ctx, localized);
    if (!resolved) continue;
    const { content, category, categoryLocale } = resolved;
    if (args.categorySlug && category.stablePublicSlug !== args.categorySlug) continue;
    if (args.authorSlug) {
      if (!requestedAuthor || !requestedAuthorLocale) continue;
      const contribution = await ctx.db.query("editorialContributors")
        .withIndex("by_content_locale_author_and_role", q => q.eq("contentLocaleId", localized._id).eq("authorId", requestedAuthor._id).eq("role", "author")).unique();
      if (!contribution) continue;
    }
    if (args.role && content.role !== args.role) continue;
    if (args.excludeFeatured && content.featured) continue;
    if (args.featuredOnly && !content.featured) continue;
    if (search && !`${localized.title} ${localized.excerpt} ${categoryLocale.name}`.toLocaleLowerCase(args.locale).includes(search)) continue;
    if (args.targetKey) {
      const relation = await ctx.db.query("editorialEntityRelations").withIndex("by_content_and_target_key", q => q.eq("contentId", content._id).eq("targetKey", args.targetKey!)).unique();
      if (!relation) continue;
    }
    if (args.pillarSlug) {
      if (content.role !== "cluster" || !content.primaryPillarId) continue;
      const parent = await ctx.db.get(content.primaryPillarId);
      if (parent?.stablePublicSlug !== args.pillarSlug) continue;
    }
    page.push(resolved);
  }
  return { ...candidates, page };
}
async function projectedPage(ctx: QueryCtx, args: Filters) {
  const result = await eligiblePage(ctx, args);
  const projected = await Promise.all(result.page.map(item => projectPublicGuide(ctx, item.localeRecord, item)));
  return { ...result, page: projected.filter(item => item !== null) };
}
export const getPublishedGuideBySlug = query({
  args: { slug: v.string(), locale: publicLocaleArg }, returns: v.union(v.null(), publicGuideValidator),
  handler: async (ctx, args) => { const localized = await localeBySlug(ctx, args.slug, args.locale); return localized ? projectPublicGuide(ctx, localized) : null; },
});
export const listPublishedGuides = query({ args: filters, returns: paginationResultValidator(publicGuideValidator), handler: projectedPage });
// Slim traversal for exact totals/sitemap checks; no body/source/link DTO projection.
export const listPublishedGuideSlugs = query({
  args: filters, returns: paginationResultValidator(v.string()),
  handler: async (ctx, args) => { const result = await eligiblePage(ctx, args); return { ...result, page: result.page.map(item => item.content.stablePublicSlug) }; },
});
export const listPublishedGuideLocales = query({
  args: { slug: v.string() }, returns: v.array(publicLocaleArg),
  handler: async (ctx, args) => {
    const locales = await Promise.all((["fr", "ar", "en"] as const).map(async locale => {
      const localized = await localeBySlug(ctx, args.slug, locale);
      return localized && await resolvePublicGuide(ctx, localized) ? locale : null;
    }));
    return locales.filter(locale => locale !== null);
  },
});
export const listPublishedPillars = query({
  args: { locale: publicLocaleArg, paginationOpts: paginationOptsValidator }, returns: paginationResultValidator(publicGuideValidator),
  handler: (ctx, args) => projectedPage(ctx, { ...args, role: "pillar" }),
});
export const listPublishedClustersForPillar = query({
  args: { pillarSlug: v.string(), locale: publicLocaleArg, paginationOpts: paginationOptsValidator }, returns: paginationResultValidator(publicGuideValidator),
  handler: (ctx, args) => projectedPage(ctx, args),
});
export const getPublishedAuthorBySlug = query({
  args: { slug: v.string(), locale: publicLocaleArg }, returns: v.union(v.null(), publicAuthorValidator),
  handler: async (ctx, args) => { const author = await ctx.db.query("editorialAuthors").withIndex("by_slug", q => q.eq("stablePublicSlug", args.slug)).unique(); return author ? projectPublicAuthor(ctx, author, args.locale) : null; },
});
// Author page locales are computed by the adapter through bounded eligible Guide pages.
export const listPublishedGuidesByAuthor = query({
  args: { authorSlug: v.string(), locale: publicLocaleArg, paginationOpts: paginationOptsValidator }, returns: paginationResultValidator(publicGuideValidator),
  handler: (ctx, args) => projectedPage(ctx, args),
});
// Author sitemap traversal includes every author contribution, not only the
// first Author displayed by the legacy Guide DTO. Each call paginates one index.
export const listPublicAuthorSlugs = query({
  args: { locale: publicLocaleArg, paginationOpts: paginationOptsValidator }, returns: paginationResultValidator(v.string()),
  handler: async (ctx, args) => {
    assertPage(args.paginationOpts);
    const result = await ctx.db.query("editorialAuthors").withIndex("by_status", q => q.eq("status", "public")).paginate(args.paginationOpts);
    const page: string[] = [];
    for (const author of result.page) {
      const localized = await ctx.db.query("editorialAuthorLocales").withIndex("by_author_and_locale", q => q.eq("authorId", author._id).eq("locale", args.locale)).unique();
      if (localized) page.push(author.stablePublicSlug);
    }
    return { ...result, page };
  },
});
export const listPublishedGuideSlugsByAuthor = query({
  args: { authorSlug: v.string(), locale: publicLocaleArg, indexableOnly: v.optional(v.boolean()), paginationOpts: paginationOptsValidator }, returns: paginationResultValidator(v.string()),
  handler: async (ctx, args) => {
    assertPage(args.paginationOpts);
    const author = await ctx.db.query("editorialAuthors").withIndex("by_slug", q => q.eq("stablePublicSlug", args.authorSlug)).unique();
    if (!author || author.status !== "public") return { page: [], isDone: true, continueCursor: "" };
    const profile = await ctx.db.query("editorialAuthorLocales").withIndex("by_author_and_locale", q => q.eq("authorId", author._id).eq("locale", args.locale)).unique();
    if (!profile) return { page: [], isDone: true, continueCursor: "" };
    const result = await ctx.db.query("editorialContributors").withIndex("by_author", q => q.eq("authorId", author._id)).paginate(args.paginationOpts);
    const page: string[] = [];
    for (const contributor of result.page) {
      if (contributor.role !== "author") continue;
      const localized = await ctx.db.get(contributor.contentLocaleId);
      if (!localized || localized.locale !== args.locale || (args.indexableOnly && localized.searchVisibility !== "index")) continue;
      const guide = await resolvePublicGuide(ctx, localized);
      if (guide) page.push(guide.content.stablePublicSlug);
    }
    return { ...result, page };
  },
});
export const listRelatedPublishedGuides = query({
  args: { slug: v.string(), locale: publicLocaleArg, paginationOpts: paginationOptsValidator }, returns: paginationResultValidator(publicGuideValidator),
  handler: async (ctx, args) => {
    assertPage(args.paginationOpts);
    const content = await ctx.db.query("editorialContents").withIndex("by_slug", q => q.eq("stablePublicSlug", args.slug)).unique();
    if (!content) return { page: [], isDone: true, continueCursor: "" };
    const result = await ctx.db.query("editorialRelatedContents").withIndex("by_content_and_sort_order", q => q.eq("contentId", content._id)).paginate(args.paginationOpts);
    const page = [];
    for (const edge of result.page) {
      const localized = await ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", q => q.eq("contentId", edge.relatedContentId).eq("locale", args.locale)).unique();
      const guide = localized ? await projectPublicGuide(ctx, localized) : null;
      if (guide) page.push(guide);
    }
    return { ...result, page };
  },
});
export const listPublishedGuidesForEntity = query({
  args: { targetKey: v.string(), locale: publicLocaleArg, paginationOpts: paginationOptsValidator }, returns: paginationResultValidator(publicGuideValidator),
  handler: async (ctx, args) => {
    assertPage(args.paginationOpts);
    const result = await ctx.db.query("editorialEntityRelations")
      .withIndex("by_target_key", q => q.eq("targetKey", args.targetKey)).paginate(args.paginationOpts);
    const page = [];
    for (const relation of result.page) {
      const localized = await ctx.db.query("editorialContentLocales")
        .withIndex("by_content_and_locale", q => q.eq("contentId", relation.contentId).eq("locale", args.locale)).unique();
      const guide = localized ? await projectPublicGuide(ctx, localized) : null;
      if (guide) page.push(guide);
    }
    return { ...result, page };
  },
});
export const listEditorialCategories = query({
  args: { locale: publicLocaleArg }, returns: v.array(publicCategoryValidator),
  handler: async (ctx, args) => {
    const categories = await ctx.db.query("editorialCategories").withIndex("by_status_and_sort_order", q => q.eq("status", "active")).take(64);
    const copies = await Promise.all(categories.map(async category => {
      const copy = await ctx.db.query("editorialCategoryLocales").withIndex("by_category_and_locale", q => q.eq("categoryId", category._id).eq("locale", args.locale)).unique();
      return copy ? { id: category.stablePublicSlug, slug: category.stablePublicSlug, name: copy.name } : null;
    }));
    return copies.filter(item => item !== null);
  },
});
