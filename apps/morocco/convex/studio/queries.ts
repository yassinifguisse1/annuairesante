import { v } from "convex/values";

import { query } from "../_generated/server";
import { studioPermissionKeyValidator } from "./validators";
import { resolveStudioAccess } from "./helpers";

/**
 * The Studio access probe used by the `/studio` shell and every studio route
 * guard. Returns membership state and the caller's editorial capabilities.
 *
 * It never throws for a signed-in non-member (returns `isMember: false`), so
 * the shell can render a denial without leaking whether editorial data exists.
 * It reflects the two-layer boundary: `isMember` is the internal-team layer and
 * `permissionKeys` is the editorial-capability layer. A Country Platform Owner
 * or Admin with no internal membership receives `{ isMember: false }`.
 */
export const getMyStudioAccess = query({
  args: {},
  returns: v.object({
    isMember: v.boolean(),
    permissionKeys: v.array(studioPermissionKeyValidator),
  }),
  handler: async (ctx) => {
    const access = await resolveStudioAccess(ctx).catch(() => null);
    if (access === null) {
      return { isMember: false, permissionKeys: [] };
    }
    return { isMember: true, permissionKeys: access.permissionKeys };
  },
});
