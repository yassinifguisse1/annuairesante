import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { FunctionReference } from "convex/server";
import type { LocalizedEditorialAuthor, LocalizedGuideArticle } from "@/domain/editorial";

const mocks = vi.hoisted(() => ({ fetchQuery: vi.fn() }));
vi.mock("convex/nextjs", () => ({ fetchQuery: mocks.fetchQuery }));
vi.mock("@/lib/public-directory", () => ({
  getPublicDirectoryCatalogs: async () => ({ professions: [], specialties: [], services: [], companyCategories: [], equipmentTypes: [], cities: [], languages: [] }),
  listPublishedCompanyEntriesForSitemap: async () => [],
  listPublishedProfessionalEntriesForSitemap: async () => [],
}));

import { listPublishedArticles, queryPublishedGuides, listAuthorLocales } from "@/lib/editorial";
import { resolveMetadataAlternates } from "@/seo/metadata-alternates";
import { buildArticleJsonLd, buildAuthorJsonLd } from "@/seo/editorial-json-ld";
import { getIndexableSitemapEntries } from "@/seo/sitemap-entries";
import { shouldOmitPublicAlternateLinks } from "@/routing/pathnames";
import { resolveRelatedEntityHref } from "@/routing/editorial-links";

const author: LocalizedEditorialAuthor = {
  id: "team", slug: "team", displayName: "Editorial team", type: "organization",
  photo: { src: "/team.png" }, professionalTitle: "Editorial team", biography: "Editorial biography",
  expertiseAreas: [], photoAlt: "Team",
};
function guide(index: number): LocalizedGuideArticle {
  return { id: `guide-${index}`, slug: `guide-${index}`, status: "published", role: "standalone", searchVisibility: "index",
    categoryId: "category", category: { id: "category", slug: "category", name: "Category" }, authorId: "team", updatedAt: "2025-01-01",
    readingTimeMinutes: 1, featured: false, relatedArticleIds: [], relatedEntityLinks: [], title: `Guide ${index}`, excerpt: "Excerpt",
    introduction: "Introduction", body: [], image: { src: "/guide.png", alt: "Guide" }, relatedEntityLabels: {}, seoTitle: `Guide ${index}`, seoDescription: "Description", sources: [] };
}
function setupCorpus(count: number, sparse = false, coauthor = false) {
  const records = Array.from({ length: count }, (_, index) => guide(index));
  mocks.fetchQuery.mockImplementation(async (reference: FunctionReference<"query">, args: { locale?: string; slug?: string; paginationOpts?: { cursor: string | null; numItems: number } }) => {
    const name = getFunctionName(reference);
    if (name.endsWith("getPublishedAuthorBySlug")) return args.locale === "fr" ? { ...author, id: args.slug!, slug: args.slug! } : null;
    if (name.endsWith("listPublishedGuideLocales")) return ["fr"];
    if (name.endsWith("listPublicAuthorSlugs")) return { page: args.locale === "fr" ? ["team", ...(coauthor ? ["co-author"] : [])] : [], isDone: true, continueCursor: "done" };
    const opts = args.paginationOpts!;
    if (args.locale !== "fr") return { page: [], isDone: true, continueCursor: "done" };
    if (sparse && !opts.cursor) return { page: [], isDone: false, continueCursor: "opaque-empty" };
    const offset = opts.cursor && opts.cursor !== "opaque-empty" ? Number(opts.cursor.replace("opaque-", "")) : 0;
    const page = records.slice(offset, offset + opts.numItems);
    return { page: /listPublishedGuideSlugs(?:ByAuthor)?$/.test(name) ? page.map(item => item.slug) : page,
      isDone: offset + opts.numItems >= records.length, continueCursor: `opaque-${offset + opts.numItems}` };
  });
  return records;
}

beforeEach(() => { mocks.fetchQuery.mockReset(); });

