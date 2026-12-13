import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { customEquipmentLabel, loadItemEquipmentType } from "./equipmentHelpers";
import {
  MAXIMUM_BRANCH_CONTACTS,
  MAXIMUM_COMPANY_BRANCHES,
  MAXIMUM_COMPANY_CATEGORIES,
  MAXIMUM_COMPANY_CONTACTS,
  MAXIMUM_COMPANY_EQUIPMENT,
  MAXIMUM_COMPANY_SERVICE_AREAS,
  MAXIMUM_COMPANY_SERVICES,
} from "./helpers";

type DatabaseCtx = QueryCtx | MutationCtx;
type KeyedCatalog =
  Doc<"companyCategories"> | Doc<"services"> | Doc<"equipmentTypes">;
type GeoCatalog =
  | Doc<"regions">
  | Doc<"provincesPrefectures">
  | Doc<"cities">
  | Doc<"neighborhoods">;

function keyedCatalogName(record: KeyedCatalog) {
  return {
    key: record.key,
    slug: record.slug,
    nameFr: record.nameFr,
    nameAr: record.nameAr,
    ...(record.nameEn === undefined ? {} : { nameEn: record.nameEn }),
  };
}

function geoCatalogName(record: GeoCatalog) {
  return {
    slug: record.slug,
    nameFr: record.nameFr,
    nameAr: record.nameAr,
    ...(record.nameEn === undefined ? {} : { nameEn: record.nameEn }),
  };
}

export function presentPublicCompanyIdentity(company: Doc<"companies">) {
  return {
    slug: company.slug,
    displayName: company.displayName,
    ...(company.headlineFr === undefined
      ? {}
      : { headlineFr: company.headlineFr }),
    ...(company.headlineAr === undefined
      ? {}
      : { headlineAr: company.headlineAr }),
    ...(company.headlineEn === undefined
      ? {}
      : { headlineEn: company.headlineEn }),
    ...(company.descriptionFr === undefined
      ? {}
      : { descriptionFr: company.descriptionFr }),
    ...(company.descriptionAr === undefined
      ? {}
      : { descriptionAr: company.descriptionAr }),
    ...(company.descriptionEn === undefined
      ? {}
      : { descriptionEn: company.descriptionEn }),
    verified: company.verificationStatus === "company_verified",
    ...(company.publishedAt === undefined
      ? {}
      : { publishedAt: company.publishedAt }),
  };
}

function publicContact(
  row: Doc<"companyContactMethods"> | Doc<"branchContactMethods">,
) {
  return {
    type: row.type,
    value: row.value,
    isPrimary: row.isPrimary,
    ...(row.sortOrder === undefined ? {} : { sortOrder: row.sortOrder }),
  };
}

async function presentPublicLocation(
  ctx: DatabaseCtx,
  location: Doc<"locations">,
) {
  if (location.status !== "active") return null;
  const [region, provincePrefecture, city, neighborhood] = await Promise.all([
    ctx.db.get("regions", location.regionId),
    ctx.db.get("provincesPrefectures", location.provincePrefectureId),
    ctx.db.get("cities", location.cityId),
    location.neighborhoodId === undefined
      ? Promise.resolve(null)
      : ctx.db.get("neighborhoods", location.neighborhoodId),
  ]);
  if (
    region === null ||
    region.status !== "active" ||
    provincePrefecture === null ||
    provincePrefecture.status !== "active" ||
    city === null ||
    city.status !== "active" ||
    provincePrefecture.regionId !== location.regionId ||
    city.regionId !== location.regionId ||
    city.provincePrefectureId !== location.provincePrefectureId ||
    (neighborhood !== null &&
      (neighborhood.status !== "active" ||
        neighborhood.cityId !== location.cityId))
  ) {
    return null;
  }
  return {
    addressLine1: location.addressLine1,
    ...(location.addressLine2 === undefined
      ? {}
      : { addressLine2: location.addressLine2 }),
    ...(location.postalCode === undefined
      ? {}
      : { postalCode: location.postalCode }),
    region: geoCatalogName(region),
    provincePrefecture: geoCatalogName(provincePrefecture),
    city: geoCatalogName(city),
    ...(neighborhood === null
      ? {}
      : { neighborhood: geoCatalogName(neighborhood) }),
  };
}

async function presentPublicServiceArea(
  ctx: DatabaseCtx,
  row: Doc<"companyServiceAreas">,
) {
  const [region, provincePrefecture, city, neighborhood] = await Promise.all([
    ctx.db.get("regions", row.regionId),
    row.provincePrefectureId === undefined
      ? Promise.resolve(null)
      : ctx.db.get("provincesPrefectures", row.provincePrefectureId),
    row.cityId === undefined
      ? Promise.resolve(null)
      : ctx.db.get("cities", row.cityId),
    row.neighborhoodId === undefined
      ? Promise.resolve(null)
      : ctx.db.get("neighborhoods", row.neighborhoodId),
  ]);
  if (
    region === null ||
    region.status !== "active" ||
    (row.provincePrefectureId !== undefined &&
      (provincePrefecture === null ||
        provincePrefecture.status !== "active")) ||
    (row.cityId !== undefined && (city === null || city.status !== "active")) ||
    (provincePrefecture !== null &&
      provincePrefecture.regionId !== row.regionId) ||
    (city !== null &&
      (city.regionId !== row.regionId ||
        city.provincePrefectureId !== row.provincePrefectureId)) ||
    (row.neighborhoodId !== undefined &&
      (neighborhood === null ||
        neighborhood.status !== "active" ||
        neighborhood.cityId !== row.cityId))
  ) {
    return null;
  }
  return {
    scopeLevel: row.scopeLevel,
    region: geoCatalogName(region),
    ...(provincePrefecture === null
      ? {}
      : { provincePrefecture: geoCatalogName(provincePrefecture) }),
    ...(city === null ? {} : { city: geoCatalogName(city) }),
    ...(neighborhood === null
      ? {}
      : { neighborhood: geoCatalogName(neighborhood) }),
  };
}

