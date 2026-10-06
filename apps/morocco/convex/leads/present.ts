import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { getLocalizedName, type AppLocale } from "../localization";
import type { LeadDto } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

type CatalogRef = { slug: string; name: string | null };
type CatalogRefCache = Map<string, Promise<CatalogRef | null>>;

async function catalogRef(
  ctx: DatabaseCtx,
  table: "services" | "equipmentTypes" | "cities",
  id: Id<"services" | "equipmentTypes" | "cities"> | undefined,
  locale: AppLocale,
  cache?: CatalogRefCache,
): Promise<CatalogRef | null> {
  if (id === undefined) return null;
  const key = `${table}:${id}`;
  const existing = cache?.get(key);
  if (existing !== undefined) return await existing;
  const pending = ctx.db.get(table, id).then((record) =>
    record === null
      ? null
      : { slug: record.slug, name: getLocalizedName(record, locale) },
  );
  cache?.set(key, pending);
  return await pending;
}

/**
 * Project a stored Lead into the private Provider CRM DTO. Exposes operational
 * data only: contact snapshot, message, attribution, resolved context names,
 * status, and timestamps. It intentionally omits `requesterCountryUserId`
 * (surfacing only the derived `requesterIsAuthenticated` presence),
 * `contactEmailNormalized`, and every identity/membership/authorization field.
 */
export async function presentLead(
  ctx: DatabaseCtx,
  lead: Doc<"leads">,
  provider: { slug: string; displayName: string },
  locale: AppLocale,
  catalogCache?: CatalogRefCache,
): Promise<LeadDto> {
  const [service, equipmentType, city] = await Promise.all([
    catalogRef(ctx, "services", lead.serviceId, locale, catalogCache),
    catalogRef(
      ctx,
      "equipmentTypes",
      lead.equipmentTypeId,
      locale,
      catalogCache,
    ),
    catalogRef(ctx, "cities", lead.cityId, locale, catalogCache),
  ]);

  return {
    id: lead._id,
    targetType: lead.targetType,
    provider: { slug: provider.slug, displayName: provider.displayName },
    contactName: lead.contactName,
    contactEmail: lead.contactEmail ?? null,
    contactPhone: lead.contactPhone ?? null,
    message: lead.message,
    source: lead.source,
    sourcePath: lead.sourcePath ?? null,
    context: { service, equipmentType, city },
    requesterIsAuthenticated: lead.requesterCountryUserId !== undefined,
    status: lead.status,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
  };
}

/** Reuse resolved attribution records across one bounded paginated result. */
export function createLeadPresenter(ctx: DatabaseCtx, locale: AppLocale) {
  const catalogCache: CatalogRefCache = new Map();
  return (
    lead: Doc<"leads">,
    provider: { slug: string; displayName: string },
  ) => presentLead(ctx, lead, provider, locale, catalogCache);
}
