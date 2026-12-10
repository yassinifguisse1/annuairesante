import { ConvexError, v } from "convex/values";

import { mutation } from "../_generated/server";
import {
  assertCountryUserActive,
  findCountryUserForAuthenticatedUser,
  findSuspendedCountryUserByEmail,
  requireAuthenticatedUser,
  requireCountryUser,
} from "./helpers";
import { presentCurrentCountryUser } from "./present";
import {
  currentCountryUserValidator,
  preferredLocaleValidator,
} from "./validators";

const MAXIMUM_DISPLAY_NAME_LENGTH = 100;

function normalizeDisplayName(displayName: string): string {
  const normalized = displayName.trim().replace(/\s+/g, " ");

  if (!normalized || normalized.length > MAXIMUM_DISPLAY_NAME_LENGTH) {
    throw new ConvexError({
      code: "INVALID_DISPLAY_NAME",
      message: `Display name must contain between 1 and ${MAXIMUM_DISPLAY_NAME_LENGTH} characters.`,
    });
  }

  return normalized;
}

export const ensureCurrentUser = mutation({
  args: {},
  returns: currentCountryUserValidator,
  handler: async (ctx) => {
    const authenticatedUser = await requireAuthenticatedUser(ctx);
    const { authSubject, authUser, authUserId } = authenticatedUser;
    const existing = await findCountryUserForAuthenticatedUser(
      ctx,
      authenticatedUser,
    );

    if (existing !== null) {
      assertCountryUserActive(existing);

      const normalizedEmail = authUser.email?.trim().toLocaleLowerCase("en-US");
      const identityNeedsMigration = existing.authSubject === undefined;

      if (
        identityNeedsMigration ||
        (normalizedEmail && existing.email !== normalizedEmail)
      ) {
        const updatedAt = Date.now();
        await ctx.db.patch("countryUsers", existing._id, {
          authSubject,
          authUserId,
          ...(normalizedEmail ? { email: normalizedEmail } : {}),
          updatedAt,
        });
        return await presentCurrentCountryUser(ctx, {
          ...existing,
          authSubject,
          authUserId,
          ...(normalizedEmail ? { email: normalizedEmail } : {}),
          updatedAt,
        });
      }

      return await presentCurrentCountryUser(ctx, existing);
    }

    if (!authUser.email) {
      throw new ConvexError({
        code: "AUTH_EMAIL_REQUIRED",
        message: "An email address is required for a Morocco account.",
      });
    }

    const email = authUser.email.trim().toLocaleLowerCase("en-US");
    // A suspended account stays suspended whichever way its owner signs in,
    // even when the new identity could not be linked to it (for example an
    // email code for the address of a password account never confirmed).
    const suspended = await findSuspendedCountryUserByEmail(ctx, email);
    if (suspended !== null) assertCountryUserActive(suspended);
    const now = Date.now();
    const displayName = normalizeDisplayName(
      authUser.name ?? email.split("@")[0] ?? email,
    );
    const countryUserId = await ctx.db.insert("countryUsers", {
      authSubject,
      authUserId,
      displayName,
      email,
      preferredLocale: "fr",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    const countryUser = await ctx.db.get("countryUsers", countryUserId);

    if (countryUser === null) {
      throw new ConvexError({
        code: "COUNTRY_USER_PROVISIONING_FAILED",
        message: "The Morocco application profile could not be provisioned.",
      });
    }

    return await presentCurrentCountryUser(ctx, countryUser);
  },
});

export const updateMyPreferences = mutation({
  args: {
    displayName: v.optional(v.string()),
    preferredLocale: v.optional(preferredLocaleValidator),
  },
  returns: currentCountryUserValidator,
  handler: async (ctx, args) => {
    const countryUser = await requireCountryUser(ctx);

    if (args.displayName === undefined && args.preferredLocale === undefined) {
      throw new ConvexError({
        code: "NO_CHANGES",
        message: "At least one preference must be provided.",
      });
    }

    const updates = {
      ...(args.displayName === undefined
        ? {}
        : { displayName: normalizeDisplayName(args.displayName) }),
      ...(args.preferredLocale === undefined
        ? {}
        : { preferredLocale: args.preferredLocale }),
      updatedAt: Date.now(),
    };

    await ctx.db.patch("countryUsers", countryUser._id, updates);
    return await presentCurrentCountryUser(ctx, {
      ...countryUser,
      ...updates,
    });
  },
});
