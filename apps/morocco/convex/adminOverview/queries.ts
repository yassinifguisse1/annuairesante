import { v } from "convex/values";

import type { Id, TableNames } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import {
  ADMIN_ACTIVITY_PERMISSIONS,
  ADMIN_PORTAL_PERMISSION_KEYS,
} from "../authorization/catalog";
import { requireAnyPermission } from "../authorization/helpers";
import { countListingQuality, listingQualityCountsValidator } from "../listingQuality/queries";
import { authorizationAuditActionValidator, authorizationAuditSourceValidator } from "../authorization/validators";

const COUNT_LIMIT = 100;
const TASK_LIMIT = 5;
const ACTIVITY_LIMIT = 100;
const ACTIVITY_PREVIEW_LIMIT = 5;
const activityKinds = ["claim", "verification", "authorization"] as const;
const REVIEW_DECISIONS = ["approved", "rejected"] as const;

const targetKindValidator = v.union(
  v.literal("professional"),
  v.literal("company"),
);
const requestIdValidator = v.union(
  v.id("professionalClaims"),
  v.id("companyClaims"),
  v.id("professionalVerificationRequests"),
  v.id("companyVerificationRequests"),
);
const countValidator = v.object({ count: v.number(), capped: v.boolean() });
const queueValidator = v.object({
  pending: countValidator,
  tasks: v.array(
    v.object({
      id: v.union(v.id("professionals"), v.id("companies"), requestIdValidator),
      targetKind: targetKindValidator,
      targetName: v.union(v.string(), v.null()),
      targetSlug: v.optional(v.string()),
      updatedAt: v.number(),
    }),
  ),
});
const reviewActivityValidator = v.object({
    id: v.union(
      requestIdValidator,
      v.id("professionalVerificationEvents"),
      v.id("companyVerificationEvents"),
    ),
    kind: v.union(v.literal("claim"), v.literal("verification")),
    action: v.union(
      v.literal("approved"),
      v.literal("rejected"),
      v.literal("revoked"),
    ),
    targetKind: targetKindValidator,
    targetName: v.union(v.string(), v.null()),
    occurredAt: v.number(),
});
const authorizationActivityValidator = v.object({
    id: v.id("authorizationAuditEvents"),
    kind: v.literal("authorization"),
    action: v.literal("recorded"),
    occurredAt: v.number(),
});
const activityValidator = v.union(reviewActivityValidator, authorizationActivityValidator);

const nullableString = v.union(v.string(), v.null());
const verifiableStatusValidator = v.union(
  v.literal("identity_verified"),
  v.literal("professional_verified"),
  v.literal("company_verified"),
);
const activityDetailValidator = v.union(
  reviewActivityValidator.extend({
    actorName: nullableString,
    reason: nullableString,
    level: v.optional(v.union(v.literal("identity"), v.literal("professional"), v.literal("company"))),
    previousVerification: v.optional(verifiableStatusValidator),
    nextVerification: v.optional(v.union(v.literal("unverified"), v.literal("identity_verified"))),
  }),
  authorizationActivityValidator.extend({
    actorName: nullableString,
    targetUserName: nullableString,
    auditAction: authorizationAuditActionValidator,
    source: authorizationAuditSourceValidator,
    roleName: nullableString,
    permissionKey: nullableString,
  }),
);

type RequestTable =
  | "professionalClaims"
  | "companyClaims"
  | "professionalVerificationRequests"
  | "companyVerificationRequests";
type Target =
  | { targetKind: "professional"; targetId: Id<"professionals"> }
  | { targetKind: "company"; targetId: Id<"companies"> };

function getTarget(
  row: { professionalId: Id<"professionals"> } | { companyId: Id<"companies"> },
): Target {
  return "professionalId" in row
    ? { targetKind: "professional", targetId: row.professionalId }
    : { targetKind: "company", targetId: row.companyId };
}

async function getTargetName(ctx: QueryCtx, target: Target) {
  const listing =
    target.targetKind === "professional"
      ? await ctx.db.get("professionals", target.targetId)
      : await ctx.db.get("companies", target.targetId);
  return listing?.displayName ?? null;
}