describe("Step 11 public editorial SEO", () => {
  it("traverses over 50 Guides into the real sitemap and over 256 into the adapter", async () => {
    setupCorpus(300);
    expect(await listPublishedArticles("fr")).toHaveLength(300);
    const sitemap = await getIndexableSitemapEntries();
    const guides = sitemap.filter(item => item.path.startsWith("/fr/guides/"));
    expect(guides).toHaveLength(300);
    expect(guides.some(item => item.path === "/fr/guides/guide-299")).toBe(true);
    expect(sitemap.some(item => /^\/(en|ar)\/guides\//.test(item.path))).toBe(false);
  });

  it("refills empty filtered continuations and uses bounded cursor URLs with truthful totals", async () => {
    setupCorpus(8, true);
    const first = await queryPublishedGuides({ locale: "fr", limit: 3 });
    expect(first.items.map(item => item.slug)).toEqual(["guide-0", "guide-1", "guide-2"]);
    expect(first.total).toBe(8);
    const next = await queryPublishedGuides({ locale: "fr", limit: 3, cursor: first.pageInfo.nextCursor! });
    expect(next.items.map(item => item.slug)).toEqual(["guide-3", "guide-4", "guide-5"]);
    const previous = await queryPublishedGuides({ locale: "fr", limit: 3, cursor: next.pageInfo.previousCursor! });
    expect(previous.items).toEqual(first.items);
    expect(previous.pageInfo.hasPreviousPage).toBe(false);
  });

  it("keeps cursor URLs bounded through deep hub navigation and can go backward", async () => {
    setupCorpus(130);
    let cursor: string | undefined;
    let firstLength = 0;
    for (let index = 0; index < 120; index++) {
      const result = await queryPublishedGuides({ locale: "fr", limit: 1, ...(cursor ? { cursor } : {}) });
      expect(result.items[0]?.slug).toBe(`guide-${index}`);
      cursor = result.pageInfo.nextCursor!;
      if (!index) firstLength = cursor.length;
      expect(cursor.length).toBeLessThan(firstLength + 20);
      if (index === 119) {
        const previous = await queryPublishedGuides({ locale: "fr", limit: 1, cursor: result.pageInfo.previousCursor! });
        expect(previous.items[0]?.slug).toBe("guide-118");
      }
    }
  });

  it("includes eligible co-author pages in the real sitemap", async () => {
    setupCorpus(3, false, true);
    const sitemap = await getIndexableSitemapEntries();
    expect(sitemap.some(item => item.path === "/fr/auteurs/co-author")).toBe(true);
    expect(sitemap.some(item => /^\/(en|ar)\/auteurs\//.test(item.path))).toBe(false);
  });

  it("Author locales follow eligible Guide traversal, with no fabricated EN", async () => {
    setupCorpus(3);
    expect(await listAuthorLocales("team")).toEqual(["fr"]);
  });

  it("retains only publication-dependent metadata alternates and an eligible x-default", () => {
    const arOnly = resolveMetadataAlternates({ canonicalPath: "/ar/guides/guide", hreflang: [{ locale: "ar-MA", path: "/ar/guides/guide" }] }, "https://example.test");
    expect(arOnly.languages).toEqual({ "ar-MA": "https://example.test/ar/guides/guide", "x-default": "https://example.test/ar/guides/guide" });
    const frAr = resolveMetadataAlternates({ canonicalPath: "/ar/guides/guide", hreflang: [{ locale: "fr-MA", path: "/fr/guides/guide" }, { locale: "ar-MA", path: "/ar/guides/guide" }] }, "https://example.test");
    expect(frAr.languages["x-default"]).toBe("https://example.test/fr/guides/guide");
    expect(Object.keys(frAr.languages)).not.toContain("en-MA");
    expect(shouldOmitPublicAlternateLinks("/fr/guides/guide")).toBe(true);
    expect(shouldOmitPublicAlternateLinks("/ar/auteurs/team")).toBe(true);
    expect(shouldOmitPublicAlternateLinks("/fr/guides")).toBe(false);
  });

  it("uses truthful Organization and Person attribution", () => {
    expect(buildAuthorJsonLd({ author, canonicalPath: "/fr/auteurs/team", breadcrumbs: [] })[0]).toMatchObject({ "@type": "Organization" });
    expect(buildArticleJsonLd({ article: guide(1), author, canonicalPath: "/fr/guides/guide-1", breadcrumbs: [] })[0]).toMatchObject({ author: { "@type": "Organization" } });
    const person = { ...author, type: "person" as const };
    expect(buildAuthorJsonLd({ author: person, canonicalPath: "/fr/auteurs/person", breadcrumbs: [] })[0]).toMatchObject({ "@type": "Person", jobTitle: person.professionalTitle });
  });

  it("preserves Service and Specialty city destinations through the route resolver", () => {
    expect(resolveRelatedEntityHref("fr", { id: "service", kind: "home-care-service-city", primarySlug: "home-care", citySlug: "casablanca" })).toBe("/fr/services-a-domicile/home-care/casablanca");
    expect(resolveRelatedEntityHref("ar", { id: "specialty", kind: "specialty-city", primarySlug: "cardiology", citySlug: "casablanca" })).toBe("/ar/professionnels-de-sante/cardiology/casablanca");
  });
});
