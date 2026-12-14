import { ConvexError, v, type Infer } from "convex/values";

import type { Doc, Id, TableNames } from "../_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";

/**
 * Operator-run account deletion (Law 09-08 data-rights requests).
 *
 * These are INTERNAL functions: they are not reachable from the browser and can
 * only be run with a deploy key or from the Convex dashboard, which is the
 * admin gate. See `docs/data-deletion-runbook.md`:
 *
 *   pnpm exec convex run --prod accounts/dataDeletion:previewAccountDeletion '{"countryUserId":"..."}'
 *   pnpm exec convex run --prod accounts/dataDeletion:deleteAccountData '{"countryUserId":"...","confirmEmail":"..."}'
 *
 * `deleteAccountData` deletes at most `DELETE_BUDGET` documents per call and
 * returns `{ done: false }` until everything is gone; the operator re-runs it
 * with the same arguments until it returns `{ done: true }`.
 *
 * What it deletes:
 * - draft listings whose only member is the account, with every child
 *   record (memberships, taxonomy links, contact methods, locations, claims,
 *   verification requests + evidence files, status events, Law 09-08 requests
 *   + attachments, quality records, affiliations, invitations) and every Lead
 *   addressed to them (with notes, follow-ups, status / activity / spam events);
 * - the account's memberships on every other listing (published, pending,
 *   suspended or archived listings, and drafts shared with other members, are
 *   kept: they belong to the directory or to the other members);
 * - Leads the account sent as a visitor, with their children;
 * - the account's own claims, verification upload grants, suspension history
 *   and inactive internal team membership;
 * - its Convex Auth rows (users, authAccounts, authSessions,
 *   authRefreshTokens, authVerificationCodes) and finally the countryUsers row.
 *
 * It refuses an account that is still active (suspend it first so nothing new
 * is written between batches) or that holds administrative access.
 */

const DELETE_BUDGET = 200;
const MEMBERSHIP_BATCH = 10;
const PREVIEW_LIMIT = 50;

type Ctx = MutationCtx;

type DeletedCounts = Partial<Record<TableNames | "_storage", number>>;

export class Budget {
  remaining: number;
  readonly deleted: DeletedCounts = {};
  readonly deletedListings: { kind: "professional" | "company"; id: string; slug: string }[] = [];
  readonly removedMemberships: { kind: "professional" | "company"; listingId: string; slug: string | null; profileStatus: string | null }[] = [];

  constructor(limit: number) {
    this.remaining = limit;
  }

  get exhausted() {
    return this.remaining <= 0;
  }

  count(table: TableNames | "_storage") {
    this.deleted[table] = (this.deleted[table] ?? 0) + 1;
    this.remaining -= 1;
  }
}

async function remove<T extends TableNames>(ctx: Ctx, budget: Budget, table: T, id: Id<T>) {
  await ctx.db.delete(table, id);
  budget.count(table);
}

async function removeStorage(ctx: Ctx, budget: Budget, storageId: Id<"_storage">) {
  // A blob may already be gone (e.g. swept); deleting is best effort.
  const blob = await ctx.db.system.get("_storage", storageId);
  if (blob === null) return;
  await ctx.storage.delete(storageId);
  budget.count("_storage");
}

/**
 * Deletes rows returned by `fetch` until none remain or the budget runs out.
 * `beforeDelete` removes a row's own children first and returns false when it
 * ran out of budget before finishing them. Returns true when the set is empty.
 */
