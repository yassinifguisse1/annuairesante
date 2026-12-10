export const PERMISSIONS = [
  {
    key: "platform.admins.invite",
    description: "Invite administrative workers to the Morocco application.",
  },
  {
    key: "platform.admins.remove",
    description: "Suspend, reactivate, or remove administrative access.",
  },
  {
    key: "platform.roles.manage",
    description: "Grant and revoke delegable administrative roles.",
  },
  {
    key: "platform.permissions.manage",
    description: "Grant and revoke delegable administrative permissions.",
  },
  {
    key: "platform.settings.manage",
    description: "Manage platform-level settings when that domain is added.",
  },
  {
    key: "platform.audit.read",
    description: "Read the administrative authorization audit history.",
  },
  {
    key: "professional.profile.read",
    description: "Read a professional profile in an authenticated workspace.",
  },
  {
    key: "professional.profile.update",
    description: "Update a professional profile.",
  },
  {
    key: "company.profile.read",
    description: "Read a company profile in an authenticated workspace.",
  },
  { key: "company.profile.update", description: "Update a company profile." },
  { key: "company.members.read", description: "Read company memberships." },
  {
    key: "company.members.invite",
    description: "Invite a member to a company.",
  },
  { key: "crm.contacts.read", description: "Read CRM contacts." },
  { key: "crm.contacts.create", description: "Create CRM contacts." },
  { key: "crm.leads.read", description: "Read CRM leads." },
  { key: "crm.leads.assign", description: "Assign CRM leads." },
  {
    key: "verification.submit",
    description: "Submit a provider verification request.",
  },
  {
    key: "admin.providers.review",
    description: "Review providers as a Morocco administrator.",
  },
  {
    key: "admin.verification.review",
    description: "Review verification requests as a Morocco administrator.",
  },
  {
    key: "admin.leads.review",
    description: "Read privacy-safe Lead activity and outcomes for Morocco Providers.",
  },
  {
    key: "geography.manage",
    description: "Manage the Morocco geography catalog and physical locations.",
  },
  {
    key: "taxonomy.manage",
    description: "Manage the Morocco canonical taxonomy catalogs.",
  },
  {
    key: "professionals.manage",
    description:
      "Create and manage Morocco Professional profiles as an administrator.",
  },
  {
    key: "professionals.publish",
    description: "Publish, suspend, or archive Morocco Professional profiles.",
  },
  {
    key: "professionals.members.manage",
    description: "Assign and revoke Professional memberships.",
  },
  {
    key: "companies.manage",
    description:
      "Create and manage Morocco Company profiles and Branches as an administrator.",
  },
  {
    key: "companies.publish",
    description: "Publish, suspend, or archive Morocco Company profiles.",
  },
  {
    key: "companies.members.manage",
    description: "Assign and revoke entity-scoped Company memberships.",
  },
  {
    key: "affiliations.manage",
    description: "Support and moderate Professional–Company affiliations.",
  },
  {
    key: "claims.manage",
    description: "Review Professional and Company listing claims.",
  },
  {
    key: "privacy.requests.manage",
    description:
      "Review public correction, removal and objection requests about listings (Law 09-08).",
  },
  {
    key: "accounts.suspend",
    description:
      "Suspend and reinstate Morocco Country User accounts. Suspending an administrative account also requires platform.admins.remove.",
  },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

const ALL_PERMISSION_KEYS = PERMISSIONS.map(({ key }) => key);

export const OWNER_ONLY_PERMISSION_KEYS = [
  "platform.admins.invite",
  "platform.admins.remove",
  "platform.roles.manage",
  "platform.permissions.manage",
  "platform.settings.manage",
  "platform.audit.read",
] as const satisfies readonly PermissionKey[];

export const DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS = [
  "admin.providers.review",
  "admin.verification.review",
  "admin.leads.review",
  "geography.manage",
  "taxonomy.manage",
  "professionals.manage",
  "professionals.publish",
  "professionals.members.manage",
  "companies.manage",
  "companies.publish",
  "companies.members.manage",
  "affiliations.manage",
  "claims.manage",
  "privacy.requests.manage",
  "accounts.suspend",
] as const satisfies readonly PermissionKey[];

export const ADMIN_PORTAL_PERMISSION_KEYS = [
  ...OWNER_ONLY_PERMISSION_KEYS,
  ...DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
] as const satisfies readonly PermissionKey[];

export const ADMIN_ACTIVITY_PERMISSIONS = {
  claim: "claims.manage",
  verification: "admin.verification.review",
  authorization: "platform.audit.read",
} as const satisfies Record<string, PermissionKey>;

export const ROLES = [
  {
    key: "platform_owner",
    name: "Platform owner",
    description:
      "Client owner projection for the Morocco application with non-delegable owner authority.",
    permissions: ALL_PERMISSION_KEYS,
  },
  {
    key: "platform_admin",
    name: "Platform administrator",
    description:
      "Trusted worker whose permissions must be delegated explicitly by an owner.",
    permissions: [],
  },
  {
    key: "country_admin",
    name: "Country administrator",
    description: "Administers access and review workflows for Morocco.",
    permissions: DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
  },
  {
    key: "country_staff",
    name: "Country staff",
    description:
      "Morocco worker with no implicit permissions; grants are explicit and narrow.",
    permissions: [],
  },
] as const satisfies ReadonlyArray<{
  key: string;
  name: string;
  description: string;
  permissions: readonly PermissionKey[];
}>;

export type RoleKey = (typeof ROLES)[number]["key"];

export const ADMINISTRATIVE_ROLE_KEYS = [
  "platform_owner",
  "platform_admin",
  "country_admin",
  "country_staff",
] as const satisfies readonly RoleKey[];

export type AdministrativeRoleKey = (typeof ADMINISTRATIVE_ROLE_KEYS)[number];

export const DELEGABLE_ADMINISTRATIVE_ROLE_KEYS = [
  "platform_admin",
  "country_admin",
  "country_staff",
] as const satisfies readonly AdministrativeRoleKey[];

export type DelegableAdministrativeRoleKey = (typeof DELEGABLE_ADMINISTRATIVE_ROLE_KEYS)[number];
