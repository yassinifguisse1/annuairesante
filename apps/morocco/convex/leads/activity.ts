import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { query, type MutationCtx, type QueryCtx } from "../_generated/server";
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
  { dueAt, ...assignment }: {
    dueAt?: number | undefined;
    fromAssigneeCompanyMemberId?: Id<"companyMembers">;
    toAssigneeCompanyMemberId?: Id<"companyMembers">;
    fromAssigneeDisplayName?: string;
    toAssigneeDisplayName?: string;
  } = {},
) {
  await ctx.db.insert("leadActivityEvents", {
    leadId, kind, createdAt,
    actorCountryUserId: actor._id,
    actorDisplayName: actor.displayName,
    ...assignment,
    ...(dueAt === undefined ? {} : { dueAt }),
  });
  // Lead retention counts from the last activity on the Lead.
  await ctx.db.patch("leads", leadId, { lastActivityAt: createdAt });
}

export async function getCompanyAssigneeActivityName(
  ctx: QueryCtx | MutationCtx,
  companyId: Id<"companies">,
  memberId: Id<"companyMembers"> | undefined,
) {
  if (memberId === undefined) return null;
  const member = await ctx.db.get("companyMembers", memberId);
  if (member?.companyId !== companyId) return null;
  return (await ctx.db.get("countryUsers", member.countryUserId))?.displayName ?? null;
}

export const listLeadActivity = query({
  args: { provider: leadProviderValidator, leadId: v.id("leads"), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(leadActivityDtoValidator),
  handler: async (ctx, { provider, leadId, paginationOpts }) => {
    assertLeadPageSize(paginationOpts);
    const { lead } = await requireProviderLead(ctx, provider, leadId);
    const result = await ctx.db.query("leadActivityEvents")
      .withIndex("by_lead_and_created_at", (q) => q.eq("leadId", leadId))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map(async (item) => {
        const [actorDisplayName, fromAssigneeDisplayName, toAssigneeDisplayName] = await Promise.all([
          "actorDisplayName" in item
            ? item.actorDisplayName
            : ctx.db.get("countryUsers", item.actorCountryUserId).then((actor) => actor?.displayName ?? null),
          "actorDisplayName" in item
            ? item.fromAssigneeDisplayName ?? null
            : lead.targetType === "company" && "fromAssigneeCompanyMemberId" in item
              ? getCompanyAssigneeActivityName(ctx, lead.companyId, item.fromAssigneeCompanyMemberId)
              : null,
          "actorDisplayName" in item
            ? item.toAssigneeDisplayName ?? null
            : lead.targetType === "company" && "toAssigneeCompanyMemberId" in item
              ? getCompanyAssigneeActivityName(ctx, lead.companyId, item.toAssigneeCompanyMemberId)
              : null,
        ]);
        return {
          id: item._id,
          kind: item.kind,
          actorDisplayName,
          fromAssigneeDisplayName,
          toAssigneeDisplayName,
          createdAt: item.createdAt,
          dueAt: item.dueAt ?? null,
        };
      })),
    };
  },
});
