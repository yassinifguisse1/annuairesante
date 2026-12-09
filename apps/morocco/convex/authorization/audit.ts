import { v } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { internalQuery } from "../_generated/server";
import { hasAdministrativeAccess } from "./accountSeparation";

// Administrative grants belong to a small team; the cap only bounds the read.
const MAXIMUM_GRANTS_SCANNED = 1_000;
const MAXIMUM_MEMBERSHIPS_COUNTED = 50;

/**
 * Release check for the Administrative / Provider account separation.
 *
 * The write-time guards stop new conflicts, but an account granted both before
 * the guards existed keeps both. Lists every account that holds effective
 * administrative access together with an active Professional or Company
 * membership so an operator can clear one side before launch. Returns only
 * internal ids and counts.
 */
export const listAccountSeparationConflicts = internalQuery({
  args: {},
  returns: v.object({
    conflicts: v.array(
      v.object({
        countryUserId: v.id("countryUsers"),
        activeProfessionalMemberships: v.number(),
        activeCompanyMemberships: v.number(),
      }),
    ),
    truncated: v.boolean(),
  }),
  handler: async (ctx) => {
    const [roleGrants, permissionGrants] = await Promise.all([
      ctx.db.query("roleAssignments").take(MAXIMUM_GRANTS_SCANNED + 1),
      ctx.db.query("permissionAssignments").take(MAXIMUM_GRANTS_SCANNED + 1),
    ]);
    const truncated =
      roleGrants.length > MAXIMUM_GRANTS_SCANNED ||
      permissionGrants.length > MAXIMUM_GRANTS_SCANNED;
    const candidates = new Set<Id<"countryUsers">>(
      [...roleGrants, ...permissionGrants]
        .slice(0, MAXIMUM_GRANTS_SCANNED * 2)
        .map((grant) => grant.countryUserId),
    );

    const conflicts = [];
    for (const countryUserId of candidates) {
      if (!(await hasAdministrativeAccess(ctx, countryUserId))) continue;
      const [professional, company] = await Promise.all([
        ctx.db
          .query("professionalMembers")
          .withIndex("by_user_and_status", (index) =>
            index.eq("countryUserId", countryUserId).eq("status", "active"),
          )
          .take(MAXIMUM_MEMBERSHIPS_COUNTED),
        ctx.db
          .query("companyMembers")
          .withIndex("by_user_and_status", (index) =>
            index.eq("countryUserId", countryUserId).eq("status", "active"),
          )
          .take(MAXIMUM_MEMBERSHIPS_COUNTED),
      ]);
      if (professional.length > 0 || company.length > 0) {
        conflicts.push({
          countryUserId,
          activeProfessionalMemberships: professional.length,
          activeCompanyMemberships: company.length,
        });
      }
    }
    return { conflicts, truncated };
  },
});
