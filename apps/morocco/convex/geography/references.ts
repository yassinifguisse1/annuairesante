import { v, type Infer } from "convex/values";

import type { QueryCtx } from "../_generated/server";
import { REVIEWED_CITIES, REVIEWED_PROVINCES_PREFECTURES } from "./data/reviewed";

export const geographyCatalogTargetValidator = v.union(
  v.object({ kind: v.literal("regions"), id: v.id("regions") }),
  v.object({ kind: v.literal("provinces"), id: v.id("provincesPrefectures") }),
  v.object({ kind: v.literal("cities"), id: v.id("cities") }),
);

export type GeographyCatalogTarget = Infer<typeof geographyCatalogTargetValidator>;
type DatabaseCtx = Pick<QueryCtx, "db">;

export const geographyReferenceKindValidator = v.union(
  v.literal("provinces"),
  v.literal("cities"),
  v.literal("neighborhoods"),
  v.literal("locations"),
  v.literal("professionalServiceAreas"),
  v.literal("companyServiceAreas"),
  v.literal("editorialRelations"),
  v.literal("editorialLinks"),
);

type ReferenceSource = [
  Infer<typeof geographyReferenceKindValidator>,
  { first(): Promise<unknown | null>; take(limit: number): Promise<readonly unknown[]> },
];

export function isProtectedPublicCity(slug: string) {
  return REVIEWED_CITIES.some((city) => city.slug === slug);
}

export function geographyReferenceSources(
  { db }: DatabaseCtx,
  target: GeographyCatalogTarget,
  slug: string,
  activeOnly: boolean,
): ReferenceSource[] {
  switch (target.kind) {
    case "regions":
      return [
        ["provinces", db.query("provincesPrefectures").withIndex("by_region_and_status", (q) => {
          const region = q.eq("regionId", target.id);
          return activeOnly ? region.eq("status", "active") : region;
        })],
        ["cities", db.query("cities").withIndex("by_region_and_status", (q) => {
          const region = q.eq("regionId", target.id);
          return activeOnly ? region.eq("status", "active") : region;
        })],
        ["locations", db.query("locations").withIndex("by_region_and_status", (q) => {
          const region = q.eq("regionId", target.id);
          return activeOnly ? region.eq("status", "active") : region;
        })],
        ["professionalServiceAreas", db.query("professionalServiceAreas").withIndex("by_region_and_status", (q) => {
          const region = q.eq("regionId", target.id);
          return activeOnly ? region.eq("status", "active") : region;
        })],
        ["companyServiceAreas", db.query("companyServiceAreas").withIndex("by_region_and_status", (q) => {
          const region = q.eq("regionId", target.id);
          return activeOnly ? region.eq("status", "active") : region;
        })],
        ["editorialRelations", db.query("editorialEntityRelations").withIndex("by_target_key", (q) => q.eq("targetKey", `region:${slug}`))],
      ];
    case "provinces":
      return [
        ["cities", db.query("cities").withIndex("by_province_prefecture_and_status", (q) => {
          const province = q.eq("provincePrefectureId", target.id);
          return activeOnly ? province.eq("status", "active") : province;
        })],
        ["locations", db.query("locations").withIndex("by_province_prefecture_and_status", (q) => {
          const province = q.eq("provincePrefectureId", target.id);
          return activeOnly ? province.eq("status", "active") : province;
        })],
        ["professionalServiceAreas", db.query("professionalServiceAreas").withIndex("by_province_prefecture_and_status", (q) => {
          const province = q.eq("provincePrefectureId", target.id);
          return activeOnly ? province.eq("status", "active") : province;
        })],
        ["companyServiceAreas", db.query("companyServiceAreas").withIndex("by_province_prefecture_and_status", (q) => {
          const province = q.eq("provincePrefectureId", target.id);
          return activeOnly ? province.eq("status", "active") : province;
        })],
        ["editorialRelations", db.query("editorialEntityRelations").withIndex("by_target_key", (q) => q.eq("targetKey", `province_prefecture:${slug}`))],
      ];
    case "cities":
      return [
        ["neighborhoods", db.query("neighborhoods").withIndex("by_city_and_status", (q) => {
          const city = q.eq("cityId", target.id);
          return activeOnly ? city.eq("status", "active") : city;
        })],
        ["locations", db.query("locations").withIndex("by_city_and_status", (q) => {
          const city = q.eq("cityId", target.id);
          return activeOnly ? city.eq("status", "active") : city;
        })],
        ["professionalServiceAreas", db.query("professionalServiceAreas").withIndex("by_city_and_status", (q) => {
          const city = q.eq("cityId", target.id);
          return activeOnly ? city.eq("status", "active") : city;
        })],
        ["companyServiceAreas", db.query("companyServiceAreas").withIndex("by_city_and_status", (q) => {
          const city = q.eq("cityId", target.id);
          return activeOnly ? city.eq("status", "active") : city;
        })],
        ["editorialRelations", db.query("editorialEntityRelations").withIndex("by_target_key", (q) => q.eq("targetKey", `city:${slug}`))],
        ["editorialLinks", db.query("editorialDiscoveryLinks").withIndex("by_target_city", (q) => q.eq("target.cityId", target.id))],
      ];
  }
}

export async function hasHistoricalGeographyReference(
  { db }: DatabaseCtx,
  target: GeographyCatalogTarget,
  slug: string,
) {
  if (target.kind === "regions") return true;
  if (target.kind === "provinces") {
    return REVIEWED_PROVINCES_PREFECTURES.some((province) => province.slug === slug);
  }
  if (isProtectedPublicCity(slug)) return true;
  const lead = await db.query("leads")
    .withIndex("by_city_and_created", (q) => q.eq("cityId", target.id))
    .first();
  return lead !== null;
}
