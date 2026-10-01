import { v } from "convex/values";

export const editorialLocaleValidator = v.union(
  v.literal("fr"),
  v.literal("ar"),
  v.literal("en"),
);

export const editorialRoleValidator = v.union(
  v.literal("pillar"),
  v.literal("cluster"),
  v.literal("standalone"),
);

export const editorialLocaleStatusValidator = v.union(
  v.literal("draft"),
  v.literal("in_review"),
  v.literal("published"),
  v.literal("archived"),
);

export const editorialSearchVisibilityValidator = v.union(
  v.literal("index"),
  v.literal("noindex"),
);

export const editorialAuthorTypeValidator = v.union(
  v.literal("person"),
  v.literal("organization"),
);

export const editorialAuthorStatusValidator = v.union(
  v.literal("public"),
  v.literal("private"),
  v.literal("archived"),
);

export const editorialContributorRoleValidator = v.union(
  v.literal("author"),
  v.literal("reviewer"),
);

export const editorialRelationTypeValidator = v.union(
  v.literal("primary"),
  v.literal("related"),
);

export const editorialEntityTypeValidator = v.union(
  v.literal("profession"),
  v.literal("specialty"),
  v.literal("service_category"),
  v.literal("service"),
  v.literal("company_category"),
  v.literal("equipment_category"),
  v.literal("equipment_type"),
  v.literal("region"),
  v.literal("province_prefecture"),
  v.literal("city"),
);

export const editorialBodyBlockValidator = v.union(
  v.object({
    type: v.literal("heading"),
    level: v.union(v.literal(2), v.literal(3)),
    id: v.string(),
    text: v.string(),
  }),
  v.object({ type: v.literal("paragraph"), text: v.string() }),
  v.object({
    type: v.literal("list"),
    style: v.union(v.literal("ordered"), v.literal("unordered")),
    items: v.array(v.string()),
  }),
  v.object({
    type: v.literal("callout"),
    title: v.string(),
    text: v.string(),
  }),
  v.object({
    type: v.literal("quote"),
    text: v.string(),
    attribution: v.optional(v.string()),
  }),
  v.object({
    type: v.literal("table"),
    caption: v.string(),
    columns: v.array(v.string()),
    rows: v.array(v.array(v.string())),
  }),
);

export const editorialDiscoveryTargetValidator = v.union(
  v.object({ kind: v.literal("professionals-hub") }),
  v.object({ kind: v.literal("companies-hub") }),
  v.object({ kind: v.literal("equipment-hub") }),
  v.object({ kind: v.literal("home-care-hub") }),
  v.object({ kind: v.literal("cities-hub") }),
  v.object({ kind: v.literal("specialty"), specialtyId: v.id("specialties") }),
  v.object({ kind: v.literal("service"), serviceId: v.id("services") }),
  v.object({
    kind: v.literal("equipment"),
    equipmentTypeId: v.id("equipmentTypes"),
  }),
  v.object({ kind: v.literal("city"), cityId: v.id("cities") }),
  v.object({
    kind: v.literal("specialty-city"),
    specialtyId: v.id("specialties"),
    cityId: v.id("cities"),
  }),
  v.object({
    kind: v.literal("service-city"),
    serviceId: v.id("services"),
    cityId: v.id("cities"),
  }),
  v.object({
    kind: v.literal("equipment-city"),
    equipmentTypeId: v.id("equipmentTypes"),
    cityId: v.id("cities"),
  }),
  v.object({
    kind: v.literal("professional"),
    professionalId: v.id("professionals"),
  }),
  v.object({ kind: v.literal("company"), companyId: v.id("companies") }),
);

export const editorialContentFieldsValidator = v.object({
  stablePublicSlug: v.string(),
  role: editorialRoleValidator,
  primaryPillarId: v.optional(v.id("editorialContents")),
  categoryId: v.id("editorialCategories"),
  featured: v.boolean(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialContentLocaleFieldsValidator = v.object({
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
  relationLabels: v.array(
    v.object({ relationKey: v.string(), label: v.string() }),
  ),
  publishedAt: v.optional(v.number()),
  contentUpdatedAt: v.number(),
  editorialReviewedAt: v.optional(v.number()),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialCategoryFieldsValidator = v.object({
  stablePublicSlug: v.string(),
  status: v.union(v.literal("active"), v.literal("archived")),
  sortOrder: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialCategoryLocaleFieldsValidator = v.object({
  categoryId: v.id("editorialCategories"),
  locale: editorialLocaleValidator,
  name: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialAuthorFieldsValidator = v.object({
  stablePublicSlug: v.string(),
  displayName: v.string(),
  type: editorialAuthorTypeValidator,
  status: editorialAuthorStatusValidator,
  photoSrc: v.optional(v.string()),
  linkedProfessionalId: v.optional(v.id("professionals")),
  linkedCompanyId: v.optional(v.id("companies")),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialAuthorLocaleFieldsValidator = v.object({
  authorId: v.id("editorialAuthors"),
  locale: editorialLocaleValidator,
  professionalTitle: v.string(),
  biography: v.string(),
  expertiseAreas: v.array(v.string()),
  photoAlt: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialContributorFieldsValidator = v.object({
  contentLocaleId: v.id("editorialContentLocales"),
  authorId: v.id("editorialAuthors"),
  role: editorialContributorRoleValidator,
  createdAt: v.number(),
});

export const editorialSourceFieldsValidator = v.object({
  contentLocaleId: v.id("editorialContentLocales"),
  title: v.string(),
  publisher: v.string(),
  url: v.string(),
  publicationDate: v.optional(v.string()),
  accessedAt: v.optional(v.number()),
  sortOrder: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialEntityRelationFieldsValidator = v.object({
  contentId: v.id("editorialContents"),
  relationType: editorialRelationTypeValidator,
  targetType: editorialEntityTypeValidator,
  targetId: v.union(
    v.id("professions"),
    v.id("specialties"),
    v.id("serviceCategories"),
    v.id("services"),
    v.id("companyCategories"),
    v.id("equipmentCategories"),
    v.id("equipmentTypes"),
    v.id("regions"),
    v.id("provincesPrefectures"),
    v.id("cities"),
  ),
  targetKey: v.string(),
  createdAt: v.number(),
});

export const editorialDiscoveryLinkFieldsValidator = v.object({
  contentId: v.id("editorialContents"),
  relationKey: v.string(),
  priority: v.union(v.literal("primary"), v.literal("secondary")),
  target: editorialDiscoveryTargetValidator,
  sortOrder: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const editorialRelatedContentFieldsValidator = v.object({
  contentId: v.id("editorialContents"),
  relatedContentId: v.id("editorialContents"),
  sortOrder: v.number(),
  createdAt: v.number(),
});
