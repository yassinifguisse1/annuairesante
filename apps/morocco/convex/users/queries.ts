import { query } from "../_generated/server";
import { v } from "convex/values";

import {
  findCountryUserForAuthenticatedUser,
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
    return countryUser === null
      ? null
      : await presentCurrentCountryUser(ctx, countryUser);
  },
});
