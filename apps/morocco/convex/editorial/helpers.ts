import { isValidSlug } from "@annuaire-sante/seo/slug";
import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export function editorialError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export function assertSafeHttpUrl(value: string): string {
  const trimmed = value.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return editorialError("EDITORIAL_INVALID_SOURCE_URL", "Source URL is invalid.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return editorialError(
      "EDITORIAL_UNSAFE_SOURCE_URL",
      "Source URLs must use HTTP or HTTPS.",
    );
  }
  return url.toString();
}

export function assertContentRoleInvariant(input: {
  id?: Id<"editorialContents">;
  role: "pillar" | "cluster" | "standalone";
  primaryPillarId?: Id<"editorialContents">;
}): void {
  if (input.role === "cluster" && !input.primaryPillarId) {
    editorialError(
      "EDITORIAL_CLUSTER_REQUIRES_PILLAR",
      "A Cluster requires exactly one primary Pillar.",
    );
  }
  if (input.role !== "cluster" && input.primaryPillarId) {
    editorialError(
      "EDITORIAL_PARENT_NOT_ALLOWED",
      "Only a Cluster may have a primary Pillar.",
    );
  }
  if (input.id && input.id === input.primaryPillarId) {
    editorialError(
      "EDITORIAL_SELF_PARENT",
      "Editorial content cannot be its own primary Pillar.",
    );
  }
}

export async function assertPrimaryPillar(
  ctx: Pick<MutationCtx, "db">,
  input: {
    id?: Id<"editorialContents">;
    role: "pillar" | "cluster" | "standalone";
    primaryPillarId?: Id<"editorialContents">;
  },
): Promise<void> {
  assertContentRoleInvariant(input);
  if (!input.primaryPillarId) return;
  const parent = await ctx.db.get(input.primaryPillarId);
  if (!parent || parent.role !== "pillar") {
    editorialError(
      "EDITORIAL_INVALID_PILLAR",
      "A Cluster parent must exist and have the Pillar role.",
    );
  }
}

export function dateOnly(timestamp: number | undefined): string | undefined {
  return timestamp === undefined
    ? undefined
    : new Date(timestamp).toISOString().slice(0, 10);
}

type ReadCtx = Pick<QueryCtx, "db">;

async function projectDiscoveryTarget(
  ctx: ReadCtx,
  target: Doc<"editorialDiscoveryLinks">["target"],
) {
  switch (target.kind) {
    case "professionals-hub":
    case "companies-hub":
    case "equipment-hub":
    case "home-care-hub":
    case "cities-hub":
      // The existing Guide UI accepts entity-detail CTAs only. Hub targets are
      // retained structurally for Step 11.3/11.5 but omitted from this legacy
      // compatibility projection until its route renderer supports them.
      return null;
    case "specialty": {
      const item = await ctx.db.get(target.specialtyId);
      return item?.status === "active" ? { kind: target.kind, primarySlug: item.slug } : null;
    }
    case "service": {
      const item = await ctx.db.get(target.serviceId);
      const category = item ? await ctx.db.get(item.serviceCategoryId) : null;
      return item?.status === "active" && category?.status === "active" ? { kind: "home-care-service" as const, primarySlug: item.slug } : null;
    }
    case "equipment": {
      const item = await ctx.db.get(target.equipmentTypeId);
      const category = item ? await ctx.db.get(item.equipmentCategoryId) : null;
      return item?.status === "active" && category?.status === "active" ? { kind: target.kind, primarySlug: item.slug } : null;
    }
    case "city": {
      const item = await ctx.db.get(target.cityId);
      return item?.status === "active" ? { kind: target.kind, primarySlug: item.slug } : null;
    }
    case "specialty-city": {
      const [item, city] = await Promise.all([
        ctx.db.get(target.specialtyId),
        ctx.db.get(target.cityId),
      ]);
      return item?.status === "active" && city?.status === "active"
        ? { kind: "specialty-city" as const, primarySlug: item.slug, citySlug: city.slug }
        : null;
    }
    case "service-city": {
      const [item, city] = await Promise.all([
        ctx.db.get(target.serviceId),
        ctx.db.get(target.cityId),
      ]);
      const category = item ? await ctx.db.get(item.serviceCategoryId) : null;
      return item?.status === "active" && city?.status === "active" && category?.status === "active"
        ? { kind: "home-care-service-city" as const, primarySlug: item.slug, citySlug: city.slug }
        : null;
    }
    case "equipment-city": {
      const [item, city] = await Promise.all([
        ctx.db.get(target.equipmentTypeId),
        ctx.db.get(target.cityId),
      ]);
      const category = item ? await ctx.db.get(item.equipmentCategoryId) : null;
      return item?.status === "active" && city?.status === "active" && category?.status === "active"
        ? { kind: target.kind, primarySlug: item.slug, citySlug: city.slug }
        : null;
    }
    case "professional": {
      const item = await ctx.db.get(target.professionalId);
      return item?.profileStatus === "published" ? { kind: target.kind, primarySlug: item.slug } : null;
    }
    case "company": {
      const item = await ctx.db.get(target.companyId);
      return item?.profileStatus === "published" ? { kind: target.kind, primarySlug: item.slug } : null;
    }
  }
}

