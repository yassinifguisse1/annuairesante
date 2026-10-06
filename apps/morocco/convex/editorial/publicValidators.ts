import { v } from "convex/values";

import {
  editorialBodyBlockValidator,
  editorialLocaleValidator,
  editorialRoleValidator,
  editorialSearchVisibilityValidator,
} from "./validators";

export const publicLocaleArg = editorialLocaleValidator;

const publicDiscoveryLinkValidator = v.object({
  id: v.string(),
  kind: v.union(
    v.literal("equipment"),
    v.literal("equipment-city"),
    v.literal("home-care-service"),
    v.literal("specialty"),
    v.literal("specialty-city"),
    v.literal("home-care-service-city"),
    v.literal("professional"),
    v.literal("company"),
    v.literal("city"),
  ),
  primarySlug: v.string(),
  citySlug: v.optional(v.string()),
});

export const publicGuideValidator = v.object({
  id: v.string(),
  slug: v.string(),
  role: editorialRoleValidator,
  status: v.literal("published"),
  searchVisibility: editorialSearchVisibilityValidator,
  categoryId: v.string(),
  category: v.object({ id: v.string(), slug: v.string(), name: v.string() }),
  authorId: v.string(),
  publishedAt: v.optional(v.string()),
  updatedAt: v.string(),
  editorialReviewedAt: v.optional(v.string()),
  readingTimeMinutes: v.number(),
  featured: v.boolean(),
  relatedArticleIds: v.array(v.string()),
  relatedEntityLinks: v.array(publicDiscoveryLinkValidator),
  relatedEntityLabels: v.record(v.string(), v.string()),
  title: v.string(),
  excerpt: v.string(),
  introduction: v.string(),
  body: v.array(editorialBodyBlockValidator),
  image: v.object({ src: v.string(), alt: v.string() }),
  seoTitle: v.string(),
  seoDescription: v.string(),
  sources: v.array(
    v.object({
      title: v.string(),
      organization: v.string(),
      url: v.string(),
      publicationDate: v.optional(v.string()),
    }),
  ),
});

export const publicAuthorValidator = v.object({
  id: v.string(),
  slug: v.string(),
  displayName: v.string(),
  type: v.union(v.literal("person"), v.literal("organization")),
  photo: v.object({ src: v.string() }),
  professionalTitle: v.string(),
  biography: v.string(),
  expertiseAreas: v.array(v.string()),
  photoAlt: v.string(),
  linkedProfessionalSlug: v.optional(v.string()),
  linkedCompanySlug: v.optional(v.string()),
  hasLinkedProfessional: v.boolean(),
  hasLinkedCompany: v.boolean(),
});

export const publicCategoryValidator = v.object({
  id: v.string(),
  slug: v.string(),
  name: v.string(),
});