export async function drain<T extends TableNames>(
  ctx: Ctx,
  budget: Budget,
  table: T,
  fetch: (limit: number) => Promise<Doc<T>[]>,
  beforeDelete?: (doc: Doc<T>) => Promise<boolean>,
): Promise<boolean> {
  while (!budget.exhausted) {
    const rows = await fetch(Math.min(budget.remaining, 50));
    if (rows.length === 0) return true;
    for (const row of rows) {
      if (beforeDelete && !(await beforeDelete(row))) return false;
      if (budget.exhausted) return false;
      await remove(ctx, budget, table, row._id);
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------------

export async function purgeLeadChildren(ctx: Ctx, budget: Budget, leadId: Id<"leads">): Promise<boolean> {
  return (
    (await drain(ctx, budget, "leadNotes", (n) =>
      ctx.db.query("leadNotes").withIndex("by_lead_and_created_at", (q) => q.eq("leadId", leadId)).take(n))) &&
    (await drain(ctx, budget, "leadFollowUps", (n) =>
      ctx.db.query("leadFollowUps")
        .withIndex("by_lead_cancelled_completed_due_date_schedule_at", (q) => q.eq("leadId", leadId))
        .take(n))) &&
    (await drain(ctx, budget, "leadStatusEvents", (n) =>
      ctx.db.query("leadStatusEvents").withIndex("by_lead_and_created_at", (q) => q.eq("leadId", leadId)).take(n))) &&
    (await drain(ctx, budget, "leadActivityEvents", (n) =>
      ctx.db.query("leadActivityEvents").withIndex("by_lead_and_created_at", (q) => q.eq("leadId", leadId)).take(n))) &&
    (await drain(ctx, budget, "leadSpamEvents", (n) =>
      ctx.db.query("leadSpamEvents").withIndex("by_lead_and_created", (q) => q.eq("leadId", leadId)).take(n)))
  );
}

function leadChildrenFirst(ctx: Ctx, budget: Budget) {
  return (lead: Doc<"leads">) => purgeLeadChildren(ctx, budget, lead._id);
}

// ---------------------------------------------------------------------------
// Shared listing children
// ---------------------------------------------------------------------------

async function purgeListingRequest(ctx: Ctx, budget: Budget, request: Doc<"listingRequests">) {
  const eventsDone = await drain(ctx, budget, "listingRequestEvents", (n) =>
    ctx.db.query("listingRequestEvents")
      .withIndex("by_request_and_created", (q) => q.eq("requestId", request._id))
      .take(n));
  if (!eventsDone || budget.exhausted) return false;
  if (request.attachmentStorageId !== undefined) {
    await removeStorage(ctx, budget, request.attachmentStorageId);
    await ctx.db.patch("listingRequests", request._id, { attachmentStorageId: undefined });
  }
  return !budget.exhausted;
}

async function purgeAffiliationBranches(ctx: Ctx, budget: Budget, affiliation: Doc<"professionalCompanyAffiliations">) {
  return await drain(ctx, budget, "professionalAffiliationBranches", (n) =>
    ctx.db.query("professionalAffiliationBranches")
      .withIndex("by_affiliation_and_branch", (q) => q.eq("affiliationId", affiliation._id))
      .take(n));
}

/** Deletes a location once no professional location or company branch uses it any more. */
async function removeLocationIfUnused(ctx: Ctx, budget: Budget, locationId: Id<"locations">) {
  const [professionalUse, branchUse] = await Promise.all([
    ctx.db.query("professionalLocations").withIndex("by_location", (q) => q.eq("locationId", locationId)).first(),
    ctx.db.query("companyBranches").withIndex("by_location", (q) => q.eq("locationId", locationId)).first(),
  ]);
  if (professionalUse !== null || branchUse !== null) return;
  if ((await ctx.db.get("locations", locationId)) === null) return;
  await remove(ctx, budget, "locations", locationId);
}

// ---------------------------------------------------------------------------
// Professional draft listing
// ---------------------------------------------------------------------------

async function purgeProfessional(ctx: Ctx, budget: Budget, professional: Doc<"professionals">): Promise<boolean> {
  const id = professional._id;
  const steps: (() => Promise<boolean>)[] = [
    () => drain(ctx, budget, "leads", (n) =>
      ctx.db.query("leads").withIndex("by_professional_visibility_and_created", (q) => q.eq("professionalId", id)).take(n),
    leadChildrenFirst(ctx, budget)),
    () => drain(ctx, budget, "professionalVerificationRequests", (n) =>
      ctx.db.query("professionalVerificationRequests").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n),
    (request) => drain(ctx, budget, "professionalVerificationEvidence", (n) =>
      ctx.db.query("professionalVerificationEvidence").withIndex("by_request", (q) => q.eq("requestId", request._id)).take(n),
    async (evidence) => {
      await removeStorage(ctx, budget, evidence.storageId);
      return !budget.exhausted;
    })),
    () => drain(ctx, budget, "professionalVerificationEvents", (n) =>
      ctx.db.query("professionalVerificationEvents").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "professionalStatusEvents", (n) =>
      ctx.db.query("professionalStatusEvents").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "professionalClaims", (n) =>
      ctx.db.query("professionalClaims").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "listingRequests", (n) =>
      ctx.db.query("listingRequests").withIndex("by_professional_and_created", (q) => q.eq("professionalId", id)).take(n),
    (request) => purgeListingRequest(ctx, budget, request)),
    () => drain(ctx, budget, "professionalCompanyAffiliations", (n) =>
      ctx.db.query("professionalCompanyAffiliations").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n),
    (affiliation) => purgeAffiliationBranches(ctx, budget, affiliation)),
    () => drain(ctx, budget, "professionalProfessions", (n) =>
      ctx.db.query("professionalProfessions").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "professionalSpecialties", (n) =>
      ctx.db.query("professionalSpecialties").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "professionalServices", (n) =>
      ctx.db.query("professionalServices").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "professionalLanguages", (n) =>
      ctx.db.query("professionalLanguages").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    async () => {
      // Delete the link first, then the location it pointed to once unused.
      while (!budget.exhausted) {
        const link = await ctx.db.query("professionalLocations")
          .withIndex("by_professional", (q) => q.eq("professionalId", id))
          .first();
        if (link === null) return true;
        await remove(ctx, budget, "professionalLocations", link._id);
        if (budget.exhausted) return false;
        await removeLocationIfUnused(ctx, budget, link.locationId);
      }
      return false;
    },
    () => drain(ctx, budget, "professionalServiceAreas", (n) =>
      ctx.db.query("professionalServiceAreas").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "professionalContactMethods", (n) =>
      ctx.db.query("professionalContactMethods").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "listingQualityIssues", (n) =>
      ctx.db.query("listingQualityIssues").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "listingNameKeys", (n) =>
      ctx.db.query("listingNameKeys").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
    () => drain(ctx, budget, "professionalMembers", (n) =>
      ctx.db.query("professionalMembers").withIndex("by_professional", (q) => q.eq("professionalId", id)).take(n)),
  ];
  for (const step of steps) {
    if (!(await step())) return false;
  }
  if (budget.exhausted) return false;
  await remove(ctx, budget, "professionals", id);
  budget.deletedListings.push({ kind: "professional", id, slug: professional.slug });
  return true;
}

// ---------------------------------------------------------------------------
// Company draft listing
// ---------------------------------------------------------------------------

async function purgeCompany(ctx: Ctx, budget: Budget, company: Doc<"companies">): Promise<boolean> {
  const id = company._id;
  const steps: (() => Promise<boolean>)[] = [
    () => drain(ctx, budget, "leads", (n) =>
      ctx.db.query("leads").withIndex("by_company_visibility_and_created", (q) => q.eq("companyId", id)).take(n),
    leadChildrenFirst(ctx, budget)),
    () => drain(ctx, budget, "companyVerificationRequests", (n) =>
      ctx.db.query("companyVerificationRequests").withIndex("by_company", (q) => q.eq("companyId", id)).take(n),
    (request) => drain(ctx, budget, "companyVerificationEvidence", (n) =>
      ctx.db.query("companyVerificationEvidence").withIndex("by_request", (q) => q.eq("requestId", request._id)).take(n),
    async (evidence) => {
      await removeStorage(ctx, budget, evidence.storageId);
      return !budget.exhausted;
    })),
    () => drain(ctx, budget, "companyVerificationEvents", (n) =>
      ctx.db.query("companyVerificationEvents").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyStatusEvents", (n) =>
      ctx.db.query("companyStatusEvents").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyClaims", (n) =>
      ctx.db.query("companyClaims").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "listingRequests", (n) =>
      ctx.db.query("listingRequests").withIndex("by_company_and_created", (q) => q.eq("companyId", id)).take(n),
    (request) => purgeListingRequest(ctx, budget, request)),
    () => drain(ctx, budget, "professionalCompanyAffiliations", (n) =>
      ctx.db.query("professionalCompanyAffiliations").withIndex("by_company", (q) => q.eq("companyId", id)).take(n),
    (affiliation) => purgeAffiliationBranches(ctx, budget, affiliation)),
    () => drain(ctx, budget, "companyInvitations", (n) =>
      ctx.db.query("companyInvitations").withIndex("by_company_and_email", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyCategoryLinks", (n) =>
      ctx.db.query("companyCategoryLinks").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyServices", (n) =>
      ctx.db.query("companyServices").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyEquipmentImages", (n) =>
      ctx.db.query("companyEquipmentImages").withIndex("by_company", (q) => q.eq("companyId", id)).take(n),
    async (image) => {
      await removeStorage(ctx, budget, image.storageId);
      return !budget.exhausted;
    }),
    () => drain(ctx, budget, "companyEquipment", (n) =>
      ctx.db.query("companyEquipment").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    async () => {
      // Branch children first, then the branch, then its location once unused.
      while (!budget.exhausted) {
        const branch = await ctx.db.query("companyBranches")
          .withIndex("by_company", (q) => q.eq("companyId", id))
          .first();
        if (branch === null) return true;
        const childrenDone =
          (await drain(ctx, budget, "branchContactMethods", (n) =>
            ctx.db.query("branchContactMethods").withIndex("by_branch", (q) => q.eq("branchId", branch._id)).take(n))) &&
          (await drain(ctx, budget, "professionalAffiliationBranches", (n) =>
            ctx.db.query("professionalAffiliationBranches")
              .withIndex("by_branch_and_status", (q) => q.eq("branchId", branch._id))
              .take(n)));
        if (!childrenDone || budget.exhausted) return false;
        await remove(ctx, budget, "companyBranches", branch._id);
        if (budget.exhausted) return false;
        await removeLocationIfUnused(ctx, budget, branch.locationId);
      }
      return false;
    },
    () => drain(ctx, budget, "companyServiceAreas", (n) =>
      ctx.db.query("companyServiceAreas").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyContactMethods", (n) =>
      ctx.db.query("companyContactMethods").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "listingQualityIssues", (n) =>
      ctx.db.query("listingQualityIssues").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "listingNameKeys", (n) =>
      ctx.db.query("listingNameKeys").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyMembers", (n) =>
      ctx.db.query("companyMembers").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
    () => drain(ctx, budget, "companyCustomRoles", (n) =>
      ctx.db.query("companyCustomRoles").withIndex("by_company", (q) => q.eq("companyId", id)).take(n)),
  ];
  for (const step of steps) {
    if (!(await step())) return false;
  }
  if (budget.exhausted) return false;
  await remove(ctx, budget, "companies", id);
  budget.deletedListings.push({ kind: "company", id, slug: company.slug });
  return true;
}

// ---------------------------------------------------------------------------
// Decisions shared by the preview and the deletion
// ---------------------------------------------------------------------------

type ListingAction = "delete_draft_listing" | "remove_membership";

/**
 * Any other membership row (active, suspended or archived) keeps the listing:
 * a draft is deleted only when the account is its only member.
 */
async function hasOtherProfessionalMember(
  ctx: QueryCtx,
  professionalId: Id<"professionals">,
  countryUserId: Id<"countryUsers">,
) {
  const members = await ctx.db.query("professionalMembers")
    .withIndex("by_professional", (q) => q.eq("professionalId", professionalId))
    .take(2);
  return members.some((member) => member.countryUserId !== countryUserId);
}

async function hasOtherCompanyMember(
  ctx: QueryCtx,
  companyId: Id<"companies">,
  countryUserId: Id<"countryUsers">,
) {
  const members = await ctx.db.query("companyMembers")
    .withIndex("by_company", (q) => q.eq("companyId", companyId))
    .take(2);
  return members.some((member) => member.countryUserId !== countryUserId);
}

/** Only a draft listing whose only member is this account is deleted. */
function listingAction(profileStatus: string, otherMembers: boolean): ListingAction {
  return profileStatus === "draft" && !otherMembers ? "delete_draft_listing" : "remove_membership";
}

async function administrativeAccessBlockers(ctx: QueryCtx, countryUserId: Id<"countryUsers">) {
  const [role, permission, internalMember] = await Promise.all([
    ctx.db.query("roleAssignments").withIndex("by_user", (q) => q.eq("countryUserId", countryUserId)).first(),
    ctx.db.query("permissionAssignments").withIndex("by_user", (q) => q.eq("countryUserId", countryUserId)).first(),
    ctx.db.query("internalTeamMembers").withIndex("by_country_user", (q) => q.eq("countryUserId", countryUserId)).first(),
  ]);
  const blockers: string[] = [];
  if (role !== null) blockers.push("role_assignment");
  if (permission !== null) blockers.push("permission_assignment");
  if (internalMember !== null && internalMember.status === "active") blockers.push("active_internal_team_member");
  return blockers;
}

function authUserIdFor(ctx: QueryCtx, countryUser: Doc<"countryUsers">): Id<"users"> | null {
  if (countryUser.authUserId !== undefined) return countryUser.authUserId;
  // authSubject is `${issuer}|${authUserId}`.
  const candidate = countryUser.authSubject?.split("|").at(-1);
  return candidate ? ctx.db.normalizeId("users", candidate) : null;
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// Preview
// ---------------------------------------------------------------------------

const previewListingValidator = v.object({
  kind: v.union(v.literal("professional"), v.literal("company")),
  listingId: v.string(),
  slug: v.union(v.string(), v.null()),
  profileStatus: v.union(v.string(), v.null()),
  otherMembers: v.boolean(),
  action: v.union(v.literal("delete_draft_listing"), v.literal("remove_membership")),
});

/**
 * Read-only: what `deleteAccountData` would do. Lists are capped at
 * PREVIEW_LIMIT; `truncated` says when there is more.
 */
export const previewAccountDeletion = internalQuery({
  args: { countryUserId: v.id("countryUsers") },
  returns: v.union(
    v.null(),
    v.object({
      email: v.string(),
      status: v.string(),
      blockers: v.array(v.string()),
      listings: v.array(previewListingValidator),
      requestedLeads: v.number(),
      claims: v.number(),
      truncated: v.boolean(),
    }),
  ),
  handler: async (ctx, args) => {
    const countryUser = await ctx.db.get("countryUsers", args.countryUserId);
    if (countryUser === null) return null;
    const blockers = await administrativeAccessBlockers(ctx, countryUser._id);
    if (countryUser.status === "active") blockers.push("account_still_active");

    const [professionalMemberships, companyMemberships, requestedLeads, professionalClaims, companyClaims] =
      await Promise.all([
        ctx.db.query("professionalMembers").withIndex("by_user", (q) => q.eq("countryUserId", countryUser._id)).take(PREVIEW_LIMIT + 1),
        ctx.db.query("companyMembers").withIndex("by_user", (q) => q.eq("countryUserId", countryUser._id)).take(PREVIEW_LIMIT + 1),
        ctx.db.query("leads").withIndex("by_requester_and_created", (q) => q.eq("requesterCountryUserId", countryUser._id)).take(PREVIEW_LIMIT + 1),
        ctx.db.query("professionalClaims").withIndex("by_claimant_and_status", (q) => q.eq("claimantCountryUserId", countryUser._id)).take(PREVIEW_LIMIT + 1),
        ctx.db.query("companyClaims").withIndex("by_claimant_and_status", (q) => q.eq("claimantCountryUserId", countryUser._id)).take(PREVIEW_LIMIT + 1),
      ]);

    const listings: Infer<typeof previewListingValidator>[] = [];
    for (const membership of professionalMemberships.slice(0, PREVIEW_LIMIT)) {
      const listing = await ctx.db.get("professionals", membership.professionalId);
      const otherMembers = await hasOtherProfessionalMember(ctx, membership.professionalId, countryUser._id);
      listings.push({
        kind: "professional",
        listingId: membership.professionalId,
        slug: listing?.slug ?? null,
        profileStatus: listing?.profileStatus ?? null,
        otherMembers,
        action: listing === null ? "remove_membership" : listingAction(listing.profileStatus, otherMembers),
      });
    }
    for (const membership of companyMemberships.slice(0, PREVIEW_LIMIT)) {
      const listing = await ctx.db.get("companies", membership.companyId);
      const otherMembers = await hasOtherCompanyMember(ctx, membership.companyId, countryUser._id);
      listings.push({
        kind: "company",
        listingId: membership.companyId,
        slug: listing?.slug ?? null,
        profileStatus: listing?.profileStatus ?? null,
        otherMembers,
        action: listing === null ? "remove_membership" : listingAction(listing.profileStatus, otherMembers),
      });
    }

    return {
      email: countryUser.email,
      status: countryUser.status,
      blockers,
      listings,
      requestedLeads: Math.min(requestedLeads.length, PREVIEW_LIMIT),
      claims: Math.min(professionalClaims.length + companyClaims.length, PREVIEW_LIMIT),
      truncated: [professionalMemberships, companyMemberships, requestedLeads, professionalClaims, companyClaims]
        .some((rows) => rows.length > PREVIEW_LIMIT),
    };
  },
});

// ---------------------------------------------------------------------------
// Deletion
// ---------------------------------------------------------------------------

async function processProfessionalMemberships(ctx: Ctx, budget: Budget, countryUserId: Id<"countryUsers">) {
  while (!budget.exhausted) {
    const memberships = await ctx.db.query("professionalMembers")
      .withIndex("by_user", (q) => q.eq("countryUserId", countryUserId))
      .take(MEMBERSHIP_BATCH);
    if (memberships.length === 0) return true;
    for (const membership of memberships) {
      const listing = await ctx.db.get("professionals", membership.professionalId);
      const otherMembers = await hasOtherProfessionalMember(ctx, membership.professionalId, countryUserId);
      if (listing !== null && listingAction(listing.profileStatus, otherMembers) === "delete_draft_listing") {
        if (!(await purgeProfessional(ctx, budget, listing))) return false;
        continue;
      }
      if (budget.exhausted) return false;
      await remove(ctx, budget, "professionalMembers", membership._id);
      budget.removedMemberships.push({
        kind: "professional",
        listingId: membership.professionalId,
        slug: listing?.slug ?? null,
        profileStatus: listing?.profileStatus ?? null,
      });
    }
  }
  return false;
}

async function processCompanyMemberships(ctx: Ctx, budget: Budget, countryUserId: Id<"countryUsers">) {
  while (!budget.exhausted) {
    const memberships = await ctx.db.query("companyMembers")
      .withIndex("by_user", (q) => q.eq("countryUserId", countryUserId))
      .take(MEMBERSHIP_BATCH);
    if (memberships.length === 0) return true;
    for (const membership of memberships) {
      const listing = await ctx.db.get("companies", membership.companyId);
      const otherMembers = await hasOtherCompanyMember(ctx, membership.companyId, countryUserId);
      if (listing !== null && listingAction(listing.profileStatus, otherMembers) === "delete_draft_listing") {
        if (!(await purgeCompany(ctx, budget, listing))) return false;
        continue;
      }
      if (budget.exhausted) return false;
      // Leads assigned to this member keep a dangling `assignment.memberId`;
      // the inbox already renders a missing member as an inactive assignee.
      await remove(ctx, budget, "companyMembers", membership._id);
      budget.removedMemberships.push({
        kind: "company",
        listingId: membership.companyId,
        slug: listing?.slug ?? null,
        profileStatus: listing?.profileStatus ?? null,
      });
    }
  }
  return false;
}

async function purgeAuthUser(ctx: Ctx, budget: Budget, userId: Id<"users">) {
  const sessionsDone = await drain(ctx, budget, "authSessions", (n) =>
    ctx.db.query("authSessions").withIndex("userId", (q) => q.eq("userId", userId)).take(n),
  (session) => drain(ctx, budget, "authRefreshTokens", (n) =>
    ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", session._id)).take(n)));
  if (!sessionsDone) return false;
  const accountsDone = await drain(ctx, budget, "authAccounts", (n) =>
    ctx.db.query("authAccounts").withIndex("userIdAndProvider", (q) => q.eq("userId", userId)).take(n),
  (account) => drain(ctx, budget, "authVerificationCodes", (n) =>
    ctx.db.query("authVerificationCodes").withIndex("accountId", (q) => q.eq("accountId", account._id)).take(n)));
  if (!accountsDone || budget.exhausted) return false;
  if ((await ctx.db.get("users", userId)) !== null) await remove(ctx, budget, "users", userId);
  return true;
}

const deletedListingValidator = v.object({
  kind: v.union(v.literal("professional"), v.literal("company")),
  id: v.string(),
  slug: v.string(),
});
const removedMembershipValidator = v.object({
  kind: v.union(v.literal("professional"), v.literal("company")),
  listingId: v.string(),
  slug: v.union(v.string(), v.null()),
  profileStatus: v.union(v.string(), v.null()),
});

export const deleteAccountData = internalMutation({
  args: {
    countryUserId: v.id("countryUsers"),
    /** Must match the account's e-mail: a guard against a mistyped id. */
    confirmEmail: v.string(),
  },
  returns: v.object({
    done: v.boolean(),
    accountDeleted: v.boolean(),
    deleted: v.record(v.string(), v.number()),
    deletedListings: v.array(deletedListingValidator),
    removedMemberships: v.array(removedMembershipValidator),
  }),
  handler: async (ctx, args) => {
    const countryUser = await ctx.db.get("countryUsers", args.countryUserId);
    if (countryUser === null) {
      // Already deleted by an earlier run: nothing left to do.
      return { done: true, accountDeleted: true, deleted: {}, deletedListings: [], removedMemberships: [] };
    }
    if (normalizeEmail(countryUser.email) !== normalizeEmail(args.confirmEmail)) {
      throw new ConvexError({ code: "CONFIRM_EMAIL_MISMATCH", message: "confirmEmail does not match the account." });
    }
    if (countryUser.status === "active") {
      throw new ConvexError({
        code: "ACCOUNT_STILL_ACTIVE",
        message: "Suspend the account before deleting it so nothing new is written between batches.",
      });
    }
    const blockers = await administrativeAccessBlockers(ctx, countryUser._id);
    if (blockers.length > 0) {
      throw new ConvexError({
        code: "ACCOUNT_HAS_ADMIN_ACCESS",
        message: `Remove administrative access first (${blockers.join(", ")}).`,
      });
    }

    const budget = new Budget(DELETE_BUDGET);
    const result = (done: boolean, accountDeleted = false) => ({
      done,
      accountDeleted,
      deleted: budget.deleted as Record<string, number>,
      deletedListings: budget.deletedListings,
      removedMemberships: budget.removedMemberships,
    });
    const id = countryUser._id;

    const phases: (() => Promise<boolean>)[] = [
      () => processProfessionalMemberships(ctx, budget, id),
      () => processCompanyMemberships(ctx, budget, id),
      () => drain(ctx, budget, "leads", (n) =>
        ctx.db.query("leads").withIndex("by_requester_and_created", (q) => q.eq("requesterCountryUserId", id)).take(n),
      leadChildrenFirst(ctx, budget)),
      () => drain(ctx, budget, "professionalClaims", (n) =>
        ctx.db.query("professionalClaims").withIndex("by_claimant_and_status", (q) => q.eq("claimantCountryUserId", id)).take(n)),
      () => drain(ctx, budget, "companyClaims", (n) =>
        ctx.db.query("companyClaims").withIndex("by_claimant_and_status", (q) => q.eq("claimantCountryUserId", id)).take(n)),
      () => drain(ctx, budget, "verificationUploadGrants", (n) =>
        ctx.db.query("verificationUploadGrants").withIndex("by_user_and_created", (q) => q.eq("countryUserId", id)).take(n)),
      () => drain(ctx, budget, "countryUserStatusEvents", (n) =>
        ctx.db.query("countryUserStatusEvents").withIndex("by_country_user_and_created", (q) => q.eq("countryUserId", id)).take(n)),
      () => drain(ctx, budget, "internalTeamMembers", (n) =>
        ctx.db.query("internalTeamMembers").withIndex("by_country_user", (q) => q.eq("countryUserId", id)).take(n),
      (member) => drain(ctx, budget, "internalTeamPermissions", (n) =>
        ctx.db.query("internalTeamPermissions").withIndex("by_member", (q) => q.eq("memberId", member._id)).take(n))),
      async () => {
        const authUserId = authUserIdFor(ctx, countryUser);
        return authUserId === null ? true : await purgeAuthUser(ctx, budget, authUserId);
      },
    ];
    for (const phase of phases) {
      if (!(await phase())) return result(false);
    }
    if (budget.exhausted) return result(false);
    await remove(ctx, budget, "countryUsers", id);
    return result(true, true);
  },
});
