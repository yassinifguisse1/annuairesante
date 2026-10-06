import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";

import { api } from "@/convex/_generated/api";
import type { StudioPermissionKey } from "@/convex/studio/catalog";
import { pathnames } from "@/routing/pathnames";

/**
 * Server-side gate for every `/[locale]/studio/**` route. Authorization is the
 * two-layer internal boundary — an active internal team membership plus the
 * required editorial capability — resolved at the Convex data boundary, never
 * from sidebar visibility. It is entirely independent of the Country
 * Administration permission model, so a Platform Owner or Admin without internal
 * membership is denied and sent to the public site (never to `/espace/admin`).
 *
 * Returns a localized redirect path when access is denied, or `null` when the
 * caller may view the requested studio route.
 */
export async function resolveStudioRedirect(
  locale: string,
  requiredPermission: StudioPermissionKey = "editorial.read",
): Promise<string | null> {
  const token = await convexAuthNextjsToken();
  if (!token) return `/${locale}${pathnames.signIn}`;

  const access = await fetchQuery(
    api.studio.queries.getMyStudioAccess,
    {},
    { token },
  ).catch(() => null);

  if (!access || !access.isMember || !access.permissionKeys.includes("editorial.read")) {
    return `/${locale}`;
  }
  if (!access.permissionKeys.includes(requiredPermission)) {
    return `/${locale}${pathnames.studio}`;
  }
  return null;
}
