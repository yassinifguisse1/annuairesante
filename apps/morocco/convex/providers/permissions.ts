import { v } from "convex/values";

export {
  COMPANY_INVITATION_ROLES,
  COMPANY_MEMBER_PERMISSIONS,
  COMPANY_MEMBER_ROLES,
  DEFAULT_COMPANY_ROLE_PERMISSIONS,
  DEFAULT_PROFESSIONAL_ROLE_PERMISSIONS,
  PROFESSIONAL_INVITATION_ROLES,
  PROFESSIONAL_MEMBER_PERMISSIONS,
  PROFESSIONAL_MEMBER_ROLES,
  canAccessCompanyCrm,
  canAccessCompanyWorkspace,
  canAccessProfessionalWorkspace,
  canManageAllCompanyLeads,
  canManageCompanyTeam,
  canManageProfessionalLeads,
  canManageProfessionalTeam,
  canManageTargetCompanyMember,
  canManageTargetProfessionalMember,
  canViewCompanyTeam,
  canViewProfessionalTeam,
  getCompanyCrmScope,
  hasCompanyPermission,
  hasProfessionalPermission,
  isCustomCompanyPermissions,
  isCustomProfessionalPermissions,
  normalizeCompanyPermissions,
  normalizeProfessionalPermissions,
  resolveCompanyPermissions,
  resolveProfessionalPermissions,
  samePermissionList,
  storedCompanyPermissions,
  storedProfessionalPermissions,
  type CompanyInvitationRole,
  type CompanyMemberPermission,
  type CompanyMemberRole,
  type ProfessionalInvitationRole,
  type ProfessionalMemberPermission,
  type ProfessionalMemberRole,
} from "../../domain/provider-team-permissions";

export const professionalMemberPermissionValidator = v.union(
  v.literal("listing.edit"),
  v.literal("listing.submit"),
  v.literal("affiliations.manage"),
  v.literal("leads.manage"),
  v.literal("team.view"),
  v.literal("team.manage"),
);

export const companyMemberPermissionValidator = v.union(
  v.literal("listing.edit"),
  v.literal("listing.submit"),
  v.literal("affiliations.manage"),
  v.literal("leads.manage"),
  v.literal("leads.assigned"),
  v.literal("team.view"),
  v.literal("team.manage"),
);

export const invitationDeliveryValidator = v.union(
  v.literal("sending"),
  v.literal("sent"),
  v.literal("failed"),
  v.literal("link_only"),
);
