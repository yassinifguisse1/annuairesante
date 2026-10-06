import { v } from "convex/values";

import { appLocaleValidator } from "../localization";

export const preferredLocaleValidator = appLocaleValidator;

export const countryUserStatusValidator = v.union(
  v.literal("active"),
  v.literal("suspended"),
  v.literal("disabled"),
);

export const currentCountryUserValidator = v.object({
  _id: v.id("countryUsers"),
  displayName: v.string(),
  email: v.string(),
  preferredLocale: preferredLocaleValidator,
  status: countryUserStatusValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
});
