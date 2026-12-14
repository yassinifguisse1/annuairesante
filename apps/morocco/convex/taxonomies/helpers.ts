import { assertValidSlug } from "@annuaire-sante/seo/slug";
import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { REVIEWED_EQUIPMENT_TYPES, REVIEWED_SERVICES, REVIEWED_SPECIALTIES } from "./data/reviewed";
import type { TaxonomyStatus } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

const MAXIMUM_KEY_LENGTH = 96;
const MAXIMUM_NAME_LENGTH = 160;
const MAXIMUM_SORT_ORDER = 1_000_000;
const TAXONOMY_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function taxonomyError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

function normalizeText(value: string): string {
  return value.trim().replaceAll(/\s+/g, " ");
}

export function sanitizeTaxonomyKey(value: string): string {
  const key = value.trim();
  if (
    key.length === 0 ||
    key.length > MAXIMUM_KEY_LENGTH ||
    !TAXONOMY_KEY_PATTERN.test(key)
  ) {
    taxonomyError(
      "INVALID_TAXONOMY_KEY",
      "Key must be lowercase ASCII text containing only letters, numbers, and single hyphens.",
    );
  }
  return key;
}

export function sanitizeTaxonomySlug(value: string): string {
  const slug = value.trim();
  try {
    return assertValidSlug(slug);
  } catch {
    taxonomyError(
      "INVALID_TAXONOMY_SLUG",
      "Slug must be lowercase, ASCII-safe, human-readable, and hyphen-separated.",
    );
  }
}

export function sanitizeTaxonomyName(value: string, field: string): string {
  const name = normalizeText(value);
  if (name.length === 0 || name.length > MAXIMUM_NAME_LENGTH) {
    taxonomyError(
      "INVALID_TAXONOMY_NAME",
      `${field} must contain between 1 and ${MAXIMUM_NAME_LENGTH} characters.`,
    );
  }
  return name;
}

export function sanitizeTaxonomySortOrder(value: number): number;
export function sanitizeTaxonomySortOrder(value: undefined): undefined;
export function sanitizeTaxonomySortOrder(
  value: number | undefined,
): number | undefined;
export function sanitizeTaxonomySortOrder(value: number | undefined) {
  if (value === undefined) return undefined;
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAXIMUM_SORT_ORDER
  ) {
    taxonomyError(
      "INVALID_TAXONOMY_SORT_ORDER",
      `sortOrder must be an integer between 0 and ${MAXIMUM_SORT_ORDER}.`,
    );
  }
  return value;
}

export function assertTaxonomyMutable(record: { status: TaxonomyStatus }) {
  if (record.status === "archived") {
    taxonomyError(
      "ARCHIVED_TAXONOMY_IMMUTABLE",
      "Archived taxonomy records cannot be modified or reactivated.",
    );
  }
}

export async function requireProfession(
  ctx: DatabaseCtx,
  professionId: Id<"professions">,
): Promise<Doc<"professions">> {
  const profession = await ctx.db.get("professions", professionId);
  if (profession === null) {
    taxonomyError("PROFESSION_NOT_FOUND", "Profession was not found.");
  }
  return profession;
}

export async function requireSpecialty(
  ctx: DatabaseCtx,
  specialtyId: Id<"specialties">,
): Promise<Doc<"specialties">> {
  const specialty = await ctx.db.get("specialties", specialtyId);
  if (specialty === null) {
    taxonomyError("SPECIALTY_NOT_FOUND", "Specialty was not found.");
  }
  return specialty;
}

export async function requireProfessionSpecialty(
  ctx: DatabaseCtx,
  professionSpecialtyId: Id<"professionSpecialties">,
): Promise<Doc<"professionSpecialties">> {
  const relationship = await ctx.db.get(
    "professionSpecialties",
    professionSpecialtyId,
  );
  if (relationship === null) {
    taxonomyError(
      "PROFESSION_SPECIALTY_NOT_FOUND",
      "Profession-specialty relationship was not found.",
    );
  }
  return relationship;
}

export async function requireServiceCategory(
  ctx: DatabaseCtx,
  serviceCategoryId: Id<"serviceCategories">,
): Promise<Doc<"serviceCategories">> {
  const category = await ctx.db.get("serviceCategories", serviceCategoryId);
  if (category === null) {
    taxonomyError(
      "SERVICE_CATEGORY_NOT_FOUND",
      "Service category was not found.",
    );
  }
  return category;
}

