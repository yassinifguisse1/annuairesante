import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type DatabaseCtx = QueryCtx | MutationCtx;

export function buildConvexAuthSubject(
  issuer: string,
  authUserId: Doc<"users">["_id"],
): string {
  // Convex Auth's JWT subject contains a session ID. Pairing its issuer with
  // the stable auth user ID avoids persisting a session-specific identifier.
  return `${issuer}|${authUserId}`;
}

export async function requireAuthenticatedUser(ctx: DatabaseCtx): Promise<{
  authUser: Doc<"users">;
  authUserId: Doc<"users">["_id"];
  authSubject: string;
}> {
  const identity = await ctx.auth.getUserIdentity();
  const authUserId = await getAuthUserId(ctx);

  if (identity === null || authUserId === null) {
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Authentication is required.",
    });
  }

  const authUser = await ctx.db.get("users", authUserId);

  if (authUser === null) {
    throw new ConvexError({
      code: "AUTH_USER_NOT_FOUND",
      message: "The authenticated user no longer exists.",
    });
  }

  return {
    authUser,
    authUserId,
    authSubject: buildConvexAuthSubject(identity.issuer, authUserId),
  };
}

export async function findCountryUserByAuthSubject(
  ctx: DatabaseCtx,
  authSubject: string,
) {
  return await ctx.db
    .query("countryUsers")
    .withIndex("by_auth_subject", (query) =>
      query.eq("authSubject", authSubject),
    )
    .unique();
}

async function findLegacyCountryUserByAuthUser(
  ctx: DatabaseCtx,
  authUserId: Doc<"users">["_id"],
) {
  return await ctx.db
    .query("countryUsers")
    .withIndex("by_auth_user", (query) => query.eq("authUserId", authUserId))
    .unique();
}

export async function findCountryUserForAuthenticatedUser(
  ctx: DatabaseCtx,
  authenticatedUser: {
    authSubject: string;
    authUserId: Doc<"users">["_id"];
  },
) {
  const bySubject = await findCountryUserByAuthSubject(
    ctx,
    authenticatedUser.authSubject,
  );

  if (bySubject !== null) {
    return bySubject;
  }

  return await findLegacyCountryUserByAuthUser(
    ctx,
    authenticatedUser.authUserId,
  );
}

export async function requireActiveCountryUser(
  ctx: DatabaseCtx,
): Promise<Doc<"countryUsers">> {
  const authenticatedUser = await requireAuthenticatedUser(ctx);
  const countryUser = await findCountryUserForAuthenticatedUser(
    ctx,
    authenticatedUser,
  );

  if (countryUser === null) {
    throw new ConvexError({
      code: "COUNTRY_USER_NOT_FOUND",
      message: "The Morocco application profile has not been provisioned.",
    });
  }

  assertCountryUserActive(countryUser);

  return countryUser;
}

/**
 * Rejects a Country User that is not active. A suspended account gets the
 * distinct `ACCOUNT_SUSPENDED` code so the frontend can show its own screen.
 */
export function assertCountryUserActive(countryUser: Doc<"countryUsers">): void {
  if (countryUser.status === "suspended") {
    throw new ConvexError({
      code: "ACCOUNT_SUSPENDED",
      message: "This account is suspended.",
    });
  }

  if (countryUser.status !== "active") {
    throw new ConvexError({
      code: "COUNTRY_USER_INACTIVE",
      message: "Access to the Morocco application is disabled.",
    });
  }
}

/**
 * For public write paths that also accept anonymous visitors: a signed-in
 * session that belongs to a suspended account is refused instead of being
 * treated as anonymous.
 */
export async function rejectSuspendedSession(ctx: DatabaseCtx): Promise<void> {
  const identity = await ctx.auth.getUserIdentity();
  if (identity === null) return;
  const authUserId = await getAuthUserId(ctx);
  if (authUserId === null) return;
  const countryUser = await findCountryUserForAuthenticatedUser(ctx, {
    authSubject: buildConvexAuthSubject(identity.issuer, authUserId),
    authUserId,
  });
  if (countryUser !== null && countryUser.status !== "active") {
    assertCountryUserActive(countryUser);
  }
  if (countryUser === null) {
    const authUser = await ctx.db.get("users", authUserId);
    if (authUser?.email !== undefined && authUser.emailVerificationTime !== undefined) {
      const suspended = await findSuspendedCountryUserByEmail(ctx, authUser.email);
      if (suspended !== null) assertCountryUserActive(suspended);
    }
  }
}

/** A suspended Country User holding this email, used across sign-in methods. */
export async function findSuspendedCountryUserByEmail(ctx: DatabaseCtx, email: string) {
  const sameEmail = await ctx.db
    .query("countryUsers")
    .withIndex("by_email", (q) => q.eq("email", email.trim().toLocaleLowerCase("en-US")))
    .take(10);
  return sameEmail.find((other) => other.status === "suspended") ?? null;
}

// Compatibility aliases for existing Morocco functions. New authorization
// code uses the explicit names above.
export const requireAuthUser = requireAuthenticatedUser;
export const requireCountryUser = requireActiveCountryUser;

export function toCurrentCountryUser(countryUser: Doc<"countryUsers">) {
  return {
    _id: countryUser._id,
    displayName: countryUser.displayName,
    email: countryUser.email,
    preferredLocale: countryUser.preferredLocale,
    status: countryUser.status,
    createdAt: countryUser.createdAt,
    updatedAt: countryUser.updatedAt,
  };
}
