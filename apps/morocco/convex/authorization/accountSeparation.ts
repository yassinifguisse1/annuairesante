import { ConvexError } from "convex/values";

import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { ADMIN_PORTAL_PERMISSION_KEYS } from "./catalog";
import { hasAnyPermission } from "./helpers";

/**
 * An account is either administrative or a Provider Member, never both. These
 * guards run in the same transaction as the write they protect, so concurrent
 * grants and memberships cannot leave an account holding both.
 */
export async function hasAdministrativeAccess(
  ctx: QueryCtx | MutationCtx,
  countryUserId: Id<"countryUsers">,
): Promise<boolean> {
  return await hasAnyPermission(ctx, countryUserId, ADMIN_PORTAL_PERMISSION_KEYS);
}

/** Call before creating or reactivating a Professional or Company membership. */
export async function assertCanHoldProviderMembership(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
): Promise<void> {
  if (await hasAdministrativeAccess(ctx, countryUserId)) {
    throw new ConvexError({
      code: "ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP",
      message: "An administrative account cannot manage a Professional or Company.",
    });
  }
}

/** Call before granting an administrative role or direct permission. */
export async function assertCanHoldAdministrativeAccess(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
): Promise<void> {
  const [professional, company] = await Promise.all([
    ctx.db
      .query("professionalMembers")
      .withIndex("by_user_and_status", (index) =>
        index.eq("countryUserId", countryUserId).eq("status", "active"),
      )
      .first(),
    ctx.db
      .query("companyMembers")
      .withIndex("by_user_and_status", (index) =>
        index.eq("countryUserId", countryUserId).eq("status", "active"),
      )
      .first(),
  ]);
  if (professional !== null || company !== null) {
    throw new ConvexError({
      code: "PROVIDER_ACCOUNT_CANNOT_BE_ADMIN",
      message: "An account with an active Professional or Company membership cannot receive administrative access.",
    });
  }
}