export async function resolvePublicGuide(ctx: ReadCtx, localeRecord: Doc<"editorialContentLocales">) {
  if (localeRecord.status !== "published") return null;
  const content = await ctx.db.get(localeRecord.contentId);
  if (!content) return null;
  if (content.role === "cluster") {
    if (!content.primaryPillarId || content.primaryPillarId === content._id) return null;
    const parent = await ctx.db.get(content.primaryPillarId);
    if (!parent || parent.role !== "pillar") return null;
  } else if (content.primaryPillarId) return null;
  const category = await ctx.db.get(content.categoryId);
  if (!category || category.status !== "active") return null;
  const categoryLocale = await ctx.db
    .query("editorialCategoryLocales")
    .withIndex("by_category_and_locale", (q) =>
      q.eq("categoryId", category._id).eq("locale", localeRecord.locale),
    )
    .unique();
  if (!categoryLocale) return null;

  const authorContribution = await ctx.db
    .query("editorialContributors")
    .withIndex("by_content_locale_and_role", (q) =>
      q.eq("contentLocaleId", localeRecord._id).eq("role", "author"),
    )
    .first();
  if (!authorContribution) return null;
  const author = await ctx.db.get(authorContribution.authorId);
  if (!author || author.status !== "public") return null;

  const authorLocale = await ctx.db.query("editorialAuthorLocales")
    .withIndex("by_author_and_locale", (q) => q.eq("authorId", author._id).eq("locale", localeRecord.locale))
    .unique();
  if (!authorLocale) return null;
  return { localeRecord, content, category, categoryLocale, author, authorLocale };
}

export async function projectPublicGuide(
  ctx: ReadCtx,
  localeRecord: Doc<"editorialContentLocales">,
  eligibility?: NonNullable<Awaited<ReturnType<typeof resolvePublicGuide>>>,
) {
  const resolved = eligibility ?? await resolvePublicGuide(ctx, localeRecord);
  if (!resolved) return null;
  const { content, category, categoryLocale, author } = resolved;

  const [sources, links] = await Promise.all([
    ctx.db
      .query("editorialSources")
      .withIndex("by_content_locale_and_sort_order", (q) =>
        q.eq("contentLocaleId", localeRecord._id),
      )
      .take(64),
    ctx.db
      .query("editorialDiscoveryLinks")
      .withIndex("by_content_and_sort_order", (q) =>
        q.eq("contentId", content._id),
      )
      .take(24),
  ]);
  const projectedLinks = (
    await Promise.all(
      links.map(async (link) => {
        const target = await projectDiscoveryTarget(ctx, link.target);
        return target && isValidSlug(target.primarySlug) && (!("citySlug" in target) || isValidSlug(target.citySlug))
          ? { id: link.relationKey, ...target }
          : null;
      }),
    )
  ).filter((item) => item !== null);

  return {
    id: content.stablePublicSlug,
    slug: content.stablePublicSlug,
    role: content.role,
    status: "published" as const,
    searchVisibility: localeRecord.searchVisibility,
    categoryId: category.stablePublicSlug,
    category: {
      id: category.stablePublicSlug,
      slug: category.stablePublicSlug,
      name: categoryLocale.name,
    },
    authorId: author.stablePublicSlug,
    updatedAt: dateOnly(localeRecord.contentUpdatedAt)!,
    ...(localeRecord.publishedAt !== undefined
      ? { publishedAt: dateOnly(localeRecord.publishedAt)! }
      : {}),
    ...(localeRecord.editorialReviewedAt !== undefined
      ? { editorialReviewedAt: dateOnly(localeRecord.editorialReviewedAt)! }
      : {}),
    readingTimeMinutes: localeRecord.readingTimeMinutes,
    featured: content.featured,
    relatedArticleIds: [] as string[],
    relatedEntityLinks: projectedLinks,
    relatedEntityLabels: Object.fromEntries(
      localeRecord.relationLabels.map(({ relationKey, label }) => [relationKey, label]),
    ),
    title: localeRecord.title,
    excerpt: localeRecord.excerpt,
    introduction: localeRecord.introduction,
    body: localeRecord.body,
    image: { src: localeRecord.imageSrc, alt: localeRecord.imageAlt },
    seoTitle: localeRecord.seoTitle,
    seoDescription: localeRecord.seoDescription,
    sources: sources.map((source) => ({
      title: source.title,
      organization: source.publisher,
      url: source.url,
      ...(source.publicationDate ? { publicationDate: source.publicationDate } : {}),
    })),
  };
}

export async function projectPublicAuthor(
  ctx: ReadCtx,
  author: Doc<"editorialAuthors">,
  locale: "fr" | "ar" | "en",
) {
  if (author.status !== "public") return null;
  const localized = await ctx.db
    .query("editorialAuthorLocales")
    .withIndex("by_author_and_locale", (q) =>
      q.eq("authorId", author._id).eq("locale", locale),
    )
    .unique();
  if (!localized) return null;
  const [professional, company] = await Promise.all([
    author.linkedProfessionalId ? ctx.db.get(author.linkedProfessionalId) : null,
    author.linkedCompanyId ? ctx.db.get(author.linkedCompanyId) : null,
  ]);
  const linkedProfessionalSlug = professional?.profileStatus === "published" && isValidSlug(professional.slug) ? professional.slug : undefined;
  const linkedCompanySlug = company?.profileStatus === "published" && isValidSlug(company.slug) ? company.slug : undefined;
  return {
    id: author.stablePublicSlug,
    slug: author.stablePublicSlug,
    displayName: author.displayName,
    type: author.type,
    photo: { src: author.photoSrc ?? "" },
    professionalTitle: localized.professionalTitle,
    biography: localized.biography,
    expertiseAreas: localized.expertiseAreas,
    photoAlt: localized.photoAlt,
    ...(linkedProfessionalSlug ? { linkedProfessionalSlug } : {}),
    ...(linkedCompanySlug ? { linkedCompanySlug } : {}),
    hasLinkedProfessional: linkedProfessionalSlug !== undefined,
    hasLinkedCompany: linkedCompanySlug !== undefined,
  };
}