export async function requireService(
  ctx: DatabaseCtx,
  serviceId: Id<"services">,
): Promise<Doc<"services">> {
  const service = await ctx.db.get("services", serviceId);
  if (service === null) {
    taxonomyError("SERVICE_NOT_FOUND", "Service was not found.");
  }
  return service;
}

export async function requireCompanyCategory(
  ctx: DatabaseCtx,
  companyCategoryId: Id<"companyCategories">,
): Promise<Doc<"companyCategories">> {
  const category = await ctx.db.get("companyCategories", companyCategoryId);
  if (category === null) {
    taxonomyError(
      "COMPANY_CATEGORY_NOT_FOUND",
      "Company category was not found.",
    );
  }
  return category;
}

export async function requireEquipmentCategory(
  ctx: DatabaseCtx,
  equipmentCategoryId: Id<"equipmentCategories">,
): Promise<Doc<"equipmentCategories">> {
  const category = await ctx.db.get(
    "equipmentCategories",
    equipmentCategoryId,
  );
  if (category === null) {
    taxonomyError(
      "EQUIPMENT_CATEGORY_NOT_FOUND",
      "Equipment category was not found.",
    );
  }
  return category;
}

export async function requireEquipmentType(
  ctx: DatabaseCtx,
  equipmentTypeId: Id<"equipmentTypes">,
): Promise<Doc<"equipmentTypes">> {
  const equipmentType = await ctx.db.get("equipmentTypes", equipmentTypeId);
  if (equipmentType === null) {
    taxonomyError(
      "EQUIPMENT_TYPE_NOT_FOUND",
      "Equipment type was not found.",
    );
  }
  return equipmentType;
}

function assertUniqueRecord(
  existing: { _id: string } | null,
  ignoredId: string | undefined,
  field: "key" | "slug",
) {
  if (existing !== null && existing._id !== ignoredId) {
    taxonomyError(
      "DUPLICATE_TAXONOMY_IDENTITY",
      `This taxonomy ${field} is already in use.`,
    );
  }
}

export async function ensureUniqueProfessionIdentity(
  ctx: DatabaseCtx,
  key: string,
  slug: string,
  ignoredId?: Id<"professions">,
) {
  const [byKey, bySlug] = await Promise.all([
    ctx.db
      .query("professions")
      .withIndex("by_key", (index) => index.eq("key", key))
      .unique(),
    ctx.db
      .query("professions")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique(),
  ]);
  assertUniqueRecord(byKey, ignoredId, "key");
  assertUniqueRecord(bySlug, ignoredId, "slug");
}

export async function ensureUniqueSpecialtyIdentity(
  ctx: DatabaseCtx,
  key: string,
  slug: string,
  ignoredId?: Id<"specialties">,
) {
  const [byKey, bySlug] = await Promise.all([
    ctx.db
      .query("specialties")
      .withIndex("by_key", (index) => index.eq("key", key))
      .unique(),
    ctx.db
      .query("specialties")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique(),
  ]);
  assertUniqueRecord(byKey, ignoredId, "key");
  assertUniqueRecord(bySlug, ignoredId, "slug");
}

export async function ensureUniqueServiceCategoryIdentity(
  ctx: DatabaseCtx,
  key: string,
  slug: string,
  ignoredId?: Id<"serviceCategories">,
) {
  const [byKey, bySlug] = await Promise.all([
    ctx.db
      .query("serviceCategories")
      .withIndex("by_key", (index) => index.eq("key", key))
      .unique(),
    ctx.db
      .query("serviceCategories")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique(),
  ]);
  assertUniqueRecord(byKey, ignoredId, "key");
  assertUniqueRecord(bySlug, ignoredId, "slug");
}

export async function ensureUniqueServiceIdentity(
  ctx: DatabaseCtx,
  key: string,
  slug: string,
  ignoredId?: Id<"services">,
) {
  const [byKey, bySlug] = await Promise.all([
    ctx.db
      .query("services")
      .withIndex("by_key", (index) => index.eq("key", key))
      .unique(),
    ctx.db
      .query("services")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique(),
  ]);
  assertUniqueRecord(byKey, ignoredId, "key");
  assertUniqueRecord(bySlug, ignoredId, "slug");
}

