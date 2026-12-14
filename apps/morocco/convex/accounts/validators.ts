import { v } from "convex/values";

import { countryUserStatusValidator } from "../users/validators";

export const accountStatusActionValidator = v.union(
  v.literal("suspended"),
  v.literal("reinstated"),
);

export const countryUserStatusEventFieldsValidator = v.object({
  countryUserId: v.id("countryUsers"),
  action: accountStatusActionValidator,
  previousStatus: countryUserStatusValidator,
  newStatus: countryUserStatusValidator,
  reason: v.optional(v.string()),
  actorCountryUserId: v.id("countryUsers"),
  createdAt: v.number(),
});

export type AccountStatusAction = "suspended" | "reinstated";
