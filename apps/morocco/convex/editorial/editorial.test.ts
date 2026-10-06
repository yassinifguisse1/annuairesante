/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";
import type { Infer } from "convex/values";
import type { publicGuideValidator } from "./publicValidators";
import type { PaginationResult } from "convex/server";

import { api, internal } from "../_generated/api";
import schema from "../schema";
import { createConvexTest } from "../step11.test-harness";
import { assertContentRoleInvariant, assertSafeHttpUrl } from "./helpers";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

async function migrate(t: TestBackend) {
  await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
  await t.mutation(internal.geography.seed.seedGeography, {});
  return await t.mutation(internal.editorial.migration.migrateExistingGuides, {});
}

async function findContent(t: TestBackend, slug: string) {
  return await t.run((ctx) =>
    ctx.db
      .query("editorialContents")
      .withIndex("by_slug", (q) => q.eq("stablePublicSlug", slug))
      .unique(),
  );
}

describe("Morocco editorial domain", () => {
  it("migrates all fixtures once and is a complete no-op on repeat", async () => {
    const t = createConvexTest(schema);
    const first = await migrate(t);
    const second = await t.mutation(
      internal.editorial.migration.migrateExistingGuides,
      {},
    );

    expect(first.contents.created).toBe(6);
    expect(first.contentLocales.created).toBe(12);
    expect(first.authors.created).toBe(2);
    for (const group of Object.values(second)) {
      expect(group.created).toBe(0);
      expect(group.updated).toBe(0);
    }

    const contents = await t.run((ctx) =>
      ctx.db.query("editorialContents").take(20),
    );
    expect(contents.map((item) => item.stablePublicSlug).sort()).toEqual([
      "bien-choisir-fournisseur-oxygene-domicile",
      "comment-choisir-lit-medicalise",
      "comment-choisir-professionnel-sante-domicile",
      "location-ou-achat-fauteuil-roulant",
      "preparer-retour-domicile-apres-hospitalisation",
      "preparer-seance-reeducation-domicile",
    ]);
  });

  it("publishes FR and AR independently without leaking EN or drafts", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const slug = "comment-choisir-lit-medicalise";
    const [fr, ar, en, draft] = await Promise.all([
      t.query(api.editorial.queries.getPublishedGuideBySlug, { slug, locale: "fr" }),
      t.query(api.editorial.queries.getPublishedGuideBySlug, { slug, locale: "ar" }),
      t.query(api.editorial.queries.getPublishedGuideBySlug, { slug, locale: "en" }),
      t.query(api.editorial.queries.getPublishedGuideBySlug, {
        slug: "preparer-seance-reeducation-domicile",
        locale: "fr",
      }),
    ]);
    expect(fr?.title).toBe("Comment choisir un lit médicalisé ?");
    expect(ar?.title).toBe("كيف تختار سريرًا طبيًا؟");
    expect(en).toBeNull();
    expect(draft).toBeNull();
    expect(fr?.slug).toBe(ar?.slug);
    expect(await t.query(api.editorial.queries.listPublishedGuideLocales, { slug })).toEqual([
      "fr",
      "ar",
    ]);
  });

  it("keeps in-review and archived locales private while published noindex resolves", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const content = await findContent(t, "comment-choisir-lit-medicalise");
    expect(content).not.toBeNull();
    const localized = await t.run((ctx) =>
      ctx.db
        .query("editorialContentLocales")
        .withIndex("by_content_and_locale", (q) =>
          q.eq("contentId", content!._id).eq("locale", "fr"),
        )
        .unique(),
    );
    for (const status of ["in_review", "archived"] as const) {
      await t.run((ctx) => ctx.db.patch(localized!._id, { status }));
      await expect(
        t.query(api.editorial.queries.getPublishedGuideBySlug, {
          slug: content!.stablePublicSlug,
          locale: "fr",
        }),
      ).resolves.toBeNull();
    }
    await t.run((ctx) =>
      ctx.db.patch(localized!._id, { status: "published", searchVisibility: "noindex" }),
    );
    const publicGuide = await t.query(api.editorial.queries.getPublishedGuideBySlug, {
      slug: content!.stablePublicSlug,
      locale: "fr",
    });
    expect(publicGuide?.searchVisibility).toBe("noindex");
    const sitemap = await t.query(api.editorial.queries.listPublishedGuides, {
      locale: "fr",
      indexableOnly: true,
      paginationOpts: { cursor: null, numItems: 50 },
    });
    expect(sitemap.page.some((item) => item.slug === content!.stablePublicSlug)).toBe(false);
  });

  it("enforces Pillar/Cluster structure and uniqueness on internal writes", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const categoryId = await t.run(async (ctx) =>
      (await ctx.db.query("editorialCategories").take(1))[0]!._id,
    );
    const pillarId = await t.mutation(
      internal.editorial.internalMutations.createContent,
      { stablePublicSlug: "pillar-test", role: "pillar", categoryId, featured: false },
    );
    await expect(
      t.mutation(internal.editorial.internalMutations.createContent, {
        stablePublicSlug: "pillar-with-parent",
        role: "pillar",
        primaryPillarId: pillarId,
        categoryId,
        featured: false,
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(internal.editorial.internalMutations.createContent, {
        stablePublicSlug: "cluster-without-parent",
        role: "cluster",
        categoryId,
        featured: false,
      }),
    ).rejects.toThrow();
    const standalone = await findContent(t, "comment-choisir-lit-medicalise");
    await expect(
      t.mutation(internal.editorial.internalMutations.createContent, {
        stablePublicSlug: "cluster-wrong-parent",
        role: "cluster",
        primaryPillarId: standalone!._id,
        categoryId,
        featured: false,
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(internal.editorial.internalMutations.createContent, {
        stablePublicSlug: "pillar-test",
        role: "standalone",
        categoryId,
        featured: false,
      }),
    ).rejects.toThrow();
    expect(() =>
      assertContentRoleInvariant({
        id: pillarId,
        role: "cluster",
        primaryPillarId: pillarId,
      }),
    ).toThrow();
  });

  it("supports typed reverse relations and corrects nurse semantics", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const results = (await t.query(api.editorial.queries.listPublishedGuidesForEntity, {
      targetKey: "service:infirmier-a-domicile",
      locale: "fr",
      paginationOpts: { cursor: null, numItems: 50 },
    })).page;
    expect(results.map((item) => item.slug)).toContain(
      "comment-choisir-professionnel-sante-domicile",
    );
    expect(
      (await t.query(api.editorial.queries.listPublishedGuidesForEntity, {
        targetKey: "specialty:infirmier",
        locale: "fr",
        paginationOpts: { cursor: null, numItems: 50 },
      })).page,
    ).toEqual([]);
    expect(
      (await t.query(api.editorial.queries.listPublishedGuidesForEntity, {
        targetKey: "profession:infirmier",
        locale: "ar",
        paginationOpts: { cursor: null, numItems: 50 },
      })).page,
    ).toHaveLength(1);

    const content = await findContent(t, "comment-choisir-professionnel-sante-domicile");
    const service = await t.run((ctx) =>
      ctx.db.query("services").withIndex("by_slug", (q) => q.eq("slug", "infirmier-a-domicile")).unique(),
    );
    await expect(
      t.mutation(internal.editorial.internalMutations.addEntityRelation, {
        contentId: content!._id,
        relationType: "related",
        targetType: "service",
        targetId: service!._id,
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(internal.editorial.internalMutations.addEntityRelation, {
        contentId: content!._id,
        relationType: "related",
        targetType: "specialty",
        targetId: service!._id,
      }),
    ).rejects.toThrow();
  });

  it("rejects duplicate locales and supports valid Service, Specialty, Equipment, and reviewer links", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const draft = await findContent(t, "preparer-seance-reeducation-domicile");
    const localized = await t.run((ctx) =>
      ctx.db
        .query("editorialContentLocales")
        .withIndex("by_content_and_locale", (q) =>
          q.eq("contentId", draft!._id).eq("locale", "fr"),
        )
        .unique(),
    );
    await expect(
      t.mutation(internal.editorial.internalMutations.createContentLocale, {
        contentId: localized!.contentId,
        locale: localized!.locale,
        status: localized!.status,
        searchVisibility: localized!.searchVisibility,
        title: localized!.title,
        excerpt: localized!.excerpt,
        introduction: localized!.introduction,
        body: localized!.body,
        imageSrc: localized!.imageSrc,
        imageAlt: localized!.imageAlt,
        seoTitle: localized!.seoTitle,
        seoDescription: localized!.seoDescription,
        readingTimeMinutes: localized!.readingTimeMinutes,
        relationLabels: localized!.relationLabels,
        contentUpdatedAt: localized!.contentUpdatedAt,
        ...(localized!.publishedAt !== undefined
          ? { publishedAt: localized!.publishedAt }
          : {}),
        ...(localized!.editorialReviewedAt !== undefined
          ? { editorialReviewedAt: localized!.editorialReviewedAt }
          : {}),
      }),
    ).rejects.toThrow();

    const [service, specialty, equipment] = await t.run(async (ctx) =>
      await Promise.all([
        ctx.db
          .query("services")
          .withIndex("by_slug", (q) => q.eq("slug", "infirmier-a-domicile"))
          .unique(),
        ctx.db
          .query("specialties")
          .withIndex("by_slug", (q) => q.eq("slug", "cardiologue"))
          .unique(),
        ctx.db
          .query("equipmentTypes")
          .withIndex("by_slug", (q) => q.eq("slug", "lit-medicalise"))
          .unique(),
      ]),
    );
    for (const relation of [
      { targetType: "service" as const, targetId: service!._id },
      { targetType: "specialty" as const, targetId: specialty!._id },
      { targetType: "equipment_type" as const, targetId: equipment!._id },
    ]) {
      await expect(
        t.mutation(internal.editorial.internalMutations.addEntityRelation, {
          contentId: draft!._id,
          relationType: "related",
          ...relation,
        }),
      ).resolves.toBeTruthy();
    }
    expect(
      (await t.query(api.editorial.queries.listPublishedGuidesForEntity, {
        targetKey: "specialty:cardiologue",
        locale: "fr",
        paginationOpts: { cursor: null, numItems: 50 },
      })).page,
    ).toEqual([]);

    const reviewer = await t.run((ctx) =>
      ctx.db
        .query("editorialAuthors")
        .withIndex("by_slug", (q) => q.eq("stablePublicSlug", "dr-salma-bennani"))
        .unique(),
    );
    await expect(
      t.mutation(internal.editorial.internalMutations.addContributor, {
        contentLocaleId: localized!._id,
        authorId: reviewer!._id,
        role: "reviewer",
      }),
    ).resolves.toBeTruthy();
    await expect(
      t.mutation(internal.editorial.internalMutations.addContributor, {
        contentLocaleId: localized!._id,
        authorId: reviewer!._id,
        role: "reviewer",
      }),
    ).rejects.toThrow();
  });

  it("projects only public Author fields and never implies a reviewer", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const author = await t.query(api.editorial.queries.getPublishedAuthorBySlug, {
      slug: "dr-salma-bennani",
      locale: "fr",
    });
    expect(author).not.toBeNull();
    expect(Object.keys(author!).sort()).toEqual([
      "biography",
      "displayName",
      "expertiseAreas",
      "hasLinkedCompany",
      "hasLinkedProfessional",
      "id",
      "photo",
      "photoAlt",
      "professionalTitle",
      "slug",
      "type",
    ]);
    expect(JSON.stringify(author)).not.toContain("authSubject");
    const guide = await t.query(api.editorial.queries.getPublishedGuideBySlug, {
      slug: "preparer-retour-domicile-apres-hospitalisation",
      locale: "fr",
    });
    expect(JSON.stringify(guide)).not.toContain("reviewer");
    expect(JSON.stringify(guide)).not.toContain("medically");

    const authorDoc = await t.run((ctx) =>
      ctx.db.query("editorialAuthors").withIndex("by_slug", (q) => q.eq("stablePublicSlug", "dr-salma-bennani")).unique(),
    );
    await t.run((ctx) => ctx.db.patch(authorDoc!._id, { status: "private" }));
    await expect(
      t.query(api.editorial.queries.getPublishedAuthorBySlug, {
        slug: "dr-salma-bennani",
        locale: "fr",
      }),
    ).resolves.toBeNull();
  });

  it("accepts HTTP(S) sources, rejects unsafe schemes, and exposes an allowlist", async () => {
    expect(assertSafeHttpUrl("https://example.org/reference")).toBe(
      "https://example.org/reference",
    );
    expect(() => assertSafeHttpUrl("javascript:alert(1)")).toThrow();
    expect(() => assertSafeHttpUrl("data:text/html,x")).toThrow();

    const t = createConvexTest(schema);
    await migrate(t);
    const content = await findContent(t, "comment-choisir-lit-medicalise");
    const localized = await t.run((ctx) =>
      ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", (q) =>
        q.eq("contentId", content!._id).eq("locale", "fr"),
      ).unique(),
    );
    await t.mutation(internal.editorial.internalMutations.addSource, {
      contentLocaleId: localized!._id,
      title: "Référence publique",
      publisher: "Organisation publique",
      url: "https://example.org/reference",
      sortOrder: 0,
    });
    await expect(
      t.mutation(internal.editorial.internalMutations.addSource, {
        contentLocaleId: localized!._id,
        title: "Unsafe",
        publisher: "Unsafe",
        url: "file:///etc/passwd",
        sortOrder: 1,
      }),
    ).rejects.toThrow();
    const guide = await t.query(api.editorial.queries.getPublishedGuideBySlug, {
      slug: content!.stablePublicSlug,
      locale: "fr",
    });
    expect(guide?.sources).toEqual([
      {
        title: "Référence publique",
        organization: "Organisation publique",
        url: "https://example.org/reference",
      },
    ]);
  });
  it("preserves edited aggregates, archive/noindex, hierarchy, history and removed children on rerun", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const content = (await findContent(t, "comment-choisir-lit-medicalise"))!;
    const pillarId = await t.mutation(internal.editorial.internalMutations.createContent, {
      stablePublicSlug: "real-approved-pillar", role: "pillar", categoryId: content.categoryId, featured: false,
    });
    await t.run(async (ctx) => {
      await ctx.db.patch(content._id, { role: "cluster", primaryPillarId: pillarId, featured: false, createdAt: 1, updatedAt: 2 });
      const promoted = (await ctx.db.query("editorialContents").withIndex("by_slug", q => q.eq("stablePublicSlug", "location-ou-achat-fauteuil-roulant")).unique())!;
      const otherCategory = (await ctx.db.query("editorialCategories").take(10)).find(item => item._id !== content.categoryId)!;
      await ctx.db.patch(promoted._id, { role: "pillar", categoryId: otherCategory._id, updatedAt: 12 });
      const localized = (await ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", q => q.eq("contentId", content._id).eq("locale", "fr")).unique())!;
      await ctx.db.patch(localized._id, { status: "archived", searchVisibility: "noindex", title: "Edited", body: [{ type: "paragraph", text: "Approved edit" }], publishedAt: 3, contentUpdatedAt: 4, editorialReviewedAt: 5, createdAt: 6, updatedAt: 7 });
      await ctx.db.patch(content.categoryId, { status: "archived", updatedAt: 8 });
      const categoryLocale = (await ctx.db.query("editorialCategoryLocales").withIndex("by_category_and_locale", q => q.eq("categoryId", content.categoryId).eq("locale", "fr")).unique())!;
      await ctx.db.patch(categoryLocale._id, { name: "Edited category", updatedAt: 9 });
      const contribution = (await ctx.db.query("editorialContributors").withIndex("by_content_locale", q => q.eq("contentLocaleId", localized._id)).first())!;
      await ctx.db.patch(contribution.authorId, { status: "private", displayName: "Edited author", updatedAt: 10 });
      const authorLocale = (await ctx.db.query("editorialAuthorLocales").withIndex("by_author_and_locale", q => q.eq("authorId", contribution.authorId).eq("locale", "fr")).unique())!;
      await ctx.db.patch(authorLocale._id, { biography: "Edited biography", updatedAt: 11 });
      await ctx.db.delete(contribution._id);
      const ar = (await ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", q => q.eq("contentId", content._id).eq("locale", "ar")).unique())!;
      await ctx.db.delete(ar._id);
      const relation = await ctx.db.query("editorialEntityRelations").withIndex("by_content", q => q.eq("contentId", content._id)).first();
      if (relation) await ctx.db.delete(relation._id);
      const link = await ctx.db.query("editorialDiscoveryLinks").withIndex("by_content_and_sort_order", q => q.eq("contentId", content._id)).first();
      if (link) await ctx.db.delete(link._id);
    });
    const snapshot = () => t.run(async ctx => {
      const tables = ["editorialCategories", "editorialCategoryLocales", "editorialAuthors", "editorialAuthorLocales", "editorialContents", "editorialContentLocales", "editorialContributors", "editorialEntityRelations", "editorialDiscoveryLinks", "editorialRelatedContents"] as const;
      return await Promise.all(tables.map(table => ctx.db.query(table).take(100)));
    });
    const before = await snapshot();
    const result = await t.mutation(internal.editorial.migration.migrateExistingGuides, {});
    expect(await snapshot()).toEqual(before);
    for (const group of Object.values(result)) { expect(group.created).toBe(0); expect(group.updated).toBe(0); }
  });

  it("does not invent English or reviewers and enforces one primary semantic target", async () => {
    const t = createConvexTest(schema);
    await migrate(t);
    const locales = await t.run(ctx => ctx.db.query("editorialContentLocales").take(100));
    expect(locales.some(item => item.locale === "en")).toBe(false);
    const contributors = await t.run(ctx => ctx.db.query("editorialContributors").take(100));
    expect(contributors.some(item => item.role === "reviewer")).toBe(false);
    const categoryId = (await t.run(ctx => ctx.db.query("editorialCategories").take(1)))[0]!._id;
    const freshId = await t.mutation(internal.editorial.internalMutations.createContent, { stablePublicSlug: "fresh-primary", role: "standalone", categoryId, featured: false });
    const primaryTarget = (await t.run(ctx => ctx.db.query("services").take(1)))[0]!;
    await t.mutation(internal.editorial.internalMutations.addEntityRelation, { contentId: freshId, relationType: "primary", targetType: "service", targetId: primaryTarget._id });
    const otherTarget = (await t.run(ctx => ctx.db.query("equipmentTypes").take(1)))[0]!;
    await expect(t.mutation(internal.editorial.internalMutations.addEntityRelation, { contentId: freshId, relationType: "primary", targetType: "equipment_type", targetId: otherTarget._id })).rejects.toThrow("already has a primary");
    const content = (await findContent(t, "comment-choisir-lit-medicalise"))!;
    const target = await t.run(ctx => ctx.db.query("services").withIndex("by_slug", q => q.eq("slug", "infirmier-a-domicile")).unique());
    const before = await t.run(ctx => ctx.db.query("editorialEntityRelations").withIndex("by_content", q => q.eq("contentId", content._id)).take(100));
    await expect(t.mutation(internal.editorial.internalMutations.addEntityRelation, { contentId: content._id, relationType: "primary", targetType: "service", targetId: target!._id })).rejects.toThrow("already has a primary");
    expect(await t.run(ctx => ctx.db.query("editorialEntityRelations").withIndex("by_content", q => q.eq("contentId", content._id)).take(100))).toEqual(before);
    await expect(t.mutation(internal.editorial.internalMutations.addEntityRelation, { contentId: content._id, relationType: "related", targetType: "service", targetId: target!._id })).resolves.toBeTruthy();
  });

});


