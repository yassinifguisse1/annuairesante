import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { query } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { findCompanyLeadAssignment } from "./assignmentHelpers";
import {
  adminLeadOversightAccessValidator,
  adminLeadOversightRowValidator,
  type AdminLeadOversightRow,
} from "./adminValidators";
import { leadStatusValidator } from "./status";
import { leadTargetTypeValidator } from "./validators";

const MAXIMUM_ADMIN_LEAD_PAGE_SIZE = 24;

function assertAdminLeadPageSize(paginationOpts: { numItems: number }) {
  if (
    !Number.isSafeInteger(paginationOpts.numItems) ||
    paginationOpts.numItems < 1 ||
    paginationOpts.numItems > MAXIMUM_ADMIN_LEAD_PAGE_SIZE
  ) {
    throw new ConvexError({
      code: "INVALID_PAGINATION",
      message: `Admin Lead pages must request between 1 and ${MAXIMUM_ADMIN_LEAD_PAGE_SIZE} items.`,
    });
  }
}

async function presentAdminLead(
  ctx: Parameters<typeof findCompanyLeadAssignment>[0],
  lead: Doc<"leads">,
  professionalCache: Map<
    Id<"professionals">,
    Promise<Doc<"professionals"> | null>
  >,
  companyCache: Map<Id<"companies">, Promise<Doc<"companies"> | null>>,
): Promise<AdminLeadOversightRow> {
  let provider: Doc<"professionals"> | Doc<"companies"> | null;
  if (lead.targetType === "professional") {
    let providerPromise = professionalCache.get(lead.professionalId);
    if (providerPromise === undefined) {
      providerPromise = ctx.db.get("professionals", lead.professionalId);
      professionalCache.set(lead.professionalId, providerPromise);
    }
    provider = await providerPromise;
  } else {
    let providerPromise = companyCache.get(lead.companyId);
    if (providerPromise === undefined) {
      providerPromise = ctx.db.get("companies", lead.companyId);
      companyCache.set(lead.companyId, providerPromise);
    }
    provider = await providerPromise;
  }
  if (provider === null) {
    throw new Error("Lead target is missing");
  }
  const assignmentState =
    lead.targetType === "professional"
      ? "not_applicable"
      : (await findCompanyLeadAssignment(ctx, lead.companyId, lead._id)) === null
        ? "unassigned"
        : "assigned";

  return {
    id: lead._id,
    targetType: lead.targetType,
    provider: { slug: provider.slug, displayName: provider.displayName },
    status: lead.status,
    source: lead.source,
    requesterType:
      lead.requesterCountryUserId === undefined
        ? "anonymous"
        : "authenticated",
    contactChannels: {
      hasEmail: lead.contactEmail !== undefined,
      hasPhone: lead.contactPhone !== undefined,
    },
    assignmentState,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
  };
}

/** Route gate for the dedicated Admin Lead oversight surface. */
export const getAdminLeadOversightAccess = query({
  args: {},
  returns: adminLeadOversightAccessValidator,
  handler: async (ctx) => {
    const countryUser = await requirePermission(ctx, "admin.leads.review");
    return { displayName: countryUser.displayName };
  },
});

/**
 * Read-only global Lead oversight. Exactly one bounded indexed pagination call
 * is selected per filter combination. The response is a strict privacy
 * allowlist and is intentionally unrelated to Provider CRM projections.
 */
export const listAdminLeadOversight = query({
  args: {
    targetType: v.optional(leadTargetTypeValidator),
    status: v.optional(leadStatusValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminLeadOversightRowValidator),
  handler: async (ctx, args) => {
    await requirePermission(ctx, "admin.leads.review");
    assertAdminLeadPageSize(args.paginationOpts);
    const { targetType, status } = args;
    const result =
      targetType !== undefined && status !== undefined
        ? await ctx.db
            .query("leads")
            .withIndex("by_target_type_status_and_created", (index) =>
              index.eq("targetType", targetType).eq("status", status),
            )
            .order("desc")
            .paginate(args.paginationOpts)
        : targetType !== undefined
          ? await ctx.db
              .query("leads")
              .withIndex("by_target_type_and_created", (index) =>
                index.eq("targetType", targetType),
              )
              .order("desc")
              .paginate(args.paginationOpts)
          : status !== undefined
            ? await ctx.db
                .query("leads")
                .withIndex("by_status_and_created", (index) =>
                  index.eq("status", status),
                )
                .order("desc")
                .paginate(args.paginationOpts)
            : await ctx.db
                .query("leads")
                .withIndex("by_created")
                .order("desc")
                .paginate(args.paginationOpts);

    const professionalCache = new Map<
      Id<"professionals">,
      Promise<Doc<"professionals"> | null>
    >();
    const companyCache = new Map<
      Id<"companies">,
      Promise<Doc<"companies"> | null>
    >();
    return {
      ...result,
      page: await Promise.all(
        result.page.map((lead) =>
          presentAdminLead(ctx, lead, professionalCache, companyCache),
        ),
      ),
    };
  },
});
