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
  "geography.manage",
  "taxonomy.manage",
  "professionals.manage",
  "professionals.publish",
  "professionals.members.manage",
  "companies.manage",
  "companies.publish",
  "companies.members.manage",
] as const satisfies readonly PermissionKey[];

export const ADMIN_PORTAL_PERMISSION_KEYS = [
  ...OWNER_ONLY_PERMISSION_KEYS,
  ...DELEGABLE_ADMINISTRATIVE_PERMISSION_KEYS,
] as const satisfies readonly PermissionKey[];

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
  {
    key: "professional_owner",
    name: "Professional owner",
    description: "Owns a professional profile.",
    permissions: [
      "professional.profile.read",
      "professional.profile.update",
      "verification.submit",
    ],
  },
  {
    key: "professional_manager",
    name: "Professional manager",
    description: "Manages a professional profile.",
    permissions: [
      "professional.profile.read",
      "professional.profile.update",
      "verification.submit",
    ],
  },
  {
    key: "company_owner",
    name: "Company owner",
    description: "Owns a company workspace.",
    permissions: [
      "company.profile.read",
      "company.profile.update",
      "company.members.read",
      "company.members.invite",
      "crm.contacts.read",
      "crm.contacts.create",
      "crm.leads.read",
      "crm.leads.assign",
      "verification.submit",
    ],
  },
  {
    key: "company_manager",
    name: "Company manager",
    description: "Manages a company workspace.",
    permissions: [
      "company.profile.read",
      "company.profile.update",
      "company.members.read",
      "company.members.invite",
      "crm.contacts.read",
      "crm.contacts.create",
      "crm.leads.read",
      "crm.leads.assign",
      "verification.submit",
    ],
  },
  {
    key: "company_sales",
    name: "Company sales",
    description: "Works with company CRM contacts and leads.",
    permissions: [
      "company.profile.read",
      "crm.contacts.read",
      "crm.contacts.create",
      "crm.leads.read",
      "crm.leads.assign",
    ],
  },
  {
    key: "company_staff",
    name: "Company staff",
    description: "Has basic read access to a company workspace.",
    permissions: ["company.profile.read", "company.members.read"],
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

export type DelegableAdministrativeRoleKey = Exclude<
  AdministrativeRoleKey,
  "platform_owner"
>;
