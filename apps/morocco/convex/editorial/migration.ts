import { v } from "convex/values";

import {
  EDITORIAL_AUTHORS,
  EDITORIAL_CATEGORIES,
  GUIDE_ARTICLES,
} from "../../config/editorial";
import type { ArticleBodyBlock } from "../../domain/editorial";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation } from "../_generated/server";
import { assertPrimaryPillar, editorialError } from "./helpers";

type Counts = { created: number; updated: number; skipped: number };
const countValidator = v.object({
  created: v.number(),
  updated: v.number(),
  skipped: v.number(),
});
const MIGRATION_TIMESTAMP = Date.UTC(2026, 8, 18);

function counts(): Counts {
  return { created: 0, updated: 0, skipped: 0 };
}

function timestamp(value: string | undefined): number | undefined {
  return value ? Date.parse(`${value}T00:00:00.000Z`) : undefined;
}

function mutableBody(
  body: readonly ArticleBodyBlock[],
): Doc<"editorialContentLocales">["body"] {
  return body.map((block) => {
    if (block.type === "list") return { ...block, items: [...block.items] };
    if (block.type === "table") {
      return {
        ...block,
        columns: [...block.columns],
        rows: block.rows.map((row) => [...row]),
      };
    }
    return { ...block };
  });
}

function normalizeForComparison(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeForComparison);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, normalizeForComparison(item)]),
    );
  }
  return value;
}

function same(left: unknown, right: unknown): boolean {
  return (
    JSON.stringify(normalizeForComparison(left)) ===
    JSON.stringify(normalizeForComparison(right))
  );
}

function matchesFields(
  existing: Record<string, unknown>,
  fields: Record<string, unknown>,
): boolean {
  return Object.entries(fields).every(([key, value]) =>
    same(existing[key], value),
  );
}

const entityMappings: Record<
  string,
  readonly {
    targetType: "profession" | "service" | "equipment_type";
    slug: string;
    relationType: "primary" | "related";
  }[]
> = {
  "comment-choisir-lit-medicalise": [
    { targetType: "equipment_type", slug: "lit-medicalise", relationType: "primary" },
  ],
  "comment-choisir-professionnel-sante-domicile": [
    { targetType: "service", slug: "infirmier-a-domicile", relationType: "primary" },
    // Step 11.1 correction: infirmier is a Profession, not a Specialty.
    { targetType: "profession", slug: "infirmier", relationType: "related" },
  ],
  "location-ou-achat-fauteuil-roulant": [
    { targetType: "equipment_type", slug: "fauteuil-roulant", relationType: "primary" },
  ],
  "bien-choisir-fournisseur-oxygene-domicile": [
    { targetType: "equipment_type", slug: "concentrateur-oxygene", relationType: "primary" },
  ],
  "preparer-retour-domicile-apres-hospitalisation": [
    { targetType: "service", slug: "accompagnement-post-operatoire", relationType: "primary" },
  ],
  "preparer-seance-reeducation-domicile": [
    { targetType: "service", slug: "reeducation-a-domicile", relationType: "primary" },
  ],
};

