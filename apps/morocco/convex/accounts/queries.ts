import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { query } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import { requirePermission } from "../authorization/helpers";
import { presentCustomRoleName } from "../companies/helpers";
import {
  companyMemberRoleValidator,
  companyMemberStatusValidator,
  companyProfileStatusValidator,
} from "../companies/validators";
import {
  professionalMemberRoleValidator,
  professionalMemberStatusValidator,
  professionalProfileStatusValidator,
} from "../professionals/validators";
import { countryUserStatusValidator } from "../users/validators";
import { canChangeAdministrativeAccountStatus } from "./helpers";
import { accountStatusActionValidator } from "./validators";

const MAXIMUM_ACCOUNT_REFERENCE_LENGTH = 128;
/** Bounded per-account membership read for the admin view. */
const MAXIMUM_MEMBERSHIPS_SHOWN = 64;

const membershipValidator = v.union(
  v.object({
    type: v.literal("professional"),
    membershipId: v.id("professionalMembers"),
    listingId: v.id("professionals"),
    slug: v.string(),
    displayName: v.string(),
    profileStatus: professionalProfileStatusValidator,
    role: professionalMemberRoleValidator,
    status: professionalMemberStatusValidator,
  }),
  v.object({
    type: v.literal("company"),
    membershipId: v.id("companyMembers"),
    listingId: v.id("companies"),
    slug: v.string(),
    displayName: v.string(),
    profileStatus: companyProfileStatusValidator,
    role: companyMemberRoleValidator,
    customRoleName: v.optional(v.string()),
    status: companyMemberStatusValidator,
  }),
);

const accountSummaryValidator = v.object({
  countryUserId: v.id("countryUsers"),
  displayName: v.string(),
  email: v.string(),
  status: countryUserStatusValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
});

async function listMemberships(ctx: QueryCtx, countryUserId: Id<"countryUsers">) {
  const [professionalRows, companyRows] = await Promise.all([
    ctx.db
      .query("professionalMembers")
      .withIndex("by_user", (index) => index.eq("countryUserId", countryUserId))
      .take(MAXIMUM_MEMBERSHIPS_SHOWN),
    ctx.db
      .query("companyMembers")
      .withIndex("by_user", (index) => index.eq("countryUserId", countryUserId))
      .take(MAXIMUM_MEMBERSHIPS_SHOWN),
  ]);
  const professionals = await Promise.all(
    professionalRows.map(async (row) => {
      const listing = await ctx.db.get("professionals", row.professionalId);
      return listing === null ? null : {
        type: "professional" as const,
        membershipId: row._id,
        listingId: listing._id,
        slug: listing.slug,
        displayName: listing.displayName,
        profileStatus: listing.profileStatus,
        role: row.role,
        status: row.status,
      };
    }),
  );
  const companies = await Promise.all(
    companyRows.map(async (row) => {
      const listing = await ctx.db.get("companies", row.companyId);
      return listing === null ? null : {
        type: "company" as const,
        membershipId: row._id,
        listingId: listing._id,
        slug: listing.slug,
        displayName: listing.displayName,
        profileStatus: listing.profileStatus,
        role: row.role,
        ...(await presentCustomRoleName(ctx, row)),
        status: row.status,
      };
    }),
  );
  return [...professionals, ...companies].filter((row) => row !== null);
}

function summarize(account: Doc<"countryUsers">) {
  return {
    countryUserId: account._id,
    displayName: account.displayName,
    email: account.email,
    status: account.status,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

/**
 * Finds one account by the account reference shown in Personal Account
 * Settings, the same lookup the listing member tools use. It never searches by
 * email: `countryUsers` has no email index and email is not proof of identity.
 */
export const findAccount = query({
  args: { accountReference: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      account: accountSummaryValidator,
      hasAdministrativeAccess: v.boolean(),
      isSelf: v.boolean(),
      canChangeStatus: v.boolean(),
      memberships: v.array(membershipValidator),
    }),
  ),
  handler: async (ctx, { accountReference }) => {
    const actor = await requirePermission(ctx, "accounts.suspend");
    const reference = accountReference.trim();
    if (reference.length === 0 || reference.length > MAXIMUM_ACCOUNT_REFERENCE_LENGTH) return null;
    const id = ctx.db.normalizeId("countryUsers", reference);
    const account = id === null ? null : await ctx.db.get("countryUsers", id);
    if (account === null) return null;
    const administrative = await hasAdministrativeAccess(ctx, account._id);
    const isSelf = account._id === actor._id;
    const canChangeStatus = !isSelf &&
      (account.status === "active" || account.status === "suspended") &&
      (!administrative || (await canChangeAdministrativeAccountStatus(ctx, actor._id)));
    return {
      account: summarize(account),
      hasAdministrativeAccess: administrative,
      isSelf,
      canChangeStatus,
      memberships: await listMemberships(ctx, account._id),
    };
  },
});

export const listAccountStatusEvents = query({
  args: { countryUserId: v.id("countryUsers"), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(v.object({
    _id: v.id("countryUserStatusEvents"),
    action: accountStatusActionValidator,
    previousStatus: countryUserStatusValidator,
    newStatus: countryUserStatusValidator,
    reason: v.optional(v.string()),
    actorDisplayName: v.union(v.string(), v.null()),
    createdAt: v.number(),
  })),
  handler: async (ctx, { countryUserId, paginationOpts }) => {
    await requirePermission(ctx, "accounts.suspend");
    const result = await ctx.db
      .query("countryUserStatusEvents")
      .withIndex("by_country_user_and_created", (index) => index.eq("countryUserId", countryUserId))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map(async (event) => {
        const actor = await ctx.db.get("countryUsers", event.actorCountryUserId);
        return {
          _id: event._id,
          action: event.action,
          previousStatus: event.previousStatus,
          newStatus: event.newStatus,
          ...(event.reason === undefined ? {} : { reason: event.reason }),
          actorDisplayName: actor?.displayName ?? null,
          createdAt: event.createdAt,
        };
      })),
    };
  },
});

/** The suspended accounts, most recently changed first. */
export const listSuspendedAccounts = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(accountSummaryValidator),
  handler: async (ctx, { paginationOpts }) => {
    await requirePermission(ctx, "accounts.suspend");
    const result = await ctx.db
      .query("countryUsers")
      .withIndex("by_status_and_updated", (index) => index.eq("status", "suspended"))
      .order("desc")
      .paginate(paginationOpts);
    return { ...result, page: result.page.map(summarize) };
  },
});
