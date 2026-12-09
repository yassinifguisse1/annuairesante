import { v } from "convex/values";

import { query } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import { requirePermission } from "../authorization/helpers";
import { countryUserStatusValidator } from "../users/validators";

const MAXIMUM_ACCOUNT_REFERENCE_LENGTH = 128;

/**
 * Resolves the account reference a Country User copies from Personal Account
 * Settings, so an administrator can add them to a listing. It never searches by
 * email. `canHoldMembership` is false for inactive and administrative accounts,
 * which the membership mutations refuse anyway.
 */
export const findMemberCandidate = query({
  args: {
    accountReference: v.string(),
    listingType: v.union(v.literal("professional"), v.literal("company")),
  },
  returns: v.union(
    v.null(),
    v.object({
      countryUserId: v.id("countryUsers"),
      displayName: v.string(),
      email: v.string(),
      status: countryUserStatusValidator,
      canHoldMembership: v.boolean(),
      hasAdministrativeAccess: v.boolean(),
    }),
  ),
  handler: async (ctx, { accountReference, listingType }) => {
    await requirePermission(
      ctx,
      listingType === "professional" ? "professionals.members.manage" : "companies.members.manage",
    );
    const reference = accountReference.trim();
    if (reference.length === 0 || reference.length > MAXIMUM_ACCOUNT_REFERENCE_LENGTH) return null;
    const id = ctx.db.normalizeId("countryUsers", reference);
    const account = id === null ? null : await ctx.db.get("countryUsers", id);
    if (account === null) return null;
    const administrative = await hasAdministrativeAccess(ctx, account._id);
    return {
      countryUserId: account._id,
      displayName: account.displayName,
      email: account.email,
      status: account.status,
      canHoldMembership: account.status === "active" && !administrative,
      hasAdministrativeAccess: administrative,
    };
  },
});
