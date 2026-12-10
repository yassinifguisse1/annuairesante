import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import type { RoleKey } from "../authorization/catalog";
import { hasPermission, hasRole } from "../authorization/helpers";
import type { AccountStatusAction } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

export const MAXIMUM_ACCOUNT_STATUS_REASON_LENGTH = 1_000;
/** Bounded read of one administrative role's holders. */
const MAXIMUM_PROTECTED_ROLE_HOLDERS = 256;

/** Roles of which at least one active holder must always remain. */
const PROTECTED_ROLES = [
  { key: "platform_owner", code: "LAST_ACTIVE_OWNER", message: "The final active platform owner cannot be suspended." },
  { key: "country_admin", code: "LAST_ACTIVE_COUNTRY_ADMIN", message: "The final active country administrator cannot be suspended." },
] as const satisfies ReadonlyArray<{ key: RoleKey; code: string; message: string }>;

function accountError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export function sanitizeAccountStatusReason(value: string | undefined, required: boolean): string | undefined {
  const reason = value?.trim() ?? "";
  if (reason.length === 0) {
    if (required) accountError("SUSPENSION_REASON_REQUIRED", "A reason is required to suspend an account.");
    return undefined;
  }
  if (reason.length > MAXIMUM_ACCOUNT_STATUS_REASON_LENGTH) {
    accountError(
      "INVALID_SUSPENSION_REASON",
      `The reason must contain at most ${MAXIMUM_ACCOUNT_STATUS_REASON_LENGTH} characters.`,
    );
  }
  return reason;
}

/** Suspending or reinstating an administrative account needs owner-level `platform.admins.remove`. */
export async function canChangeAdministrativeAccountStatus(ctx: DatabaseCtx, actorId: Id<"countryUsers">) {
  return await hasPermission(ctx, actorId, "platform.admins.remove");
}

export async function assertCanChangeAccountStatus(
  ctx: MutationCtx,
  actor: Doc<"countryUsers">,
  target: Doc<"countryUsers">,
) {
  if (actor._id === target._id) {
    accountError("ACCOUNT_SELF_SUSPENSION", "You cannot change the status of your own account.");
  }
  if (await hasAdministrativeAccess(ctx, target._id)) {
    if (!(await canChangeAdministrativeAccountStatus(ctx, actor._id))) {
      accountError(
        "ADMIN_ACCOUNT_SUSPENSION_FORBIDDEN",
        "Only an account allowed to remove administrative access can suspend or reinstate an administrative account.",
      );
    }
  }
}

/** Refuses to suspend the last active holder of a protected administrative role. */
export async function protectLastActiveAdministrators(ctx: MutationCtx, target: Doc<"countryUsers">) {
  for (const protectedRole of PROTECTED_ROLES) {
    if (!(await hasRole(ctx, target._id, protectedRole.key))) continue;
    const role = await ctx.db
      .query("roles")
      .withIndex("by_key", (query) => query.eq("key", protectedRole.key))
      .unique();
    if (role === null) continue;
    const assignments = await ctx.db
      .query("roleAssignments")
      .withIndex("by_role", (query) => query.eq("roleId", role._id))
      .take(MAXIMUM_PROTECTED_ROLE_HOLDERS);
    const others = await Promise.all(
      assignments
        .filter(({ countryUserId }) => countryUserId !== target._id)
        .map(({ countryUserId }) => ctx.db.get("countryUsers", countryUserId)),
    );
    if (!others.some((user) => user?.status === "active")) {
      accountError(protectedRole.code, protectedRole.message);
    }
  }
}

export async function recordCountryUserStatusEvent(
  ctx: MutationCtx,
  event: {
    countryUserId: Id<"countryUsers">;
    action: AccountStatusAction;
    previousStatus: Doc<"countryUsers">["status"];
    newStatus: Doc<"countryUsers">["status"];
    reason: string | undefined;
    actorCountryUserId: Id<"countryUsers">;
    createdAt: number;
  },
) {
  const { reason, ...rest } = event;
  await ctx.db.insert("countryUserStatusEvents", { ...rest, ...(reason === undefined ? {} : { reason }) });
}
