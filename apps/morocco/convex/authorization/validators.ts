import { v } from "convex/values";

export const administrativeRoleKeyValidator = v.union(
  v.literal("platform_owner"),
  v.literal("platform_admin"),
  v.literal("country_admin"),
  v.literal("country_staff"),
);

export const delegableAdministrativeRoleKeyValidator = v.union(
  v.literal("platform_admin"),
  v.literal("country_admin"),
  v.literal("country_staff"),
);

export const delegableAdministrativePermissionKeyValidator = v.union(
  v.literal("admin.providers.review"),
  v.literal("admin.verification.review"),
  v.literal("admin.leads.review"),
  v.literal("geography.manage"),
  v.literal("taxonomy.manage"),
  v.literal("professionals.manage"),
  v.literal("professionals.publish"),
  v.literal("professionals.members.manage"),
  v.literal("companies.manage"),
  v.literal("companies.publish"),
  v.literal("companies.members.manage"),
  v.literal("affiliations.manage"),
  v.literal("claims.manage"),
  v.literal("privacy.requests.manage"),
  v.literal("accounts.suspend"),
);

export const adminTeamAccessValidator = v.object({
  roleKeys: v.array(delegableAdministrativeRoleKeyValidator),
  permissionKeys: v.array(delegableAdministrativePermissionKeyValidator),
});

export const administrativeInvitationStatusValidator = v.union(
  v.literal("pending"),
  v.literal("accepted"),
  v.literal("revoked"),
  v.literal("expired"),
);

export const authorizationAuditActionValidator = v.union(
  v.literal("worker.invited"),
  v.literal("worker.activated"),
  v.literal("worker.suspended"),
  v.literal("worker.reactivated"),
  v.literal("country_access.granted"),
  v.literal("country_access.revoked"),
  v.literal("invitation.revoked"),
  v.literal("role.granted"),
  v.literal("role.revoked"),
  v.literal("permission.granted"),
  v.literal("permission.revoked"),
  v.literal("ownership.granted"),
  v.literal("ownership.revoked"),
);

export const authorizationAuditSourceValidator = v.union(
  v.literal("trusted_bootstrap"),
  v.literal("owner_api"),
  v.literal("invitation_acceptance"),
);