describe("Step 11 public eligibility and complete traversal", () => {
  it("uses localized Author eligibility in detail, list, locale, related and entity projections", async () => {
    const t = createConvexTest(schema); await migrate(t);
    const slug = "comment-choisir-lit-medicalise";
    const guide = await t.query(api.editorial.queries.getPublishedGuideBySlug, { slug, locale: "ar" });
    const author = await t.run(ctx => ctx.db.query("editorialAuthors").withIndex("by_slug", q => q.eq("stablePublicSlug", guide!.authorId)).unique());
    await t.run(async ctx => {
      const profile = await ctx.db.query("editorialAuthorLocales").withIndex("by_author_and_locale", q => q.eq("authorId", author!._id).eq("locale", "ar")).unique();
      await ctx.db.delete(profile!._id);
    });
    expect(await t.query(api.editorial.queries.getPublishedGuideBySlug, { slug, locale: "ar" })).toBeNull();
    expect(await t.query(api.editorial.queries.getPublishedGuideBySlug, { slug, locale: "fr" })).not.toBeNull();
    expect(await t.query(api.editorial.queries.listPublishedGuideLocales, { slug })).toEqual(["fr"]);
    const list = await t.query(api.editorial.queries.listPublishedGuides, { locale: "ar", paginationOpts: { cursor: null, numItems: 50 } });
    expect(list.page.some(item => item.slug === slug)).toBe(false);
    const byAuthor = await t.query(api.editorial.queries.listPublishedGuidesByAuthor, { authorSlug: author!.stablePublicSlug, locale: "ar", paginationOpts: { cursor: null, numItems: 50 } });
    expect(byAuthor.page).toEqual([]);
  });

  it("includes every public localized author contribution, including co-authors", async () => {
    const t = createConvexTest(schema); await migrate(t);
    const content = (await findContent(t, "comment-choisir-lit-medicalise"))!;
    const coauthorId = await t.run(async ctx => {
      const first = (await ctx.db.query("editorialAuthors").take(1))[0]!;
      const { _id, _creationTime, ...author } = first; void _id; void _creationTime;
      const authorId = await ctx.db.insert("editorialAuthors", { ...author, stablePublicSlug: "co-author", status: "public" });
      const profile = (await ctx.db.query("editorialAuthorLocales").withIndex("by_author_and_locale", q => q.eq("authorId", first._id).eq("locale", "fr")).unique())!;
      const { _id: ignoredId, _creationTime: ignoredTime, ...localized } = profile; void ignoredId; void ignoredTime;
      await ctx.db.insert("editorialAuthorLocales", { ...localized, authorId });
      const guide = (await ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", q => q.eq("contentId", content._id).eq("locale", "fr")).unique())!;
      await ctx.db.insert("editorialContributors", { contentLocaleId: guide._id, authorId, role: "author", createdAt: 1 });
      return authorId;
    });
    const args = { authorSlug: "co-author", locale: "fr" as const, paginationOpts: { cursor: null, numItems: 50 } };
    expect((await t.query(api.editorial.queries.listPublishedGuidesByAuthor, args)).page.map(item => item.slug)).toContain(content.stablePublicSlug);
    expect((await t.query(api.editorial.queries.listPublicAuthorSlugs, { locale: "fr", paginationOpts: args.paginationOpts })).page).toContain("co-author");
    expect((await t.query(api.editorial.queries.listPublishedGuideSlugsByAuthor, { ...args, indexableOnly: true })).page).toContain(content.stablePublicSlug);
    expect((await t.query(api.editorial.queries.listPublishedGuides, args)).page.map(item => item.slug)).toContain(content.stablePublicSlug);
    expect((await t.query(api.editorial.queries.listPublishedGuidesByAuthor, { ...args, locale: "ar" })).page).toEqual([]);
    await t.run(ctx => ctx.db.patch(coauthorId, { status: "private" }));
    expect((await t.query(api.editorial.queries.listPublishedGuidesByAuthor, args)).page).toEqual([]);
    expect((await t.query(api.editorial.queries.listPublishedGuideSlugsByAuthor, args)).page).toEqual([]);
    expect((await t.query(api.editorial.queries.listPublicAuthorSlugs, { locale: "fr", paginationOpts: args.paginationOpts })).page).not.toContain("co-author");
  });

  it("traverses more than 256 records and 50 indexable sitemap candidates with newest Author ordering", async () => {
    const t = createConvexTest(schema); await migrate(t);
    const content = await findContent(t, "comment-choisir-lit-medicalise");
    const slugs = await t.run(async ctx => {
      const original = await ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", q => q.eq("contentId", content!._id).eq("locale", "fr")).unique();
      const contributor = await ctx.db.query("editorialContributors").withIndex("by_content_locale_and_role", q => q.eq("contentLocaleId", original!._id).eq("role", "author")).first();
      const { _id: contentIdIgnored, _creationTime: contentTimeIgnored, ...baseContent } = content!;
      const { _id: localeIdIgnored, _creationTime: localeTimeIgnored, ...baseLocale } = original!;
      void contentIdIgnored; void contentTimeIgnored; void localeIdIgnored; void localeTimeIgnored;
      const slugs: string[] = [];
      for (let i = 0; i < 300; i++) {
        const slug = `complete-guide-${i}`; slugs.push(slug);
        const contentId = await ctx.db.insert("editorialContents", { ...baseContent, stablePublicSlug: slug, featured: false });
        const contentLocaleId = await ctx.db.insert("editorialContentLocales", { ...baseLocale, contentId, publishedAt: 2000000000000 + i, searchVisibility: "index" });
        await ctx.db.insert("editorialContributors", { contentLocaleId, authorId: contributor!.authorId, role: "author", createdAt: 1 });
      }
      return { slugs, authorId: contributor!.authorId };
    });
    const seen: string[] = []; let cursor: string | null = null;
    while (true) {
      const page: PaginationResult<string> = await t.query(api.editorial.queries.listPublishedGuideSlugs, { locale: "fr", indexableOnly: true, paginationOpts: { cursor, numItems: 50 } });
      seen.push(...page.page); if (page.isDone) break; cursor = page.continueCursor;
    }
    expect(seen.length).toBeGreaterThan(300);
    expect(slugs.slugs.every(slug => seen.includes(slug))).toBe(true);
    expect(new Set(seen).size).toBe(seen.length);
    const author = await t.run(ctx => ctx.db.get(slugs.authorId));
    const latest = await t.query(api.editorial.queries.listPublishedGuidesByAuthor, { locale: "fr", authorSlug: author!.stablePublicSlug, paginationOpts: { cursor: null, numItems: 1 } });
    expect(latest.page[0]?.slug).toBe("complete-guide-299");
  });

  it("omits unpublished Providers and inactive taxonomy destinations while retaining city intent and Provider identity", async () => {
    const t = createConvexTest(schema); await migrate(t);
    const content = await findContent(t, "comment-choisir-lit-medicalise");
    const ids = await t.run(async ctx => {
      const service = await ctx.db.query("services").withIndex("by_slug", q => q.eq("slug", "infirmier-a-domicile")).unique();
      const specialty = await ctx.db.query("specialties").withIndex("by_slug", q => q.eq("slug", "cardiologue")).unique();
      const city = await ctx.db.query("cities").withIndex("by_slug", q => q.eq("slug", "casablanca")).unique();
      const professionalId = await ctx.db.insert("professionals", { slug: "actual-provider-slug", displayName: "Provider", profileStatus: "draft", verificationStatus: "unverified", updatedAt: 1 });
      const companyId = await ctx.db.insert("companies", { slug: "actual-company-slug", displayName: "Company", profileStatus: "draft", verificationStatus: "unverified", updatedAt: 1 });
      const author = await ctx.db.query("editorialAuthors").withIndex("by_slug", q => q.eq("stablePublicSlug", "dr-salma-bennani")).unique();
      await ctx.db.patch(author!._id, { linkedProfessionalId: professionalId, linkedCompanyId: companyId });
      for (const [key, target] of [
        ["provider-test", { kind: "professional" as const, professionalId }],
        ["company-test", { kind: "company" as const, companyId }],
        ["service-city-test", { kind: "service-city" as const, serviceId: service!._id, cityId: city!._id }],
        ["specialty-city-test", { kind: "specialty-city" as const, specialtyId: specialty!._id, cityId: city!._id }],
      ] as const) await ctx.db.insert("editorialDiscoveryLinks", { contentId: content!._id, relationKey: key, target, priority: "secondary", sortOrder: 10, createdAt: 1, updatedAt: 1 });
      return { professionalId, companyId, cityId: city!._id, serviceCategoryId: service!.serviceCategoryId };
    });
    let guide = await t.query(api.editorial.queries.getPublishedGuideBySlug, { slug: content!.stablePublicSlug, locale: "fr" });
    expect(guide!.relatedEntityLinks.find(item => item.id === "provider-test")).toBeUndefined();
    expect(guide!.relatedEntityLinks.find(item => item.id === "service-city-test")).toMatchObject({ kind: "home-care-service-city", citySlug: "casablanca" });
    expect(guide!.relatedEntityLinks.find(item => item.id === "specialty-city-test")).toMatchObject({ kind: "specialty-city", citySlug: "casablanca" });
    expect((await t.query(api.editorial.queries.getPublishedAuthorBySlug, { slug: "dr-salma-bennani", locale: "fr" }))!.linkedProfessionalSlug).toBeUndefined();
    for (const profileStatus of ["draft", "pending_review", "suspended", "archived"] as const) {
      await t.run(async ctx => { await ctx.db.patch(ids.professionalId, { profileStatus }); await ctx.db.patch(ids.companyId, { profileStatus }); });
      const projected = (await t.query(api.editorial.queries.getPublishedGuideBySlug, { slug: content!.stablePublicSlug, locale: "fr" }))!;
      expect(projected.relatedEntityLinks.some(item => ["provider-test", "company-test"].includes(item.id))).toBe(false);
      const projectedAuthor = (await t.query(api.editorial.queries.getPublishedAuthorBySlug, { slug: "dr-salma-bennani", locale: "fr" }))!;
      expect(projectedAuthor.linkedProfessionalSlug).toBeUndefined(); expect(projectedAuthor.linkedCompanySlug).toBeUndefined();
    }
    await t.run(async ctx => { await ctx.db.patch(ids.professionalId, { profileStatus: "published" }); await ctx.db.patch(ids.companyId, { profileStatus: "published" }); });
    expect((await t.query(api.editorial.queries.getPublishedAuthorBySlug, { slug: "dr-salma-bennani", locale: "fr" }))!.linkedProfessionalSlug).toBe("actual-provider-slug");
    expect((await t.query(api.editorial.queries.getPublishedAuthorBySlug, { slug: "dr-salma-bennani", locale: "fr" }))!.linkedCompanySlug).toBe("actual-company-slug");
    await t.run(ctx => ctx.db.patch(ids.cityId, { status: "archived" }));
    guide = await t.query(api.editorial.queries.getPublishedGuideBySlug, { slug: content!.stablePublicSlug, locale: "fr" });
    expect(guide!.relatedEntityLinks.some(item => ["service-city-test", "specialty-city-test"].includes(item.id))).toBe(false);
    await t.run(ctx => ctx.db.patch(ids.cityId, { status: "active" }));
    await t.run(ctx => ctx.db.patch(ids.serviceCategoryId, { status: "archived" }));
    guide = await t.query(api.editorial.queries.getPublishedGuideBySlug, { slug: content!.stablePublicSlug, locale: "fr" });
    expect(guide!.relatedEntityLinks.find(item => item.id === "service-city-test")).toBeUndefined();
  });
  it("finds eligible related and entity Guides after unpublished candidates and keeps cursor position after inserts", async () => {
    const t = createConvexTest(schema); await migrate(t);
    const content = (await findContent(t, "comment-choisir-lit-medicalise"))!;
    const target = "service:cursor-regression";
    const service = (await t.run(ctx => ctx.db.query("services").withIndex("by_slug", q => q.eq("slug", "infirmier-a-domicile")).unique()))!;
    await t.run(async ctx => {
      for (let i = 0; i < 30; i++) {
        const contentId = await ctx.db.insert("editorialContents", { stablePublicSlug: `unpublished-${i}`, role: "standalone", categoryId: content.categoryId, featured: false, createdAt: 1, updatedAt: 1 });
        await ctx.db.insert("editorialRelatedContents", { contentId: content._id, relatedContentId: contentId, sortOrder: i, createdAt: 1 });
        await ctx.db.insert("editorialEntityRelations", { contentId, relationType: "related", targetType: "service", targetId: service._id, targetKey: target, createdAt: 1 });
      }
      await ctx.db.insert("editorialRelatedContents", { contentId: content._id, relatedContentId: content._id, sortOrder: 40, createdAt: 1 });
      await ctx.db.insert("editorialEntityRelations", { contentId: content._id, relationType: "related", targetType: "service", targetId: service._id, targetKey: target, createdAt: 1 });
    });
    for (const kind of ["related", "entity"] as const) {
      let cursor: string | null = null; const found: string[] = [];
      while (true) {
        const page: PaginationResult<Infer<typeof publicGuideValidator>> = kind === "related"
          ? await t.query(api.editorial.queries.listRelatedPublishedGuides, { slug: content.stablePublicSlug, locale: "fr", paginationOpts: { cursor, numItems: 6 } })
          : await t.query(api.editorial.queries.listPublishedGuidesForEntity, { targetKey: target, locale: "fr", paginationOpts: { cursor, numItems: 6 } });
        found.push(...page.page.map(item => item.slug));
        if (page.isDone) break; cursor = page.continueCursor;
      }
      expect(found).toContain(content.stablePublicSlug);
    }
    const first = await t.query(api.editorial.queries.listPublishedGuideSlugs, { locale: "fr", paginationOpts: { cursor: null, numItems: 2 } });
    await t.run(async ctx => {
      const oldContent = (await ctx.db.query("editorialContents").withIndex("by_slug", q => q.eq("stablePublicSlug", first.page[0]!)).unique())!;
      const localized = (await ctx.db.query("editorialContentLocales").withIndex("by_content_and_locale", q => q.eq("contentId", oldContent._id).eq("locale", "fr")).unique())!;
      await ctx.db.patch(localized._id, { status: "archived" });
      const { _id, _creationTime, ...copy } = localized; void _id; void _creationTime;
      const contentId = await ctx.db.insert("editorialContents", { stablePublicSlug: "new-newest", role: "standalone", categoryId: content.categoryId, featured: false, createdAt: 1, updatedAt: 1 });
      const contentLocaleId = await ctx.db.insert("editorialContentLocales", { ...copy, contentId, status: "published", publishedAt: 9999999999999 });
      const contribution = (await ctx.db.query("editorialContributors").withIndex("by_content_locale_and_role", q => q.eq("contentLocaleId", localized._id).eq("role", "author")).first())!;
      await ctx.db.insert("editorialContributors", { contentLocaleId, authorId: contribution.authorId, role: "author", createdAt: 1 });
    });
    const next = await t.query(api.editorial.queries.listPublishedGuideSlugs, { locale: "fr", paginationOpts: { cursor: first.continueCursor, numItems: 50 } });
    expect(next.page.some(slug => first.page.includes(slug))).toBe(false);
    expect(next.page).not.toContain("new-newest");
    expect(next.page.length).toBe(3);
  });

});