export const migrateExistingGuides = internalMutation({
  args: {},
  returns: v.object({
    categories: countValidator,
    categoryLocales: countValidator,
    authors: countValidator,
    authorLocales: countValidator,
    contents: countValidator,
    contentLocales: countValidator,
    contributors: countValidator,
    entityRelations: countValidator,
    discoveryLinks: countValidator,
    relatedContents: countValidator,
  }),
  handler: async (ctx) => {
    const result = {
      categories: counts(),
      categoryLocales: counts(),
      authors: counts(),
      authorLocales: counts(),
      contents: counts(),
      contentLocales: counts(),
      contributors: counts(),
      entityRelations: counts(),
      discoveryLinks: counts(),
      relatedContents: counts(),
    };
    const categoryIds = new Map<string, Id<"editorialCategories">>();
    const authorIds = new Map<string, Id<"editorialAuthors">>();
    const contentIds = new Map<string, Id<"editorialContents">>();

    for (const [sortOrder, category] of EDITORIAL_CATEGORIES.entries()) {
      const fields = {
        stablePublicSlug: category.slug,
        status: "active" as const,
        sortOrder,
        createdAt: MIGRATION_TIMESTAMP,
        updatedAt: MIGRATION_TIMESTAMP,
      };
      const existing = await ctx.db
        .query("editorialCategories")
        .withIndex("by_slug", (q) => q.eq("stablePublicSlug", category.slug))
        .unique();
      const categoryId = existing
        ? existing._id
        : await ctx.db.insert("editorialCategories", fields);
      if (!existing) result.categories.created += 1;
      else if (matchesFields(existing, fields)) {
        result.categories.skipped += 1;
      } else {
        await ctx.db.patch(existing._id, fields);
        result.categories.updated += 1;
      }
      categoryIds.set(category.id, categoryId);

      for (const locale of ["fr", "ar", "en"] as const) {
        const localizedFields = {
          categoryId,
          locale,
          name: category.translations[locale].name,
          createdAt: MIGRATION_TIMESTAMP,
          updatedAt: MIGRATION_TIMESTAMP,
        };
        const localized = await ctx.db
          .query("editorialCategoryLocales")
          .withIndex("by_category_and_locale", (q) =>
            q.eq("categoryId", categoryId).eq("locale", locale),
          )
          .unique();
        if (!localized) {
          await ctx.db.insert("editorialCategoryLocales", localizedFields);
          result.categoryLocales.created += 1;
        } else if (
          localized.name === localizedFields.name &&
          localized.updatedAt === localizedFields.updatedAt
        ) {
          result.categoryLocales.skipped += 1;
        } else {
          await ctx.db.patch(localized._id, localizedFields);
          result.categoryLocales.updated += 1;
        }
      }
    }

    for (const author of EDITORIAL_AUTHORS) {
      const fields = {
        stablePublicSlug: author.slug,
        displayName: author.displayName,
        type: (author.slug === "equipe-annuaire-sante" ? "organization" : "person") as
          | "organization"
          | "person",
        status: "public" as const,
        photoSrc: author.photo.src,
        createdAt: MIGRATION_TIMESTAMP,
        updatedAt: MIGRATION_TIMESTAMP,
      };
      const existing = await ctx.db
        .query("editorialAuthors")
        .withIndex("by_slug", (q) => q.eq("stablePublicSlug", author.slug))
        .unique();
      const authorId = existing
        ? existing._id
        : await ctx.db.insert("editorialAuthors", fields);
      if (!existing) result.authors.created += 1;
      else if (
        existing.displayName === fields.displayName &&
        existing.type === fields.type &&
        existing.status === fields.status &&
        existing.photoSrc === fields.photoSrc
      ) {
        result.authors.skipped += 1;
      } else {
        await ctx.db.patch(existing._id, fields);
        result.authors.updated += 1;
      }
      authorIds.set(author.id, authorId);

      for (const locale of ["fr", "ar", "en"] as const) {
        const copy = author.translations[locale];
        if (!copy) continue;
        const localizedFields = {
          authorId,
          locale,
          professionalTitle: copy.professionalTitle,
          biography: copy.biography,
          expertiseAreas: [...copy.expertiseAreas],
          photoAlt: copy.photoAlt,
          createdAt: MIGRATION_TIMESTAMP,
          updatedAt: MIGRATION_TIMESTAMP,
        };
        const localized = await ctx.db
          .query("editorialAuthorLocales")
          .withIndex("by_author_and_locale", (q) =>
            q.eq("authorId", authorId).eq("locale", locale),
          )
          .unique();
        if (!localized) {
          await ctx.db.insert("editorialAuthorLocales", localizedFields);
          result.authorLocales.created += 1;
        } else if (
          localized.professionalTitle === localizedFields.professionalTitle &&
          localized.biography === localizedFields.biography &&
          same(localized.expertiseAreas, localizedFields.expertiseAreas) &&
          localized.photoAlt === localizedFields.photoAlt
        ) {
          result.authorLocales.skipped += 1;
        } else {
          await ctx.db.patch(localized._id, localizedFields);
          result.authorLocales.updated += 1;
        }
      }
    }

    // No approved Pillar articles exist yet. Migrating these Guides as
    // Standalone avoids fabricating parents; Step 11.3 may promote them and set
    // a real Pillar atomically once those structural entities exist.
    for (const article of GUIDE_ARTICLES) {
      const categoryId = categoryIds.get(article.categoryId);
      if (!categoryId) editorialError("EDITORIAL_MIGRATION_CATEGORY", "Category missing.");
      const updatedAt = timestamp(article.updatedAt) ?? MIGRATION_TIMESTAMP;
      const fields = {
        stablePublicSlug: article.slug,
        role: "standalone" as const,
        categoryId,
        featured: article.featured,
        createdAt: timestamp(article.publishedAt) ?? updatedAt,
        updatedAt,
      };
      const existing = await ctx.db
        .query("editorialContents")
        .withIndex("by_slug", (q) => q.eq("stablePublicSlug", article.slug))
        .unique();
      await assertPrimaryPillar(ctx, {
        role: fields.role,
        ...(existing ? { id: existing._id } : {}),
      });
      const contentId = existing
        ? existing._id
        : await ctx.db.insert("editorialContents", fields);
      if (!existing) result.contents.created += 1;
      else if (
        existing.role === fields.role &&
        existing.categoryId === fields.categoryId &&
        existing.featured === fields.featured &&
        existing.updatedAt === fields.updatedAt
      ) {
        result.contents.skipped += 1;
      } else {
        await ctx.db.patch(existing._id, fields);
        result.contents.updated += 1;
      }
      contentIds.set(article.id, contentId);

      for (const locale of ["fr", "ar", "en"] as const) {
        const copy = article.translations[locale];
        if (!copy) continue;
        const localeStatus = article.status === "published" ? "published" as const : "draft" as const;
        const localizedFields = {
          contentId,
          locale,
          status: localeStatus,
          searchVisibility: "index" as const,
          title: copy.title,
          excerpt: copy.excerpt,
          introduction: copy.introduction,
          body: mutableBody(copy.body),
          imageSrc: copy.image.src,
          imageAlt: copy.image.alt,
          seoTitle: copy.seoTitle,
          seoDescription: copy.seoDescription,
          readingTimeMinutes: article.readingTimeMinutes,
          relationLabels: Object.entries(copy.relatedEntityLabels).map(
            ([relationKey, label]) => ({ relationKey, label }),
          ),
          ...(localeStatus === "published" && article.publishedAt
            ? { publishedAt: timestamp(article.publishedAt)! }
            : {}),
          contentUpdatedAt: updatedAt,
          createdAt: timestamp(article.publishedAt) ?? updatedAt,
          updatedAt,
        };
        const localized = await ctx.db
          .query("editorialContentLocales")
          .withIndex("by_content_and_locale", (q) =>
            q.eq("contentId", contentId).eq("locale", locale),
          )
          .unique();
        const contentLocaleId = localized
          ? localized._id
          : await ctx.db.insert("editorialContentLocales", localizedFields);
        if (!localized) result.contentLocales.created += 1;
        else if (matchesFields(localized, localizedFields)) {
          result.contentLocales.skipped += 1;
        } else {
          await ctx.db.patch(localized._id, localizedFields);
          result.contentLocales.updated += 1;
        }

        const authorId = authorIds.get(article.authorId);
        if (!authorId) editorialError("EDITORIAL_MIGRATION_AUTHOR", "Author missing.");
        const contribution = await ctx.db
          .query("editorialContributors")
          .withIndex("by_content_locale_author_and_role", (q) =>
            q
              .eq("contentLocaleId", contentLocaleId)
              .eq("authorId", authorId)
              .eq("role", "author"),
          )
          .unique();
        if (!contribution) {
          await ctx.db.insert("editorialContributors", {
            contentLocaleId,
            authorId,
            role: "author",
            createdAt: updatedAt,
          });
          result.contributors.created += 1;
        } else result.contributors.skipped += 1;
      }
    }

    for (const article of GUIDE_ARTICLES) {
      const contentId = contentIds.get(article.id)!;
      for (const mapping of entityMappings[article.slug] ?? []) {
        let targetId:
          | Id<"professions">
          | Id<"services">
          | Id<"equipmentTypes">;
        if (mapping.targetType === "profession") {
          const target = await ctx.db
            .query("professions")
            .withIndex("by_slug", (q) => q.eq("slug", mapping.slug))
            .unique();
          if (!target) editorialError("EDITORIAL_MIGRATION_TARGET", `Missing Profession ${mapping.slug}.`);
          targetId = target._id;
        } else if (mapping.targetType === "service") {
          const target = await ctx.db
            .query("services")
            .withIndex("by_slug", (q) => q.eq("slug", mapping.slug))
            .unique();
          if (!target) editorialError("EDITORIAL_MIGRATION_TARGET", `Missing Service ${mapping.slug}.`);
          targetId = target._id;
        } else {
          const target = await ctx.db
            .query("equipmentTypes")
            .withIndex("by_slug", (q) => q.eq("slug", mapping.slug))
            .unique();
          if (!target) editorialError("EDITORIAL_MIGRATION_TARGET", `Missing Equipment Type ${mapping.slug}.`);
          targetId = target._id;
        }
        const targetKey = `${mapping.targetType}:${mapping.slug}`;
        const existing = await ctx.db
          .query("editorialEntityRelations")
          .withIndex("by_content_and_target_key", (q) =>
            q.eq("contentId", contentId).eq("targetKey", targetKey),
          )
          .unique();
        if (!existing) {
          await ctx.db.insert("editorialEntityRelations", {
            contentId,
            relationType: mapping.relationType,
            targetType: mapping.targetType,
            targetId,
            targetKey,
            createdAt: MIGRATION_TIMESTAMP,
          });
          result.entityRelations.created += 1;
        } else result.entityRelations.skipped += 1;
      }

      for (const [sortOrder, link] of article.relatedEntityLinks.entries()) {
        let target;
        if (link.kind === "equipment" || link.kind === "equipment-city") {
          const equipment = await ctx.db
            .query("equipmentTypes")
            .withIndex("by_slug", (q) => q.eq("slug", link.primarySlug))
            .unique();
          if (!equipment) editorialError("EDITORIAL_MIGRATION_DISCOVERY", `Missing Equipment Type ${link.primarySlug}.`);
          if (link.kind === "equipment-city") {
            const city = await ctx.db
              .query("cities")
              .withIndex("by_slug", (q) => q.eq("slug", link.citySlug!))
              .unique();
            if (!city) editorialError("EDITORIAL_MIGRATION_DISCOVERY", `Missing City ${link.citySlug}.`);
            target = { kind: "equipment-city" as const, equipmentTypeId: equipment._id, cityId: city._id };
          } else target = { kind: "equipment" as const, equipmentTypeId: equipment._id };
        } else if (link.kind === "home-care-service") {
          const service = await ctx.db
            .query("services")
            .withIndex("by_slug", (q) => q.eq("slug", link.primarySlug))
            .unique();
          if (!service) editorialError("EDITORIAL_MIGRATION_DISCOVERY", `Missing Service ${link.primarySlug}.`);
          target = { kind: "service" as const, serviceId: service._id };
        } else if (link.kind === "specialty") {
          // The only legacy Specialty link is the known nurse modeling error;
          // its semantic relation is corrected above and no invalid CTA is kept.
          continue;
        } else {
          continue;
        }
        const existing = await ctx.db
          .query("editorialDiscoveryLinks")
          .withIndex("by_content_and_key", (q) =>
            q.eq("contentId", contentId).eq("relationKey", link.id),
          )
          .unique();
        if (!existing) {
          await ctx.db.insert("editorialDiscoveryLinks", {
            contentId,
            relationKey: link.id,
            priority: sortOrder === 0 ? "primary" : "secondary",
            target,
            sortOrder,
            createdAt: MIGRATION_TIMESTAMP,
            updatedAt: MIGRATION_TIMESTAMP,
          });
          result.discoveryLinks.created += 1;
        } else result.discoveryLinks.skipped += 1;
      }

      for (const [sortOrder, relatedFixtureId] of article.relatedArticleIds.entries()) {
        const relatedContentId = contentIds.get(relatedFixtureId);
        if (!relatedContentId) continue;
        const existing = await ctx.db
          .query("editorialRelatedContents")
          .withIndex("by_content_and_related", (q) =>
            q.eq("contentId", contentId).eq("relatedContentId", relatedContentId),
          )
          .unique();
        if (!existing) {
          await ctx.db.insert("editorialRelatedContents", {
            contentId,
            relatedContentId,
            sortOrder,
            createdAt: MIGRATION_TIMESTAMP,
          });
          result.relatedContents.created += 1;
        } else result.relatedContents.skipped += 1;
      }
    }

    return result;
  },
});
