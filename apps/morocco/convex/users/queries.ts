import { query } from "../_generated/server";
import { v } from "convex/values";

import {
  findCountryUserForAuthenticatedUser,
  findSuspendedCountryUserByEmail,
  requireAuthenticatedUser,
} from "./helpers";
import { presentCurrentCountryUser } from "./present";
import { currentCountryUserValidator } from "./validators";

export const getCurrentUser = query({
  args: {},
  returns: v.union(currentCountryUserValidator, v.null()),
  handler: async (ctx) => {
    if ((await ctx.auth.getUserIdentity()) === null) {
      return null;
    }

    const authenticatedUser = await requireAuthenticatedUser(ctx);
    const countryUser = await findCountryUserForAuthenticatedUser(
      ctx,
      authenticatedUser,
    );
    if (countryUser !== null) return await presentCurrentCountryUser(ctx, countryUser);

    // A verified identity that could not be linked (see users/identity.ts)
    // still sees the suspension of the account that holds its email, instead
    // of being provisioned a fresh account.
    const { authUser } = authenticatedUser;
    if (authUser.email === undefined || authUser.emailVerificationTime === undefined) return null;
    const suspended = await findSuspendedCountryUserByEmail(ctx, authUser.email);
    return suspended === null ? null : await presentCurrentCountryUser(ctx, suspended);
  },
});
