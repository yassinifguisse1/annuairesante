/**
 * Internal Editorial Studio capability catalog.
 *
 * This is a SEPARATE authorization domain from Country Administration. These
 * keys are NEVER seeded into the `permissions` table, never returned by
 * `getMyAuthorization` / `getSecurityCatalog`, and never grantable through any
 * admin delegation mutation (`platform.roles.manage`, `platform.permissions.
 * manage`, `platform.admins.invite`). They are held only by rows in
 * `internalTeamPermissions`, keyed by an active `internalTeamMembers` record.
 *
 * A Country Platform Owner / Admin therefore cannot see, reason about, grant,
 * or self-assign Studio access. Studio access is a two-layer check:
 *   active internal team membership  AND  the required editorial capability.
 */
export const STUDIO_PERMISSION_KEYS = [
  "editorial.read",
  "editorial.manage",
  "editorial.publish",
] as const;

export type StudioPermissionKey = (typeof STUDIO_PERMISSION_KEYS)[number];

/** The full capability set granted to the bootstrapped internal owner. */
export const STUDIO_OWNER_PERMISSION_KEYS: readonly StudioPermissionKey[] =
  STUDIO_PERMISSION_KEYS;

export function isStudioPermissionKey(value: string): value is StudioPermissionKey {
  return (STUDIO_PERMISSION_KEYS as readonly string[]).includes(value);
}