function cappedCount(rows: number) {
  return { count: Math.min(rows, COUNT_LIMIT), capped: rows > COUNT_LIMIT };
}

const publicationTables = { professional: "professionals", company: "companies" } as const;

async function getPublicationQueue(ctx: QueryCtx, targetKind: keyof typeof publicationTables) {
  const pending = await ctx.db
    .query(publicationTables[targetKind])
    .withIndex("by_profile_status_and_updated", (q) =>
      q.eq("profileStatus", "pending_review"),
    )
    .take(COUNT_LIMIT + 1);
  return {
    pending: cappedCount(pending.length),
    tasks: pending.slice(0, TASK_LIMIT).map((row) => ({
      id: row._id,
      targetKind,
      targetName: row.displayName,
      targetSlug: row.slug,
      updatedAt: row.updatedAt,
    })),
  };
}

async function getPublishedCount(ctx: QueryCtx, targetKind: keyof typeof publicationTables) {
  const published = await ctx.db
    .query(publicationTables[targetKind])
    .withIndex("by_profile_status", (q) => q.eq("profileStatus", "published"))
    .take(COUNT_LIMIT + 1);
  return cappedCount(published.length);
}

async function getOpenListingRequestCount(ctx: QueryCtx) {
  const groups = await Promise.all(
    (["new", "in_progress"] as const).map((status) =>
      ctx.db
        .query("listingRequests")
        .withIndex("by_status_and_created", (q) => q.eq("status", status))
        .take(COUNT_LIMIT + 1),
    ),
  );
  return cappedCount(groups.reduce((total, rows) => total + rows.length, 0));
}

async function getRequestQueue(ctx: QueryCtx, tables: readonly RequestTable[]) {
  const pending = (
    await Promise.all(
      tables.map((table) =>
        ctx.db
          .query(table)
          .withIndex("by_status_and_updated", (q) =>
            q.eq("status", "pending_review"),
          )
          .take(COUNT_LIMIT + 1),
      ),
    )
  ).flat();

  const oldest = pending
    .sort(
      (a, b) =>
        a.updatedAt - b.updatedAt ||
        a._creationTime - b._creationTime ||
        a._id.localeCompare(b._id),
    )
    .slice(0, TASK_LIMIT);

  return {
    pending: cappedCount(pending.length),
    tasks: await Promise.all(
      oldest.map(async (row) => {
        const target = getTarget(row);
        return {
          id: row._id,
          targetKind: target.targetKind,
          targetName: await getTargetName(ctx, target),
          updatedAt: row.updatedAt,
        };
      }),
    ),
  };
}

async function getRecentDecisions(
  ctx: QueryCtx,
  tables: readonly RequestTable[],
  kind: "claim" | "verification",
) {
  const groups = await Promise.all(
    tables.flatMap((table) =>
      REVIEW_DECISIONS.map(async (action) => {
        const rows = await ctx.db
          .query(table)
          .withIndex("by_status_and_updated", (q) => q.eq("status", action))
          .order("desc")
          .take(ACTIVITY_LIMIT);

        return rows.map((row) => ({
          id: row._id,
          kind,
          action,
          target: getTarget(row),
          occurredAt: row.reviewedAt ?? row.updatedAt,
        }));
      }),
    ),
  );
  return groups.flat();
}

async function getRecentVerificationRevocations(ctx: QueryCtx) {
  const [professionals, companies] = await Promise.all([
    ctx.db
      .query("professionalVerificationEvents")
      .withIndex("by_creation_time")
      .order("desc")
      .take(ACTIVITY_LIMIT),
    ctx.db
      .query("companyVerificationEvents")
      .withIndex("by_creation_time")
      .order("desc")
      .take(ACTIVITY_LIMIT),
  ]);

  return [...professionals, ...companies].map((row) => ({
    id: row._id,
    kind: "verification" as const,
    action: "revoked" as const,
    target: getTarget(row),
    occurredAt: row.createdAt,
  }));
}

