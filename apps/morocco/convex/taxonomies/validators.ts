import { v } from "convex/values";

import { professionalRegistrationKeyValidator } from "../providers/registrationValidators";

export const taxonomyStatusValidator = v.union(
  v.literal("active"),
  v.literal("inactive"),
  v.literal("archived"),
);

export const canonicalTaxonomyFieldsValidator = v.object({
  key: v.string(),
  nameFr: v.string(),
  nameAr: v.string(),
  nameEn: v.optional(v.string()),
  slug: v.string(),
  status: taxonomyStatusValidator,
  sortOrder: v.optional(v.number()),
  updatedAt: v.number(),
});

export const professionFieldsValidator = canonicalTaxonomyFieldsValidator.extend({
  /** Registration numbers practitioners of this profession can declare. */
  registrationNumbers: v.optional(v.array(professionalRegistrationKeyValidator)),
});

export const professionSpecialtyFieldsValidator = v.object({
  professionId: v.id("professions"),
  specialtyId: v.id("specialties"),
  status: taxonomyStatusValidator,
  updatedAt: v.number(),
});

export const serviceFieldsValidator = canonicalTaxonomyFieldsValidator.extend({
  serviceCategoryId: v.id("serviceCategories"),
});

export const equipmentTypeFieldsValidator =
  canonicalTaxonomyFieldsValidator.extend({
    equipmentCategoryId: v.id("equipmentCategories"),
  });

function canonicalDocumentValidator<T extends string>(tableName: T) {
  return canonicalTaxonomyFieldsValidator.extend({
    _id: v.id(tableName),
    _creationTime: v.number(),
  });
}

export const professionDocumentValidator =
  canonicalDocumentValidator("professions");
export const specialtyDocumentValidator =
  canonicalDocumentValidator("specialties");
export const serviceCategoryDocumentValidator =
  canonicalDocumentValidator("serviceCategories");
export const companyCategoryDocumentValidator =
  canonicalDocumentValidator("companyCategories");
export const equipmentCategoryDocumentValidator =
  canonicalDocumentValidator("equipmentCategories");

export const professionSpecialtyDocumentValidator = v.object({
  _id: v.id("professionSpecialties"),
  _creationTime: v.number(),
  ...professionSpecialtyFieldsValidator.fields,
});

export const serviceDocumentValidator = v.object({
  _id: v.id("services"),
  _creationTime: v.number(),
  ...serviceFieldsValidator.fields,
});

export const equipmentTypeDocumentValidator = v.object({
  _id: v.id("equipmentTypes"),
  _creationTime: v.number(),
  ...equipmentTypeFieldsValidator.fields,
});

export type TaxonomyStatus = "active" | "inactive" | "archived";
