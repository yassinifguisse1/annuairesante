import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { query, type MutationCtx } from "../_generated/server";
import { assertLeadPageSize, requireProviderLead } from "./helpers";
import { leadActivityDtoValidator, leadProviderValidator, type LeadActivityKind } from "./validators";

// Record the action alongside the write, leaving note and follow-up content
// on their own records. Existing status events remain the status audit log.
export async function appendLeadActivity(
  ctx: MutationCtx,
  leadId: Id<"leads">,
  actor: Pick<Doc<"countryUsers">, "_id" | "displayName">,
  kind: LeadActivityKind,
  createdAt: number,
  dueAt?: number,
) {
  await ctx.db.insert("leadActivityEvents", {
    leadId, kind, createdAt,
    actorCountryUserId: actor._id,
    actorDisplayName: actor.displayName,
    ...(dueAt === undefined ? {} : { dueAt }),
  });
}

export const listLeadActivity = query({
  args: { provider: leadProviderValidator, leadId: v.id("leads"), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(leadActivityDtoValidator),
  handler: async (ctx, { provider, leadId, paginationOpts }) => {
    assertLeadPageSize(paginationOpts);
    await requireProviderLead(ctx, provider, leadId);
    const result = await ctx.db.query("leadActivityEvents")
      .withIndex("by_lead_and_created_at", (q) => q.eq("leadId", leadId))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map(async (item) => ({
        id: item._id,
        kind: item.kind,
        actorDisplayName: "actorDisplayName" in item
          ? item.actorDisplayName
          : (await ctx.db.get("countryUsers", item.actorCountryUserId))?.displayName ?? null,
        createdAt: item.createdAt,
        dueAt: item.dueAt ?? null,
      }))),
    };
  },
});
