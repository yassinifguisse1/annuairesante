import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const MAXIMUM_LINK_CANDIDATES = 10;

async function findCountryUserByAuthUser(ctx: MutationCtx, authUserId: Id<"users">) {
  return await ctx.db
    .query("countryUsers")
    .withIndex("by_auth_user", (q) => q.eq("authUserId", authUserId))
    .unique();
}

/**
 * One identity per verified email.
 *
 * Called by Convex Auth once an email code has proven `email` for the auth
 * user `userId` (email-code sign-in, sign-up confirmation, or password reset).
 * Returns the auth user the sign-in method must belong to; Convex Auth then
 * points the sign-in method's account at it.
 *
 * - If `userId` already owns a Country User, it stays as it is.
 * - Otherwise, if another auth user with the same *verified* email owns a
 *   Country User, the session is attached to that existing account (the
 *   oldest one, if legacy duplicates exist). A suspended Country User stays
 *   suspended: linking never changes its status.
 * - An auth user whose email was never verified (a password account created
 *   before confirmation was required) is never a link target.
 */
export async function resolveVerifiedIdentity(
  ctx: MutationCtx,
  userId: Id<"users">,
  email: string,
): Promise<Id<"users">> {
  const markVerified = async () => {
    await ctx.db.patch("users", userId, { email, emailVerificationTime: Date.now() });
    return userId;
  };

  if (await findCountryUserByAuthUser(ctx, userId)) return await markVerified();

  const candidates = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .take(MAXIMUM_LINK_CANDIDATES);
  let target: { userId: Id<"users">; countryUser: Doc<"countryUsers"> } | null = null;
  for (const candidate of candidates) {
    if (candidate._id === userId || candidate.emailVerificationTime === undefined) continue;
    const countryUser = await findCountryUserByAuthUser(ctx, candidate._id);
    if (countryUser !== null && (target === null || countryUser.createdAt < target.countryUser.createdAt)) {
      target = { userId: candidate._id, countryUser };
    }
  }
  if (target === null) return await markVerified();

  // The identity created for this sign-in method is now empty: remove it when
  // nothing else points at it.
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
    .take(2);
  const sessions = await ctx.db
    .query("authSessions")
    .withIndex("userId", (q) => q.eq("userId", userId))
    .take(1);
  if (accounts.length <= 1 && sessions.length === 0) await ctx.db.delete("users", userId);
  return target.userId;
}

/**
 * Sign-in through an identity provider (Google). The provider vouches for the
 * address, so it follows the same one-identity-per-email rule as an email code.
 * An address the provider has not verified is refused.
 */
export async function resolveOAuthIdentity(
  ctx: MutationCtx,
  existingUserId: Id<"users"> | null,
  profile: { email: string; emailVerified: boolean; name: string | undefined },
): Promise<Id<"users">> {
  if (!profile.emailVerified) {
    throw new ConvexError({ code: "EMAIL_NOT_VERIFIED", message: "This email address is not verified." });
  }
  const userId = existingUserId ??
    (await ctx.db.insert("users", { email: profile.email, ...(profile.name ? { name: profile.name } : {}) }));
  return await resolveVerifiedIdentity(ctx, userId, profile.email);
}