async function getRecentAuthorization(ctx: QueryCtx) {
  const rows = await ctx.db
    .query("authorizationAuditEvents")
    .withIndex("by_occurred_at")
    .order("desc")
    .take(ACTIVITY_LIMIT);

  return rows.map((row) => ({
    id: row._id,
    kind: "authorization" as const,
    action: "recorded" as const,
    occurredAt: row.occurredAt,
  }));
}

const verificationTables = [
  "professionalVerificationRequests",
  "companyVerificationRequests",
] as const;
const claimTables = ["professionalClaims", "companyClaims"] as const;
const revocationTables = ["professionalVerificationEvents", "companyVerificationEvents"] as const;

function readActivityDocument<Table extends TableNames>(ctx: QueryCtx, tables: readonly Table[], eventId: string) {
  for (const table of tables) {
    const id = ctx.db.normalizeId(table, eventId);
    if (id !== null) return ctx.db.get(table, id);
  }
  return null;
}

async function getCountryUserName(ctx: QueryCtx, id?: Id<"countryUsers">) {
  return id ? (await ctx.db.get("countryUsers", id))?.displayName ?? null : null;
}

export const getActivityDetail = query({
  args: { eventId: v.string() },
  returns: v.union(activityDetailValidator, v.null()),
  handler: async (ctx, { eventId }) => {
    const { permissionKeys } = await requireAnyPermission(ctx, Object.values(ADMIN_ACTIVITY_PERMISSIONS));
    const canReviewVerification = permissionKeys.has(ADMIN_ACTIVITY_PERMISSIONS.verification);
    const [claim, verification, revocation, audit] = await Promise.all([
      permissionKeys.has(ADMIN_ACTIVITY_PERMISSIONS.claim) ? readActivityDocument(ctx, claimTables, eventId) : null,
      canReviewVerification ? readActivityDocument(ctx, verificationTables, eventId) : null,
      canReviewVerification ? readActivityDocument(ctx, revocationTables, eventId) : null,
      permissionKeys.has(ADMIN_ACTIVITY_PERMISSIONS.authorization)
        ? readActivityDocument(ctx, ["authorizationAuditEvents"], eventId)
        : null,
    ]);

    if (audit) {
      const [actorName, targetUserName, role, permission] = await Promise.all([
        getCountryUserName(ctx, audit.actorCountryUserId),
        getCountryUserName(ctx, audit.targetCountryUserId),
        audit.roleId ? ctx.db.get("roles", audit.roleId) : null,
        audit.permissionId ? ctx.db.get("permissions", audit.permissionId) : null,
      ]);
      return {
        id: audit._id,
        kind: "authorization" as const,
        action: "recorded" as const,
        occurredAt: audit.occurredAt,
        actorName,
        targetUserName,
        auditAction: audit.action,
        source: audit.source,
        roleName: role?.name ?? null,
        permissionKey: permission?.key ?? null,
      };
    }

    if (revocation) {
      const target = getTarget(revocation);
      const [targetName, actorName] = await Promise.all([
        getTargetName(ctx, target),
        getCountryUserName(ctx, revocation.actorCountryUserId),
      ]);
      return {
        id: revocation._id,
        kind: "verification" as const,
        action: "revoked" as const,
        targetKind: target.targetKind,
        targetName,
        occurredAt: revocation.createdAt,
        actorName,
        reason: revocation.reason,
        previousVerification: revocation.previousStatus,
        nextVerification: revocation.newStatus,
      };
    }

    const request = claim ?? verification;
    if (!request || (request.status !== "approved" && request.status !== "rejected")) return null;
    const target = getTarget(request);
    const [targetName, actorName] = await Promise.all([
      getTargetName(ctx, target),
      getCountryUserName(ctx, request.reviewedByCountryUserId),
    ]);
    return {
      id: request._id,
      kind: claim ? "claim" as const : "verification" as const,
      action: request.status,
      targetKind: target.targetKind,
      targetName,
      occurredAt: request.reviewedAt ?? request.updatedAt,
      actorName,
      reason: request.decisionReason ?? null,
      ...(verification ? { level: verification.requestedLevel } : {}),
    };
  },
});

