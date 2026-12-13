import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { equipmentSlug, presentEquipmentCover } from "../companies/equipmentHelpers";
import { getLocalizedName, type AppLocale } from "../localization";
import { getNextLeadFollowUp } from "./followUps";
import { resolveCompanyLeadMember, resolveProfessionalLeadMember } from "./helpers";
import type { LeadAssignmentDto, LeadDto } from "./validators";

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
 * Requests sent before the item was recorded name only its Equipment Type. They
 * lead to the Company's item when it offers just one of that type; with several,
 * which one was meant is unknown.
 */
async function presentOnlyItemOfType(ctx: DatabaseCtx, lead: Doc<"leads">): Promise<LeadDto["context"]["product"]> {
  const { equipmentTypeId } = lead;
  if (lead.targetType !== "company" || equipmentTypeId === undefined) return null;
  const [item, another] = await ctx.db
    .query("companyEquipment")
    .withIndex("by_company_type_and_status", (index) =>
      index.eq("companyId", lead.companyId).eq("equipmentTypeId", equipmentTypeId).eq("status", "active"),
    )
    .take(2);
  if (item === undefined || another !== undefined) return null;
  const type = await ctx.db.get("equipmentTypes", equipmentTypeId);
  if (type === null) return null;
  return { name: null, productSlug: equipmentSlug(item, type), image: await presentEquipmentCover(ctx, item._id) };
}

/** The requested Company Equipment item as it was named in the request, linked while it exists. */
async function presentProduct(ctx: DatabaseCtx, lead: Doc<"leads">): Promise<LeadDto["context"]["product"]> {
  if (lead.companyEquipmentId === undefined) return await presentOnlyItemOfType(ctx, lead);
  const name = lead.equipmentName ?? null;
  const item = await ctx.db.get("companyEquipment", lead.companyEquipmentId);
  const removed = { name, productSlug: null, image: null };
  if (item?.status !== "active") return removed;
  const type = item.equipmentTypeId === undefined ? null : await ctx.db.get("equipmentTypes", item.equipmentTypeId);
  if (type === null && item.equipmentTypeId !== undefined) return removed;
  return {
    name,
    productSlug: equipmentSlug(item, type),
    image: await presentEquipmentCover(ctx, item._id),
  };
}

async function presentAssignment(
  ctx: DatabaseCtx,
  lead: Doc<"leads">,
): Promise<LeadAssignmentDto | undefined> {
  if (lead.assignment === undefined) return undefined;
  if (lead.targetType === "professional") {
    const { memberId, revision } = lead.assignment;
    if (memberId === null) return { assignee: null, revision };
    const membership = await ctx.db.get("professionalMembers", memberId);
    const member = await resolveProfessionalLeadMember(ctx, lead.professionalId, membership);
    return {
      assignee: member
        ? { status: "active", memberId: member.memberId, displayName: member.displayName }
        : { status: "inactive" },
      revision,
    };
  }
  const { memberId, revision } = lead.assignment;
  if (memberId === null) return { assignee: null, revision };

  const membership = await ctx.db.get("companyMembers", memberId);
  const member = await resolveCompanyLeadMember(ctx, lead.companyId, membership);
  return {
    assignee: member
      ? { status: "active", memberId: member.memberId, displayName: member.displayName }
      : { status: "inactive" },
    revision,
  };
}

/**
 * Project a stored Lead into the private Provider CRM DTO. Exposes operational
 * data only: contact snapshot, message, attribution, resolved context names,
 * status, and timestamps. It intentionally omits `requesterCountryUserId`
 * (surfacing only the derived `requesterIsAuthenticated` presence),
 * `contactEmailNormalized`, and Country User identities.
 */
export async function presentLead(
  ctx: DatabaseCtx,
  lead: Doc<"leads">,
  provider: { slug: string; displayName: string },
  locale: AppLocale,
  catalogCache?: CatalogRefCache,
): Promise<LeadDto> {
  const [service, equipmentType, city, product, assignment, nextFollowUp] = await Promise.all([
    catalogRef(ctx, "services", lead.serviceId, locale, catalogCache),
    catalogRef(
      ctx,
      "equipmentTypes",
      lead.equipmentTypeId,
      locale,
      catalogCache,
    ),
    catalogRef(ctx, "cities", lead.cityId, locale, catalogCache),
    presentProduct(ctx, lead),
    presentAssignment(ctx, lead),
    getNextLeadFollowUp(ctx, lead._id),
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
    context: { service, equipmentType, city, product },
    requesterIsAuthenticated: lead.requesterCountryUserId !== undefined,
    ...(assignment === undefined ? {} : { assignment }),
    ...(nextFollowUp === undefined ? {} : { nextFollowUp }),
    status: lead.status,
    spam: {
      state: lead.spamState ?? null,
      signals: lead.spamSignals ?? [],
      hidden: lead.spamHidden === true,
    },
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
