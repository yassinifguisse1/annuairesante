import { v, type Infer } from "convex/values";

import type { Id } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { hasAdministrativeAccess } from "../authorization/accountSeparation";
import { MAXIMUM_COMPANY_MEMBERS } from "../companies/helpers";
import { requireActiveCountryUser } from "../users/helpers";

/**
 * What waits on the signed-in account (S2): its open Claims, its open
 * Verification requests, and listings it manages that an administrator sent
 * back with requested changes. Each list is bounded; only listing names,
 * slugs and states are returned.
 */

const PER_LIST = 10;
const MEMBERSHIP_SCAN = MAXIMUM_COMPANY_MEMBERS;

const kindValidator = v.union(v.literal("professional"), v.literal("company"));
const openStatusValidator = v.union(v.literal("pending_review"), v.literal("needs_more_information"));
const pendingItemValidator = v.object({
  kind: kindValidator,
  name: v.string(),
  slug: v.string(),
  status: openStatusValidator,
});
const changesItemValidator = v.object({ kind: kindValidator, name: v.string(), slug: v.string() });

export const pendingItemsValidator = v.object({
  claims: v.array(pendingItemValidator),
  verifications: v.array(pendingItemValidator),
  changesRequested: v.array(changesItemValidator),
});
export type PendingItems = Infer<typeof pendingItemsValidator>;

const OPEN_STATUSES = ["needs_more_information", "pending_review"] as const;

async function listing(ctx: QueryCtx, kind: "professional" | "company", id: Id<"professionals"> | Id<"companies">) {
  const doc = kind === "professional"
    ? await ctx.db.get("professionals", id as Id<"professionals">)
    : await ctx.db.get("companies", id as Id<"companies">);
  return doc === null ? null : { kind, name: doc.displayName, slug: doc.slug };
}

export const getMyPendingItems = query({
  args: {},
  returns: pendingItemsValidator,
  handler: async (ctx) => {
    const user = await requireActiveCountryUser(ctx);
    const empty = { claims: [], verifications: [], changesRequested: [] };
    if (await hasAdministrativeAccess(ctx, user._id)) return empty;

    const claims: PendingItems["claims"] = [];
    const verifications: PendingItems["verifications"] = [];
    for (const status of OPEN_STATUSES) {
      const [professionalClaims, companyClaims, professionalRequests, companyRequests] = await Promise.all([
        ctx.db.query("professionalClaims").withIndex("by_claimant_and_status", (q) =>
          q.eq("claimantCountryUserId", user._id).eq("status", status)).take(PER_LIST),
        ctx.db.query("companyClaims").withIndex("by_claimant_and_status", (q) =>
          q.eq("claimantCountryUserId", user._id).eq("status", status)).take(PER_LIST),
        ctx.db.query("professionalVerificationRequests").withIndex("by_submitter_and_status", (q) =>
          q.eq("submittedByCountryUserId", user._id).eq("status", status)).take(PER_LIST),
        ctx.db.query("companyVerificationRequests").withIndex("by_submitter_and_status", (q) =>
          q.eq("submittedByCountryUserId", user._id).eq("status", status)).take(PER_LIST),
      ]);
      for (const claim of professionalClaims) {
        const item = await listing(ctx, "professional", claim.professionalId);
        if (item) claims.push({ ...item, status });
      }
      for (const claim of companyClaims) {
        const item = await listing(ctx, "company", claim.companyId);
        if (item) claims.push({ ...item, status });
      }
      for (const request of professionalRequests) {
        const item = await listing(ctx, "professional", request.professionalId);
        if (item) verifications.push({ ...item, status });
      }
      for (const request of companyRequests) {
        const item = await listing(ctx, "company", request.companyId);
        if (item) verifications.push({ ...item, status });
      }
    }

    const changesRequested: PendingItems["changesRequested"] = [];
    const [professionalMemberships, companyMemberships] = await Promise.all([
      ctx.db.query("professionalMembers").withIndex("by_user_and_status", (q) =>
        q.eq("countryUserId", user._id).eq("status", "active")).take(MEMBERSHIP_SCAN),
      ctx.db.query("companyMembers").withIndex("by_user_and_status", (q) =>
        q.eq("countryUserId", user._id).eq("status", "active")).take(MEMBERSHIP_SCAN),
    ]);
    for (const membership of professionalMemberships) {
      if (changesRequested.length >= PER_LIST) break;
      const professional = await ctx.db.get("professionals", membership.professionalId);
      if (professional?.profileStatus !== "draft") continue;
      const latest = await ctx.db.query("professionalStatusEvents")
        .withIndex("by_professional", (q) => q.eq("professionalId", professional._id)).order("desc").first();
      if (latest?.action === "changes_requested") {
        changesRequested.push({ kind: "professional", name: professional.displayName, slug: professional.slug });
      }
    }
    for (const membership of companyMemberships) {
      if (changesRequested.length >= PER_LIST) break;
      if (membership.role !== "owner" && membership.role !== "manager") continue;
      const company = await ctx.db.get("companies", membership.companyId);
      if (company?.profileStatus !== "draft") continue;
      const latest = await ctx.db.query("companyStatusEvents")
        .withIndex("by_company", (q) => q.eq("companyId", company._id)).order("desc").first();
      if (latest?.action === "changes_requested") {
        changesRequested.push({ kind: "company", name: company.displayName, slug: company.slug });
      }
    }

    return {
      claims: claims.slice(0, PER_LIST),
      verifications: verifications.slice(0, PER_LIST),
      changesRequested,
    };
  },
});
