import { v } from "convex/values";

export const internalTeamMemberStatusValidator = v.union(
  v.literal("active"),
  v.literal("suspended"),
);

export const studioPermissionKeyValidator = v.union(
  v.literal("editorial.read"),
  v.literal("editorial.manage"),
  v.literal("editorial.publish"),
);

/**
 * An internal Annuaire Santé team membership. This is NOT a Country User role
 * and NOT an administrative permission — it is the separate internal-operations
 * boundary that gates the Editorial Studio. It stores no `authSubject`, email
 * copy, or global role strings; the `countryUsers` record remains the sole
 * authentication identity.
 */
export const internalTeamMemberFieldsValidator = v.object({
  countryUserId: v.id("countryUsers"),
  status: internalTeamMemberStatusValidator,
  // Provenance only: how the very first internal member was provisioned. The
  // bootstrap sets "trusted_bootstrap"; later controlled provisioning may add
  // more sources without changing this contract.
  provisionedVia: v.union(v.literal("trusted_bootstrap")),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const internalTeamPermissionFieldsValidator = v.object({
  memberId: v.id("internalTeamMembers"),
  permissionKey: studioPermissionKeyValidator,
  createdAt: v.number(),
});
