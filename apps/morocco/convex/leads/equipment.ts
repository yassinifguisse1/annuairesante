import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { listActiveCompanyEquipment, loadItemEquipmentType } from "../companies/equipmentHelpers";
import { getLocalizedName, type AppLocale } from "../localization";
import { leadError } from "./helpers";

type DatabaseCtx = QueryCtx | MutationCtx;

/** What a Lead records about the requested Company Equipment item, however it was received. */
export function leadProductFields(item: Doc<"companyEquipment">) {
  return {
    ...(item.equipmentTypeId === undefined ? {} : { equipmentTypeId: item.equipmentTypeId }),
    companyEquipmentId: item._id,
    ...(item.name === undefined ? {} : { equipmentName: item.name }),
  };
}

/** The equipment a Lead is about, named as in the inbox; null when it names none in that language. */
export async function leadEquipmentName(ctx: DatabaseCtx, lead: Doc<"leads">, locale: AppLocale) {
  if (lead.equipmentName !== undefined) return lead.equipmentName;
  if (lead.equipmentTypeId === undefined) return null;
  const type = await ctx.db.get("equipmentTypes", lead.equipmentTypeId);
  return type === null ? null : getLocalizedName(type, locale);
}

/** The Company's current products, with only what is needed to pick one. */
export async function listRequestableProducts(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  locale: AppLocale,
) {
  const items = await listActiveCompanyEquipment(ctx, companyId);
  const products = await Promise.all(items.map(async (item) => {
    const type = await loadItemEquipmentType(ctx, item);
    if (type === undefined) return null;
    return {
      id: item._id,
      name: item.name ?? (type === null ? null : getLocalizedName(type, locale)),
      brand: item.brand ?? null,
    };
  }));
  return products.filter((product) => product !== null);
}

/** One error for a missing, removed, or foreign item, so it reveals nothing about other Companies. */
export async function requireRequestableProduct(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
  companyEquipmentId: Id<"companyEquipment">,
) {
  const item = await ctx.db.get("companyEquipment", companyEquipmentId);
  if (
    item === null || item.companyId !== companyId || item.status !== "active" ||
    (await loadItemEquipmentType(ctx, item)) === undefined
  ) {
    productUnavailable();
  }
  return item;
}

export function productUnavailable(): never {
  leadError("LEAD_PRODUCT_UNAVAILABLE", "This equipment is no longer available.");
}