export async function ensureUniqueCompanyCategoryIdentity(
  ctx: DatabaseCtx,
  key: string,
  slug: string,
  ignoredId?: Id<"companyCategories">,
) {
  const [byKey, bySlug] = await Promise.all([
    ctx.db
      .query("companyCategories")
      .withIndex("by_key", (index) => index.eq("key", key))
      .unique(),
    ctx.db
      .query("companyCategories")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique(),
  ]);
  assertUniqueRecord(byKey, ignoredId, "key");
  assertUniqueRecord(bySlug, ignoredId, "slug");
}

export async function ensureUniqueEquipmentCategoryIdentity(
  ctx: DatabaseCtx,
  key: string,
  slug: string,
  ignoredId?: Id<"equipmentCategories">,
) {
  const [byKey, bySlug] = await Promise.all([
    ctx.db
      .query("equipmentCategories")
      .withIndex("by_key", (index) => index.eq("key", key))
      .unique(),
    ctx.db
      .query("equipmentCategories")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique(),
  ]);
  assertUniqueRecord(byKey, ignoredId, "key");
  assertUniqueRecord(bySlug, ignoredId, "slug");
}

export async function ensureUniqueEquipmentTypeIdentity(
  ctx: DatabaseCtx,
  key: string,
  slug: string,
  ignoredId?: Id<"equipmentTypes">,
) {
  const [byKey, bySlug] = await Promise.all([
    ctx.db
      .query("equipmentTypes")
      .withIndex("by_key", (index) => index.eq("key", key))
      .unique(),
    ctx.db
      .query("equipmentTypes")
      .withIndex("by_slug", (index) => index.eq("slug", slug))
      .unique(),
  ]);
  assertUniqueRecord(byKey, ignoredId, "key");
  assertUniqueRecord(bySlug, ignoredId, "slug");
}

export async function validateProfessionSpecialtyParents(
  ctx: DatabaseCtx,
  args: {
    professionId: Id<"professions">;
    specialtyId: Id<"specialties">;
    status: TaxonomyStatus;
  },
) {
  const [profession, specialty] = await Promise.all([
    requireProfession(ctx, args.professionId),
    requireSpecialty(ctx, args.specialtyId),
  ]);
  if (
    args.status === "active" &&
    (profession.status === "archived" || specialty.status === "archived")
  ) {
    taxonomyError(
      "ARCHIVED_RELATIONSHIP_PARENT",
      "An active profession-specialty relationship cannot reference an archived record.",
    );
  }
  return { profession, specialty };
}

export async function validateServiceParent(
  ctx: DatabaseCtx,
  serviceCategoryId: Id<"serviceCategories">,
  status: TaxonomyStatus,
) {
  const category = await requireServiceCategory(ctx, serviceCategoryId);
  if (category.status === "archived") {
    taxonomyError(
      "ARCHIVED_SERVICE_CATEGORY",
      "An archived service category cannot receive a service.",
    );
  }
  if (status === "active" && category.status !== "active") {
    taxonomyError(
      "INACTIVE_SERVICE_CATEGORY",
      "An active service requires an active service category.",
    );
  }
  return category;
}

export async function validateEquipmentParent(
  ctx: DatabaseCtx,
  equipmentCategoryId: Id<"equipmentCategories">,
  status: TaxonomyStatus,
) {
  const category = await requireEquipmentCategory(ctx, equipmentCategoryId);
  if (category.status === "archived") {
    taxonomyError(
      "ARCHIVED_EQUIPMENT_CATEGORY",
      "An archived equipment category cannot receive an equipment type.",
    );
  }
  if (status === "active" && category.status !== "active") {
    taxonomyError(
      "INACTIVE_EQUIPMENT_CATEGORY",
      "An active equipment type requires an active equipment category.",
    );
  }
  return category;
}

export async function ensureUniqueProfessionSpecialty(
  ctx: DatabaseCtx,
  professionId: Id<"professions">,
  specialtyId: Id<"specialties">,
) {
  const existing = await ctx.db
    .query("professionSpecialties")
    .withIndex("by_profession_and_specialty", (index) =>
      index.eq("professionId", professionId).eq("specialtyId", specialtyId),
    )
    .unique();
  if (existing !== null) {
    taxonomyError(
      "DUPLICATE_PROFESSION_SPECIALTY",
      "This profession-specialty relationship already exists.",
    );
  }
}

