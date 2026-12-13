import { isValidSlug, normalizeSlug } from "@annuaire-sante/seo/slug";

import { transliterateArabic } from "../../domain/arabic-transliteration.ts";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { presentProfileImage } from "../listingMedia/helpers";
import type { EquipmentDetails } from "./equipmentValidators";
import { MAXIMUM_COMPANY_EQUIPMENT, companyError } from "./helpers";

type DatabaseCtx = QueryCtx | MutationCtx;

export const MAXIMUM_EQUIPMENT_IMAGES = 8;
const MAXIMUM_NAME_LENGTH = 120;
const MAXIMUM_BRAND_LENGTH = 80;
const MAXIMUM_DESCRIPTION_LENGTH = 4000;
const MAXIMUM_PRICE = 10_000_000;

function cleanText(value: string | undefined, maximum: number) {
  const text = value?.trim();
  if (!text) return undefined;
  if (text.length > maximum) {
    companyError("INVALID_COMPANY_CONTENT", "This text is too long.");
  }
  return text;
}

function cleanPrice(value: number | undefined) {
  if (value === undefined) return undefined;
  const price = Math.round(value * 100) / 100;
  if (!Number.isFinite(price) || price <= 0 || price > MAXIMUM_PRICE) {
    companyError("INVALID_EQUIPMENT_PRICE", "The price is not valid.");
  }
  return price;
}

/**
 * Trims and checks the product details. Absent values come back as `undefined`
 * so that patching a row clears them. A price without its offer is dropped.
 */
export function normalizeEquipmentDetails(
  details: EquipmentDetails,
  offers: { offersSale: boolean; offersRental: boolean },
) {
  const rentalPrice = offers.offersRental ? cleanPrice(details.rentalPrice) : undefined;
  return {
    name: cleanText(details.name, MAXIMUM_NAME_LENGTH),
    brand: cleanText(details.brand, MAXIMUM_BRAND_LENGTH),
    descriptionFr: cleanText(details.descriptionFr, MAXIMUM_DESCRIPTION_LENGTH),
    descriptionAr: cleanText(details.descriptionAr, MAXIMUM_DESCRIPTION_LENGTH),
    descriptionEn: cleanText(details.descriptionEn, MAXIMUM_DESCRIPTION_LENGTH),
    salePrice: offers.offersSale ? cleanPrice(details.salePrice) : undefined,
    rentalPrice,
    rentalPeriod:
      rentalPrice === undefined ? undefined : (details.rentalPeriod ?? ("month" as const)),
  };
}

export async function listActiveCompanyEquipment(ctx: DatabaseCtx, companyId: Id<"companies">) {
  return await ctx.db
    .query("companyEquipment")
    .withIndex("by_company_and_status", (index) =>
      index.eq("companyId", companyId).eq("status", "active"),
    )
    .take(MAXIMUM_COMPANY_EQUIPMENT);
}

/**
 * The item's active Equipment Type. `null` means the Company added equipment that
 * is not in the catalogue; `undefined` means the item is hidden, because its type
 * was disabled.
 */
export async function loadItemEquipmentType(
  ctx: DatabaseCtx,
  row: Pick<Doc<"companyEquipment">, "equipmentTypeId">,
): Promise<Doc<"equipmentTypes"> | null | undefined> {
  if (row.equipmentTypeId === undefined) return null;
  const type = await ctx.db.get("equipmentTypes", row.equipmentTypeId);
  return type?.status === "active" ? type : undefined;
}

/** Entries saved before products had a slug answer to their Equipment Type's slug. */
export function equipmentSlug(
  row: Pick<Doc<"companyEquipment">, "_id" | "slug">,
  type: Pick<Doc<"equipmentTypes">, "slug"> | null,
): string {
  return row.slug ?? type?.slug ?? row._id;
}

/** Equipment without an Equipment Type, shaped like a catalogue entry: one name for every language. */
export function customEquipmentLabel(row: Doc<"companyEquipment">) {
  const slug = equipmentSlug(row, null);
  const name = row.name ?? slug;
  return { slug, nameFr: name, nameAr: name };
}

/** The Company's active item behind a product page, with its active Equipment Type if it has one. */
export async function findCompanyEquipmentBySlug(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  productSlug: string,
) {
  for (const row of await listActiveCompanyEquipment(ctx, companyId)) {
    if (row.slug !== undefined && row.slug !== productSlug) continue;
    const type = await loadItemEquipmentType(ctx, row);
    if (type !== undefined && equipmentSlug(row, type) === productSlug) return { row, type };
  }
  return null;
}

/** Only the product details that are set. */
export function pickEquipmentDetails(row: {
  [Key in keyof EquipmentDetails]?: EquipmentDetails[Key] | undefined;
}): EquipmentDetails {
  const { name, brand, descriptionFr, descriptionAr, descriptionEn, salePrice, rentalPrice, rentalPeriod } = row;
  return {
    ...(name === undefined ? {} : { name }),
    ...(brand === undefined ? {} : { brand }),
    ...(descriptionFr === undefined ? {} : { descriptionFr }),
    ...(descriptionAr === undefined ? {} : { descriptionAr }),
    ...(descriptionEn === undefined ? {} : { descriptionEn }),
    ...(salePrice === undefined ? {} : { salePrice }),
    ...(rentalPrice === undefined ? {} : { rentalPrice }),
    ...(rentalPeriod === undefined ? {} : { rentalPeriod }),
  };
}

/** Slug of equipment that has neither an Equipment Type nor a name in a supported script. */
const FALLBACK_EQUIPMENT_SLUG = "materiel";

/** A slug for a new product, unique among the Company's active equipment. */
export async function createEquipmentSlug(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  name: string | undefined,
  type: Doc<"equipmentTypes"> | null,
) {
  const rows = await listActiveCompanyEquipment(ctx, companyId);
  const taken = new Set(
    await Promise.all(
      rows.map(
        async (row) =>
          row.slug ??
          (row.equipmentTypeId && (await ctx.db.get("equipmentTypes", row.equipmentTypeId))?.slug),
      ),
    ),
  );
  const fromName = name
    ? normalizeSlug(transliterateArabic(name)).slice(0, 80).replace(/-+$/, "")
    : "";
  const base = isValidSlug(fromName) ? fromName : (type?.slug ?? FALLBACK_EQUIPMENT_SLUG);
  let slug = base;
  for (let suffix = 2; taken.has(slug); suffix += 1) slug = `${base}-${suffix}`;
  return slug;
}

export async function listEquipmentImages(
  ctx: DatabaseCtx,
  companyEquipmentId: Id<"companyEquipment">,
) {
  return await ctx.db
    .query("companyEquipmentImages")
    .withIndex("by_equipment_and_position", (index) =>
      index.eq("companyEquipmentId", companyEquipmentId),
    )
    .take(MAXIMUM_EQUIPMENT_IMAGES);
}

export async function presentEquipmentCover(
  ctx: DatabaseCtx,
  companyEquipmentId: Id<"companyEquipment">,
) {
  const cover = await ctx.db
    .query("companyEquipmentImages")
    .withIndex("by_equipment_and_position", (index) =>
      index.eq("companyEquipmentId", companyEquipmentId),
    )
    .first();
  return cover === null ? null : await presentProfileImage(ctx, cover);
}

/** True once the Company wrote something of its own; bare entries stay out of search engines. */
export function hasOwnEquipmentContent(row: Doc<"companyEquipment">) {
  return Boolean(row.name || row.descriptionFr || row.descriptionAr || row.descriptionEn);
}
