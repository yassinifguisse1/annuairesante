import { fetchQuery } from "convex/nextjs";
import { cache } from "react";

import { api } from "@/convex/_generated/api";
import type {
  GuidesQuery,
  GuidesQueryResult,
  LocalizedEditorialAuthor,
  LocalizedEditorialCategory,
  LocalizedGuideArticle,
} from "@/domain/editorial";
import type { AppLocale } from "@/i18n/locales";

function decodeCursor(cursor: string | undefined): number {
  if (!cursor) return 0;
  try {
    const value = Number.parseInt(Buffer.from(cursor, "base64url").toString("utf8"), 10);
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

function encodeCursor(offset: number): string {
  return Buffer.from(String(offset), "utf8").toString("base64url");
}

function asGuide(value: Awaited<ReturnType<typeof getPublishedGuide>>): LocalizedGuideArticle | undefined {
  return value ?? undefined;
}

export const getPublishedGuide = cache(
  async (slug: string, locale: AppLocale) =>
    await fetchQuery(api.editorial.queries.getPublishedGuideBySlug, { slug, locale }),
);

export async function getPublishedArticleBySlug(
  slug: string,
  locale: AppLocale,
): Promise<LocalizedGuideArticle | undefined> {
  return asGuide(await getPublishedGuide(slug, locale));
}

export const listArticleLocales = cache(
  async (slug: string): Promise<AppLocale[]> =>
    await fetchQuery(api.editorial.queries.listPublishedGuideLocales, { slug }),
);

export async function queryPublishedGuides(
  input: GuidesQuery,
): Promise<GuidesQueryResult> {
  const offset = decodeCursor(input.cursor);
  const result = await fetchQuery(api.editorial.queries.listPublishedGuides, {
    locale: input.locale,
    offset,
    limit: input.limit,
    ...(input.category ? { categorySlug: input.category } : {}),
    ...(input.query ? { searchText: input.query } : {}),
    ...(input.excludeFeatured !== undefined
      ? { excludeFeatured: input.excludeFeatured }
      : {}),
  });
  const nextOffset = offset + result.items.length;
  const previousOffset = Math.max(0, offset - input.limit);
  return {
    items: result.items,
    total: result.total,
    pageInfo: {
      cursor: offset > 0 ? encodeCursor(offset) : null,
      nextCursor: result.hasMore ? encodeCursor(nextOffset) : null,
      previousCursor: offset > 0 ? encodeCursor(previousOffset) : null,
      hasNextPage: result.hasMore,
      hasPreviousPage: offset > 0,
    },
  };
}

export async function listPublishedArticles(
  locale: AppLocale,
  options: { indexableOnly?: boolean } = {},
): Promise<LocalizedGuideArticle[]> {
  const result = await fetchQuery(api.editorial.queries.listPublishedGuides, {
    locale,
    limit: 50,
    ...(options.indexableOnly ? { indexableOnly: true } : {}),
  });
  return result.items;
}

export async function getFeaturedArticle(
  locale: AppLocale,
): Promise<LocalizedGuideArticle | undefined> {
  return (await listPublishedArticles(locale)).find((article) => article.featured);
}

export async function listLocalizedCategories(
  locale: AppLocale,
): Promise<LocalizedEditorialCategory[]> {
  return await fetchQuery(api.editorial.queries.listEditorialCategories, { locale });
}

export async function getAuthorBySlug(
  slug: string,
  locale: AppLocale,
): Promise<LocalizedEditorialAuthor | undefined> {
  const author = await fetchQuery(api.editorial.queries.getPublishedAuthorBySlug, {
    slug,
    locale,
  });
  if (!author) return undefined;
  return {
    ...author,
    ...(author.hasLinkedProfessional ? { linkedProfessionalId: author.slug } : {}),
    ...(author.hasLinkedCompany ? { linkedCompanyId: author.slug } : {}),
  };
}

export const getAuthorById = getAuthorBySlug;

export async function listPublishedArticlesByAuthor(
  authorSlug: string,
  locale: AppLocale,
): Promise<LocalizedGuideArticle[]> {
  return await fetchQuery(api.editorial.queries.listPublishedGuidesByAuthor, {
    authorSlug,
    locale,
    limit: 50,
  });
}

export async function listIndexableAuthors(
  locale: AppLocale,
): Promise<LocalizedEditorialAuthor[]> {
  const guides = await listPublishedArticles(locale, { indexableOnly: true });
  const slugs = [...new Set(guides.map((guide) => guide.authorId))];
  const authors = await Promise.all(slugs.map((slug) => getAuthorBySlug(slug, locale)));
  return authors.filter((author) => author !== undefined);
}

export async function listRelatedArticles(
  article: LocalizedGuideArticle,
  locale: AppLocale,
): Promise<LocalizedGuideArticle[]> {
  return await fetchQuery(api.editorial.queries.listRelatedPublishedGuides, {
    slug: article.slug,
    locale,
    limit: 3,
  });
}

export const listAuthorLocales = cache(
  async (slug: string): Promise<AppLocale[]> =>
    await fetchQuery(api.editorial.queries.listPublishedAuthorLocales, { slug }),
);