export async function assertProfessionCanBeArchived(
  ctx: DatabaseCtx,
  professionId: Id<"professions">,
) {
  const [activeRelationship, professionalAssignment] = await Promise.all([
    ctx.db
      .query("professionSpecialties")
      .withIndex("by_profession_and_status", (index) =>
        index.eq("professionId", professionId).eq("status", "active"),
      )
      .take(1),
    ctx.db
      .query("professionalProfessions")
      .withIndex("by_profession_and_status", (index) =>
        index.eq("professionId", professionId).eq("status", "active"),
      )
      .take(1),
  ]);
  if (activeRelationship.length > 0) {
    taxonomyError(
      "ACTIVE_SPECIALTY_RELATIONSHIPS",
      "Archive active profession-specialty relationships first.",
    );
  }
  if (professionalAssignment.length > 0) {
    taxonomyError(
      "ACTIVE_PROFESSIONAL_PROFESSIONS",
      "Archive active Professional profession assignments first.",
    );
  }
}

export async function assertSpecialtyCanBeArchived(
  ctx: DatabaseCtx,
  specialtyId: Id<"specialties">,
) {
  const [activeRelationship, professionalAssignment] = await Promise.all([
    ctx.db
      .query("professionSpecialties")
      .withIndex("by_specialty_and_status", (index) =>
        index.eq("specialtyId", specialtyId).eq("status", "active"),
      )
      .take(1),
    ctx.db
      .query("professionalSpecialties")
      .withIndex("by_specialty_and_status", (index) =>
        index.eq("specialtyId", specialtyId).eq("status", "active"),
      )
      .take(1),
  ]);
  if (activeRelationship.length > 0) {
    taxonomyError(
      "ACTIVE_PROFESSION_RELATIONSHIPS",
      "Archive active profession-specialty relationships first.",
    );
  }
  if (professionalAssignment.length > 0) {
    taxonomyError(
      "ACTIVE_PROFESSIONAL_SPECIALTIES",
      "Archive active Professional specialty assignments first.",
    );
  }
}

export async function assertServiceCanBeArchived(
  ctx: DatabaseCtx,
  serviceId: Id<"services">,
) {
  const [professionalAssignment, companyAssignment] = await Promise.all([
    ctx.db.query("professionalServices").withIndex("by_service_and_status", (index) =>
      index.eq("serviceId", serviceId).eq("status", "active")).first(),
    ctx.db.query("companyServices").withIndex("by_service_and_status", (index) =>
      index.eq("serviceId", serviceId).eq("status", "active")).first(),
  ]);
  if (professionalAssignment) {
    taxonomyError(
      "ACTIVE_PROFESSIONAL_SERVICES",
      "Archive active Professional service assignments first.",
    );
  }
  if (companyAssignment) {
    taxonomyError("ACTIVE_COMPANY_SERVICES", "This service has active Company assignments.");
  }
}

export async function assertCompanyCategoryCanBeDisabled(ctx: DatabaseCtx, categoryId: Id<"companyCategories">) {
  const assignment = await ctx.db.query("companyCategoryLinks").withIndex("by_category_and_status", (index) =>
    index.eq("companyCategoryId", categoryId).eq("status", "active")).first();
  if (assignment) taxonomyError("ACTIVE_COMPANY_CATEGORIES", "This category has active Company assignments.");
}

export async function assertEquipmentTypeCanBeDisabled(ctx: DatabaseCtx, equipmentTypeId: Id<"equipmentTypes">) {
  const assignment = await ctx.db.query("companyEquipment").withIndex("by_equipment_type_and_status", (index) =>
    index.eq("equipmentTypeId", equipmentTypeId).eq("status", "active")).first();
  if (assignment) taxonomyError("ACTIVE_COMPANY_EQUIPMENT", "This equipment type has active Company assignments.");
}

export async function assertCompatibilityCanBeDisabled(ctx: DatabaseCtx, relationship: Doc<"professionSpecialties">) {
  const assignment = await ctx.db.query("professionalSpecialties").withIndex("by_profession_and_specialty_and_status", (index) => index
    .eq("professionId", relationship.professionId).eq("specialtyId", relationship.specialtyId).eq("status", "active")).first();
  if (assignment) taxonomyError("ACTIVE_PROFESSIONAL_SPECIALTIES", "This compatibility relationship has active Professional assignments.");
}

