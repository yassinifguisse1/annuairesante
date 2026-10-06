import { fetchQuery } from "convex/nextjs";
import type { FunctionArgs } from "convex/server";
import { cache } from "react";
import { api } from "@/convex/_generated/api";
import type { GuidesQuery, GuidesQueryResult, LocalizedEditorialAuthor, LocalizedEditorialCategory, LocalizedGuideArticle } from "@/domain/editorial";
import type { AppLocale } from "@/i18n/locales";

type GuideFilters = Omit<FunctionArgs<typeof api.editorial.queries.listPublishedGuides>, "paginationOpts">;
// The next position is a native database cursor. The ordinal only reconstructs
// backward navigation during the complete count traversal; it never skips rows.
type CursorState = { cursor: string | null; page: number };
function decodeCursor(value: string | undefined): CursorState {
  if (value) {
    try {
      const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
      if (parsed && typeof parsed === "object" && "cursor" in parsed && "page" in parsed &&
          (parsed.cursor === null || typeof parsed.cursor === "string") &&
          typeof parsed.page === "number" && Number.isSafeInteger(parsed.page) && parsed.page >= 0) {
        return { cursor: parsed.cursor, page: parsed.page };
      }
    } catch { /* Invalid cursors restart from the first page. */ }
  }
  return { cursor: null, page: 0 };
}
function encodeCursor(state: CursorState) { return Buffer.from(JSON.stringify(state), "utf8").toString("base64url"); }
type Page<T> = { page: T[]; isDone: boolean; continueCursor: string };
async function readPages<T>(fetchPage: (cursor: string | null, numItems: number) => Promise<Page<T>>, limit = Infinity, start: string | null = null) {
  const items: T[] = [];
  let cursor = start;
  let isDone = false;
  while (!isDone && items.length < limit) {
    const page = await fetchPage(cursor, Math.min(50, limit - items.length));
    items.push(...page.page);
    isDone = page.isDone;
    if (!isDone && page.continueCursor === cursor) throw new Error("Editorial pagination did not advance.");
    cursor = page.continueCursor;
  }
  return { items, cursor, isDone };
}
function fetchGuidesPage(filters: GuideFilters, cursor: string | null, numItems: number) {
  return fetchQuery(api.editorial.queries.listPublishedGuides, { ...filters, paginationOpts: { cursor, numItems, maximumRowsRead: 50, maximumBytesRead: 2 * 1024 * 1024 } });
}
export const getPublishedGuide = cache(async (slug: string, locale: AppLocale) => fetchQuery(api.editorial.queries.getPublishedGuideBySlug, { slug, locale }));
export async function getPublishedArticleBySlug(slug: string, locale: AppLocale): Promise<LocalizedGuideArticle | undefined> { return await getPublishedGuide(slug, locale) ?? undefined; }
export const listArticleLocales = cache(async (slug: string): Promise<AppLocale[]> => fetchQuery(api.editorial.queries.listPublishedGuideLocales, { slug }));
export async function queryPublishedGuides(input: GuidesQuery): Promise<GuidesQueryResult> {
  const state = decodeCursor(input.cursor);
  const filters: GuideFilters = { locale: input.locale,
    ...(input.category ? { categorySlug: input.category } : {}), ...(input.query ? { searchText: input.query } : {}),
    ...(input.excludeFeatured !== undefined ? { excludeFeatured: input.excludeFeatured } : {}) };
  const result = await readPages((cursor, count) => fetchGuidesPage(filters, cursor, count), input.limit, state.cursor);
  // Count lightweight eligible rows completely and reconstruct the previous
  // page position without embedding an ever-growing cursor history in URLs.
  let total = 0;
  let countCursor: string | null = null;
  let previousPosition: string | null = null;
  let groupSize = 0;
  let group = 0;
  let done = false;
  while (!done) {
    if (groupSize === 0 && group === state.page - 1) previousPosition = countCursor;
    const counted: Page<string> = await fetchQuery(api.editorial.queries.listPublishedGuideSlugs, {
      ...filters, paginationOpts: { cursor: countCursor, numItems: Math.min(50, input.limit - groupSize), maximumRowsRead: 50, maximumBytesRead: 2 * 1024 * 1024 },
    });
    total += counted.page.length;
    groupSize += counted.page.length;
    done = counted.isDone;
    if (!done && counted.continueCursor === countCursor) throw new Error("Editorial pagination did not advance.");
    countCursor = counted.continueCursor;
    if (groupSize === input.limit) { group++; groupSize = 0; }
  }
  // Empty filtered candidate pages still advance. Verify that Next has an eligible result.
  const next = result.isDone ? null : await readPages((cursor, count) => fetchGuidesPage(filters, cursor, count), 1, result.cursor);
  const hasNext = Boolean(next?.items.length);
  return { items: result.items, total, pageInfo: {
    cursor: state.cursor ? encodeCursor(state) : null,
    nextCursor: hasNext ? encodeCursor({ cursor: result.cursor, page: state.page + 1 }) : null,
    previousCursor: state.page > 0 ? encodeCursor({ cursor: previousPosition, page: state.page - 1 }) : null,
    hasNextPage: hasNext, hasPreviousPage: state.page > 0 } };

}
export async function listPublishedArticles(locale: AppLocale, options: { indexableOnly?: boolean } = {}): Promise<LocalizedGuideArticle[]> {
  return (await readPages((cursor, count) => fetchGuidesPage({ locale, ...(options.indexableOnly ? { indexableOnly: true } : {}) }, cursor, count))).items;
}
export async function getFeaturedArticle(locale: AppLocale): Promise<LocalizedGuideArticle | undefined> {
  return (await readPages((cursor, count) => fetchGuidesPage({ locale, featuredOnly: true }, cursor, count), 1)).items[0];
}
export async function listLocalizedCategories(locale: AppLocale): Promise<LocalizedEditorialCategory[]> { return fetchQuery(api.editorial.queries.listEditorialCategories, { locale }); }
export async function getAuthorBySlug(slug: string, locale: AppLocale): Promise<LocalizedEditorialAuthor | undefined> { return await fetchQuery(api.editorial.queries.getPublishedAuthorBySlug, { slug, locale }) ?? undefined; }
export const getAuthorById = getAuthorBySlug;
export async function listPublishedArticlesByAuthor(authorSlug: string, locale: AppLocale): Promise<LocalizedGuideArticle[]> {
  return (await readPages((cursor, numItems) => fetchQuery(api.editorial.queries.listPublishedGuidesByAuthor, { authorSlug, locale, paginationOpts: { cursor, numItems, maximumRowsRead: 50, maximumBytesRead: 2 * 1024 * 1024 } }))).items;
}
export async function listIndexableAuthors(locale: AppLocale): Promise<LocalizedEditorialAuthor[]> {
  const candidates = await readPages((cursor, numItems) => fetchQuery(api.editorial.queries.listPublicAuthorSlugs, { locale, paginationOpts: { cursor, numItems, maximumRowsRead: 50, maximumBytesRead: 2 * 1024 * 1024 } }));
  const authors: LocalizedEditorialAuthor[] = [];
  for (const authorSlug of candidates.items) {
    const eligible = await readPages((cursor, numItems) => fetchQuery(api.editorial.queries.listPublishedGuideSlugsByAuthor, { authorSlug, locale, indexableOnly: true, paginationOpts: { cursor, numItems, maximumRowsRead: 50, maximumBytesRead: 2 * 1024 * 1024 } }), 1);
    if (!eligible.items.length) continue;
    const author = await getAuthorBySlug(authorSlug, locale);
    if (author) authors.push(author);
  }
  return authors;
}
export async function listRelatedArticles(article: LocalizedGuideArticle, locale: AppLocale): Promise<LocalizedGuideArticle[]> {
  return (await readPages((cursor, numItems) => fetchQuery(api.editorial.queries.listRelatedPublishedGuides, { slug: article.slug, locale, paginationOpts: { cursor, numItems, maximumRowsRead: 50, maximumBytesRead: 2 * 1024 * 1024 } }), 3)).items;
}
export const listAuthorLocales = cache(async (slug: string): Promise<AppLocale[]> => {
  const locales = await Promise.all((["fr", "ar", "en"] as const).map(async locale => {
    const result = await readPages((cursor, count) => fetchQuery(api.editorial.queries.listPublishedGuideSlugsByAuthor, { locale, authorSlug: slug, paginationOpts: { cursor, numItems: count, maximumRowsRead: 50, maximumBytesRead: 2 * 1024 * 1024 } }), 1);
    return result.items.length ? locale : null;
  }));
  return locales.filter(locale => locale !== null);
});