export const getOverview = query({
  args: {},
  returns: v.object({
    moderation: v.union(queueValidator, v.null()),
    companyModeration: v.union(queueValidator, v.null()),
    verification: v.union(queueValidator, v.null()),
    claims: v.union(queueValidator, v.null()),
    publishedProfessionals: v.union(countValidator, v.null()),
    publishedCompanies: v.union(countValidator, v.null()),
    openListingRequests: v.union(countValidator, v.null()),
    listingQuality: v.union(listingQualityCountsValidator, v.null()),
  }),
  handler: async (ctx) => {
    const { permissionKeys } = await requireAnyPermission(
      ctx,
      ADMIN_PORTAL_PERMISSION_KEYS,
    );
    const canPublishProfessionals = permissionKeys.has("professionals.publish");
    const canPublishCompanies = permissionKeys.has("companies.publish");
    const canBrowsePublishedProfessionals = canPublishProfessionals && permissionKeys.has("professionals.manage");
    const canBrowsePublishedCompanies = canPublishCompanies && permissionKeys.has("companies.manage");
    const canReviewVerification = permissionKeys.has(
      "admin.verification.review",
    );
    const canReviewClaims = permissionKeys.has("claims.manage");
    const canReviewListingRequests = permissionKeys.has("privacy.requests.manage");
    const qualityAccess = {
      professional: permissionKeys.has("professionals.manage"),
      company: permissionKeys.has("companies.manage"),
    };
    const [moderation, companyModeration, publishedProfessionals, publishedCompanies, verification, claims, openListingRequests, listingQuality] = await Promise.all([
      canPublishProfessionals ? getPublicationQueue(ctx, "professional") : null,
      canPublishCompanies ? getPublicationQueue(ctx, "company") : null,
      canBrowsePublishedProfessionals ? getPublishedCount(ctx, "professional") : null,
      canBrowsePublishedCompanies ? getPublishedCount(ctx, "company") : null,
      canReviewVerification ? getRequestQueue(ctx, verificationTables) : null,
      canReviewClaims ? getRequestQueue(ctx, claimTables) : null,
      canReviewListingRequests ? getOpenListingRequestCount(ctx) : null,
      qualityAccess.professional || qualityAccess.company ? countListingQuality(ctx, qualityAccess) : null,
    ]);

    return {
      moderation,
      companyModeration,
      publishedProfessionals,
      publishedCompanies,
      verification,
      claims,
      openListingRequests,
      listingQuality,
    };
  },
});

export const getRecentActivity = query({
  args: { preview: v.optional(v.boolean()) },
  returns: v.object({
    events: v.array(activityValidator),
    kinds: v.array(v.union(v.literal("claim"), v.literal("verification"), v.literal("authorization"))),
    limit: v.number(),
  }),
  handler: async (ctx, { preview }) => {
    const { permissionKeys } = await requireAnyPermission(
      ctx,
      Object.values(ADMIN_ACTIVITY_PERMISSIONS),
    );
    const kinds = activityKinds.filter((kind) => permissionKeys.has(ADMIN_ACTIVITY_PERMISSIONS[kind]));
    const canReviewClaims = kinds.includes("claim");
    const canReviewVerification = kinds.includes("verification");

    const [decisions, verificationDecisions, revocations, authorization] = await Promise.all([
      canReviewClaims ? getRecentDecisions(ctx, claimTables, "claim") : [],
      canReviewVerification
        ? getRecentDecisions(ctx, verificationTables, "verification")
        : [],
      canReviewVerification ? getRecentVerificationRevocations(ctx) : [],
      kinds.includes("authorization") ? getRecentAuthorization(ctx) : [],
    ]);

    const limit = preview ? ACTIVITY_PREVIEW_LIMIT : ACTIVITY_LIMIT;
    const recent = [
      ...decisions,
      ...verificationDecisions,
      ...revocations,
      ...authorization,
    ]
      .sort((a, b) => b.occurredAt - a.occurredAt || a.id.localeCompare(b.id))
      .slice(0, limit);
    const events = await Promise.all(
      recent.map(async (event) => {
        if (event.kind === "authorization") return event;
        const { target, ...details } = event;
        return {
          ...details,
          targetKind: target.targetKind,
          targetName: await getTargetName(ctx, target),
        };
      }),
    );

    return { events, kinds, limit };
  },
});