export async function loadPublicCompany(
  ctx: DatabaseCtx,
  company: Doc<"companies">,
) {
  const [
    categoryRows,
    serviceRows,
    equipmentRows,
    contactRows,
    branchRows,
    serviceAreaRows,
  ] = await Promise.all([
    ctx.db
      .query("companyCategoryLinks")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_CATEGORIES),
    ctx.db
      .query("companyServices")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_SERVICES),
    ctx.db
      .query("companyEquipment")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_EQUIPMENT),
    ctx.db
      .query("companyContactMethods")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_CONTACTS),
    ctx.db
      .query("companyBranches")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_BRANCHES),
    ctx.db
      .query("companyServiceAreas")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", company._id).eq("status", "active"),
      )
      .take(MAXIMUM_COMPANY_SERVICE_AREAS),
  ]);

  const categories = (
    await Promise.all(
      categoryRows.map(async (row) => {
        const category = await ctx.db.get(
          "companyCategories",
          row.companyCategoryId,
        );
        if (category === null || category.status !== "active") return null;
        return { ...keyedCatalogName(category), isPrimary: row.isPrimary };
      }),
    )
  ).filter((row) => row !== null);

  const services = (
    await Promise.all(
      serviceRows.map(async (row) => {
        const service = await ctx.db.get("services", row.serviceId);
        if (service === null || service.status !== "active") return null;
        const category = await ctx.db.get(
          "serviceCategories",
          service.serviceCategoryId,
        );
        if (category === null || category.status !== "active") return null;
        return keyedCatalogName(service);
      }),
    )
  ).filter((row) => row !== null);

  const equipment = (
    await Promise.all(
      equipmentRows.map(async (row) => {
        const equipmentType = await loadItemEquipmentType(ctx, row);
        if (equipmentType === undefined) return null;
        return {
          ...(equipmentType === null
            ? { key: row._id, ...customEquipmentLabel(row) }
            : keyedCatalogName(equipmentType)),
          offersSale: row.offersSale,
          offersRental: row.offersRental,
          offersDelivery: row.offersDelivery,
          offersInstallation: row.offersInstallation,
          offersMaintenance: row.offersMaintenance,
        };
      }),
    )
  ).filter((row) => row !== null);

  const contacts = contactRows.filter((row) => row.isPublic).map(publicContact);

  const branches = (
    await Promise.all(
      branchRows
        .filter((row) => row.isPublic)
        .map(async (row) => {
          const [location, branchContacts] = await Promise.all([
            ctx.db.get("locations", row.locationId),
            ctx.db
              .query("branchContactMethods")
              .withIndex("by_branch_and_status", (index) =>
                index.eq("branchId", row._id).eq("status", "active"),
              )
              .take(MAXIMUM_BRANCH_CONTACTS),
          ]);
          if (location === null) return null;
          const publicLocation = await presentPublicLocation(ctx, location);
          if (publicLocation === null) return null;
          return {
            ...(row.branchLabel === undefined
              ? {}
              : { branchLabel: row.branchLabel }),
            isPrimary: row.isPrimary,
            ...(row.openingHours === undefined ? {} : { openingHours: row.openingHours }),
            location: publicLocation,
            contactMethods: branchContacts
              .filter((contact) => contact.isPublic)
              .map(publicContact),
          };
        }),
    )
  ).filter((row) => row !== null);

  const serviceAreas = (
    await Promise.all(
      serviceAreaRows.map((row) => presentPublicServiceArea(ctx, row)),
    )
  ).filter((row) => row !== null);

  return {
    ...presentPublicCompanyIdentity(company),
    categories,
    services,
    customServices: company.customServices ?? [],
    equipment,
    contactMethods: contacts,
    branches,
    serviceAreas,
  };
}

export function presentManagedCompany(company: Doc<"companies">) {
  return {
    _id: company._id,
    slug: company.slug,
    displayName: company.displayName,
    ...(company.headlineFr === undefined
      ? {}
      : { headlineFr: company.headlineFr }),
    ...(company.headlineAr === undefined
      ? {}
      : { headlineAr: company.headlineAr }),
    ...(company.headlineEn === undefined
      ? {}
      : { headlineEn: company.headlineEn }),
    ...(company.descriptionFr === undefined
      ? {}
      : { descriptionFr: company.descriptionFr }),
    ...(company.descriptionAr === undefined
      ? {}
      : { descriptionAr: company.descriptionAr }),
    ...(company.descriptionEn === undefined
      ? {}
      : { descriptionEn: company.descriptionEn }),
    profileStatus: company.profileStatus,
    verificationStatus: company.verificationStatus,
    ...(company.publishedAt === undefined
      ? {}
      : { publishedAt: company.publishedAt }),
    ...(company.customServices === undefined
      ? {}
      : { customServices: company.customServices }),
    updatedAt: company.updatedAt,
  };
}