const reviewedRouteRecords = {
  specialty: REVIEWED_SPECIALTIES,
  service: REVIEWED_SERVICES,
  equipment_type: REVIEWED_EQUIPMENT_TYPES,
} satisfies Record<string, ReadonlyArray<{ slug: string }>>;

type EditorialTaxonomyType =
  | keyof typeof reviewedRouteRecords
  | "profession"
  | "service_category"
  | "company_category"
  | "equipment_category";

async function editorialDiscoveryReferences(ctx: DatabaseCtx, type: EditorialTaxonomyType, id: string, limit: number) {
  const links = ctx.db.query("editorialDiscoveryLinks");
  switch (type) {
    case "specialty": {
      const specialtyId = ctx.db.normalizeId("specialties", id);
      return specialtyId ? await links.withIndex("by_target_specialty", (index) =>
        index.eq("target.specialtyId", specialtyId)).take(limit) : [];
    }
    case "service": {
      const serviceId = ctx.db.normalizeId("services", id);
      return serviceId ? await links.withIndex("by_target_service", (index) =>
        index.eq("target.serviceId", serviceId)).take(limit) : [];
    }
    case "equipment_type": {
      const equipmentTypeId = ctx.db.normalizeId("equipmentTypes", id);
      return equipmentTypeId ? await links.withIndex("by_target_equipment_type", (index) =>
        index.eq("target.equipmentTypeId", equipmentTypeId)).take(limit) : [];
    }
    default:
      return [];
  }
}

export async function loadEditorialTaxonomyReferences(
  ctx: DatabaseCtx,
  type: EditorialTaxonomyType,
  record: { _id: string; slug: string },
  limit: number,
) {
  const [relations, discoveryLinks] = await Promise.all([
    ctx.db.query("editorialEntityRelations").withIndex("by_target_key", (index) =>
      index.eq("targetKey", `${type}:${record.slug}`)).take(limit),
    editorialDiscoveryReferences(ctx, type, record._id, limit),
  ]);
  return [...relations, ...discoveryLinks];
}

export async function assertTaxonomyHasNoPublicReferences(
  ctx: DatabaseCtx,
  type: EditorialTaxonomyType,
  record: { _id: string; slug: string; status: TaxonomyStatus },
) {
  // These reviewed public landing pages exist independently of current Provider coverage.
  const routeRecords: ReadonlyArray<{ slug: string }> =
    type === "specialty" || type === "service" || type === "equipment_type" ? reviewedRouteRecords[type] : [];
  if (record.status === "active" && routeRecords.some(({ slug }) => slug === record.slug)) {
    taxonomyError("PROTECTED_PUBLIC_TAXONOMY", "This record supports an established public directory URL.");
  }
  const references = await loadEditorialTaxonomyReferences(ctx, type, record, 1);
  if (references.length > 0) taxonomyError("REFERENCED_TAXONOMY", "This record has editorial references.");
}

export async function assertServiceCategoryHasNoActiveServices(
  ctx: DatabaseCtx,
  serviceCategoryId: Id<"serviceCategories">,
) {
  const activeService = await ctx.db
    .query("services")
    .withIndex("by_category_and_status", (index) =>
      index.eq("serviceCategoryId", serviceCategoryId).eq("status", "active"),
    )
    .take(1);
  if (activeService.length > 0) {
    taxonomyError(
      "ACTIVE_SERVICES_EXIST",
      "A service category with active services cannot become inactive or archived.",
    );
  }
}

export async function assertEquipmentCategoryHasNoActiveTypes(
  ctx: DatabaseCtx,
  equipmentCategoryId: Id<"equipmentCategories">,
) {
  const activeType = await ctx.db
    .query("equipmentTypes")
    .withIndex("by_category_and_status", (index) =>
      index
        .eq("equipmentCategoryId", equipmentCategoryId)
        .eq("status", "active"),
    )
    .take(1);
  if (activeType.length > 0) {
    taxonomyError(
      "ACTIVE_EQUIPMENT_TYPES_EXIST",
      "An equipment category with active types cannot become inactive or archived.",
    );
  }
}
