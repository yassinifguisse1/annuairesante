import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  return t;
}

async function createUser(
  t: TestBackend,
  name: string,
  permissions: readonly PermissionKey[] = [],
) {
  const authId = await t.run((ctx) =>
    ctx.db.insert("users", {
      email: `${name}@example.ma`,
      name,
    }),
  );
  const issuer = "https://test.convex.local";
  const authed = t.withIdentity({
    issuer,
    subject: `${authId}|test-session`,
  });
  const user = await authed.mutation(api.users.mutations.ensureCurrentUser, {});
  await t.run(async (ctx) => {
    for (const key of permissions) {
      const permission = await ctx.db
        .query("permissions")
        .withIndex("by_key", (q) => q.eq("key", key))
        .unique();
      if (!permission) throw new Error(`Missing seeded permission ${key}`);
      await ctx.db.insert("permissionAssignments", {
        countryUserId: user._id,
        permissionId: permission._id,
        grantedBy: user._id,
        createdAt: 100,
      });
    }
  });
  return { authed, countryUserId: user._id };
}

async function createQueueRecords(
  t: TestBackend,
  claimant: Id<"countryUsers">,
) {
  return await t.run(async (ctx) => {
    const professionalId = await ctx.db.insert("professionals", {
      slug: "public-professional",
      displayName: "Public Professional",
      profileStatus: "published",
      verificationStatus: "unverified",
      updatedAt: 10,
    });
    const pendingProfessionalId = await ctx.db.insert("professionals", {
      slug: "pending-professional",
      displayName: "Pending Professional",
      profileStatus: "pending_review",
      verificationStatus: "unverified",
      updatedAt: 25,
    });
    await ctx.db.insert("professionals", {
      slug: "draft-professional",
      displayName: "Draft Professional",
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: 15,
    });
    const companyId = await ctx.db.insert("companies", {
      slug: "public-company",
      displayName: "Public Company",
      profileStatus: "published",
      verificationStatus: "unverified",
      updatedAt: 10,
    });
    const pendingCompanyId = await ctx.db.insert("companies", {
      slug: "pending-company",
      displayName: "Pending Company",
      profileStatus: "pending_review",
      verificationStatus: "unverified",
      updatedAt: 35,
    });
    await ctx.db.insert("companies", {
      slug: "draft-company",
      displayName: "Draft Company",
      profileStatus: "draft",
      verificationStatus: "unverified",
      updatedAt: 15,
    });
    const claimFields = {
      claimantCountryUserId: claimant,
      claimantStatement: "Private explanation",
      contactEmail: "private@example.ma",
      submittedAt: 40,
    };
    const professionalClaimId = await ctx.db.insert("professionalClaims", {
      ...claimFields,
      professionalId,
      claimantSelfAttestation: true,
      status: "pending_review",
      updatedAt: 60,
    });
    const companyClaimId = await ctx.db.insert("companyClaims", {
      ...claimFields,
      companyId,
      claimantRelationship: "owner",
      status: "pending_review",
      updatedAt: 50,
    });
    const approvedClaimId = await ctx.db.insert("professionalClaims", {
      ...claimFields,
      professionalId,
      claimantSelfAttestation: true,
      status: "approved",
      updatedAt: 80,
      reviewedAt: 80,
    });
    await ctx.db.insert("companyClaims", {
      ...claimFields,
      companyId,
      claimantRelationship: "owner",
      status: "needs_more_information",
      updatedAt: 55,
    });
    const verificationFields = {
      submittedByCountryUserId: claimant,
      applicantStatement: "Private verification statement",
      requestedLevel: "identity" as const,
      createdAt: 40,
    };
    const professionalVerificationId = await ctx.db.insert(
      "professionalVerificationRequests",
      {
        ...verificationFields,
        professionalId,
        status: "pending_review",
        updatedAt: 65,
      },
    );
    const companyVerificationId = await ctx.db.insert(
      "companyVerificationRequests",
      {
        ...verificationFields,
        companyId,
        status: "pending_review",
        updatedAt: 75,
      },
    );
    await ctx.db.insert("companyVerificationRequests", {
      ...verificationFields,
      companyId,
      status: "draft",
      updatedAt: 41,
    });
    const rejectedVerificationId = await ctx.db.insert(
      "companyVerificationRequests",
      {
        ...verificationFields,
        companyId,
        status: "rejected",
        updatedAt: 90,
        reviewedAt: 90,
        decisionReason: "Private rejection reason",
      },
    );
    const revocationId = await ctx.db.insert("professionalVerificationEvents", {
      professionalId,
      eventType: "revocation",
      previousStatus: "identity_verified",
      newStatus: "unverified",
      actorCountryUserId: claimant,
      createdAt: 95,
      reason: "Private revocation reason",
    });
    const auditId = await ctx.db.insert("authorizationAuditEvents", {
      action: "role.granted",
      source: "owner_api",
      actorCountryUserId: claimant,
      occurredAt: 100,
    });
    return {
      pendingProfessionalId,
      pendingCompanyId,
      professionalClaimId,
      companyClaimId,
      approvedClaimId,
      professionalVerificationId,
      companyVerificationId,
      rejectedVerificationId,
      revocationId,
      auditId,
    };
  });
}

describe("Admin Overview", () => {
  it("denies visitors, ordinary users, and suspended administrators", async () => {
    const t = await setup();
    const visitor = await createUser(t, "visitor");
    const suspended = await createUser(t, "suspended", ["claims.manage"]);
    await t.run((ctx) =>
      ctx.db.patch("countryUsers", suspended.countryUserId, {
        status: "suspended",
      }),
    );

    const { getOverview, getRecentActivity } = api.adminOverview.queries;
    for (const query of [getOverview, getRecentActivity]) {
      await expect(t.query(query, {})).rejects.toThrow("Authentication is required");
      await expect(visitor.authed.query(query, {})).rejects.toThrow("required permission");
      await expect(suspended.authed.query(query, {})).rejects.toThrow("ACCOUNT_SUSPENDED");
    }
  });

  it("reads only queues and activity covered by effective permissions", async () => {
    const t = await setup();
    const reviewer = await createUser(t, "claims-reviewer", ["claims.manage"]);
    const taxonomyManager = await createUser(t, "taxonomy-manager", [
      "taxonomy.manage",
    ]);
    const records = await createQueueRecords(t, reviewer.countryUserId);

    await expect(
      reviewer.authed.query(api.authorization.queries.getMyAdminAccess, {}),
    ).resolves.toMatchObject({
      accessLevel: "admin_worker",
      permissionKeys: ["claims.manage"],
    });
    const overview = api.adminOverview.queries.getOverview;
    await expect(reviewer.authed.query(overview, {})).resolves.toMatchObject({
      moderation: null,
      companyModeration: null,
      publishedProfessionals: null,
      publishedCompanies: null,
      verification: null,
      claims: { pending: { count: 2, capped: false } },
    });
    const activity = api.adminOverview.queries.getRecentActivity;
    await expect(reviewer.authed.query(activity, {})).resolves.toMatchObject({
      kinds: ["claim"],
      events: [{ id: records.approvedClaimId, kind: "claim", action: "approved" }],
    });
    await expect(taxonomyManager.authed.query(activity, {})).rejects.toThrow("required permission");
    await expect(taxonomyManager.authed.query(overview, {})).resolves.toEqual({
      moderation: null,
      companyModeration: null,
      publishedProfessionals: null,
      publishedCompanies: null,
      verification: null,
      claims: null,
      openListingRequests: null,
      listingQuality: null,
    });
  });

  it("checks the event's domain permission on direct detail reads", async () => {
    const t = await setup();
    const claimant = await createUser(t, "claim-reviewer", ["claims.manage"]);
    const verifier = await createUser(t, "verifier", ["admin.verification.review"]);
    const records = await createQueueRecords(t, claimant.countryUserId);
    const getDetail = api.adminOverview.queries.getActivityDetail;

    await expect(t.query(getDetail, { eventId: records.approvedClaimId })).rejects.toThrow("Authentication is required");
    for (const eventId of [records.auditId, records.revocationId, records.rejectedVerificationId, records.professionalClaimId, "no-event"]) {
      await expect(claimant.authed.query(getDetail, { eventId })).resolves.toBeNull();
    }
    await expect(verifier.authed.query(getDetail, { eventId: records.approvedClaimId })).resolves.toBeNull();
    await expect(claimant.authed.query(getDetail, { eventId: records.approvedClaimId })).resolves.toEqual({
      id: records.approvedClaimId,
      kind: "claim",
      action: "approved",
      occurredAt: 80,
      targetKind: "professional",
      targetName: "Public Professional",
      actorName: null,
      reason: null,
    });
  });

  it("returns review and audit context without private documents or account contact fields", async () => {
    const t = await setup();
    const verifier = await createUser(t, "verifier", ["admin.verification.review"]);
    const auditor = await createUser(t, "auditor", ["platform.audit.read"]);
    const records = await createQueueRecords(t, verifier.countryUserId);
    const getDetail = api.adminOverview.queries.getActivityDetail;

    await expect(verifier.authed.query(getDetail, { eventId: records.rejectedVerificationId })).resolves.toEqual({
      id: records.rejectedVerificationId,
      kind: "verification",
      action: "rejected",
      occurredAt: 90,
      targetKind: "company",
      targetName: "Public Company",
      actorName: null,
      reason: "Private rejection reason",
      level: "identity",
    });
    await expect(verifier.authed.query(getDetail, { eventId: records.revocationId })).resolves.toMatchObject({
      previousVerification: "identity_verified", nextVerification: "unverified", actorName: "verifier",
    });
    await expect(auditor.authed.query(getDetail, { eventId: records.auditId })).resolves.toEqual({
      id: records.auditId,
      kind: "authorization",
      action: "recorded",
      occurredAt: 100,
      actorName: "verifier",
      targetUserName: null,
      auditAction: "role.granted",
      source: "owner_api",
      roleName: null,
      permissionKey: null,
    });
  });

  it("limits published inventory browsing to publication reviewers with management access", async () => {
    const t = await setup();
    const publisher = await createUser(t, "publisher", ["professionals.publish"]);
    const manager = await createUser(t, "publisher-manager", ["professionals.publish", "professionals.manage"]);
    await createQueueRecords(t, publisher.countryUserId);
    const access = api.professionals.queries.getMyProfessionalPublishAdminAccess;
    await expect(publisher.authed.query(access, {})).resolves.toMatchObject({ canBrowsePublished: false });
    await expect(manager.authed.query(access, {})).resolves.toMatchObject({ canBrowsePublished: true });
    const overview = api.adminOverview.queries.getOverview;
    await expect(publisher.authed.query(overview, {})).resolves.toMatchObject({
      moderation: { pending: { count: 1, capped: false } },
      publishedProfessionals: null,
    });
    await expect(manager.authed.query(overview, {})).resolves.toMatchObject({
      publishedProfessionals: { count: 1, capped: false },
    });
  });

  it("separates company moderation access from published company inventory", async () => {
    const t = await setup();
    const publisher = await createUser(t, "company-publisher", ["companies.publish"]);
    const manager = await createUser(t, "company-publisher-manager", ["companies.publish", "companies.manage"]);
    const managementOnly = await createUser(t, "company-manager", ["companies.manage"]);
    const { pendingCompanyId } = await createQueueRecords(t, publisher.countryUserId);
    const overview = api.adminOverview.queries.getOverview;

    await expect(publisher.authed.query(overview, {})).resolves.toMatchObject({
      moderation: null,
      companyModeration: {
        pending: { count: 1, capped: false },
        tasks: [{ id: pendingCompanyId, targetKind: "company" }],
      },
      publishedCompanies: null,
    });
    await expect(manager.authed.query(overview, {})).resolves.toMatchObject({
      publishedCompanies: { count: 1, capped: false },
    });
    await expect(managementOnly.authed.query(overview, {})).resolves.toMatchObject({
      companyModeration: null,
      publishedCompanies: null,
    });
  });

  it("projects real queue counts, oldest tasks and dated activity without private details", async () => {
    const t = await setup();
    const owner = await createUser(t, "owner");
    await t.run(async (ctx) => {
      const role = await ctx.db
        .query("roles")
        .withIndex("by_key", (q) => q.eq("key", "platform_owner"))
        .unique();
      if (!role) throw new Error("Missing seeded owner role");
      await ctx.db.insert("roleAssignments", {
        countryUserId: owner.countryUserId,
        roleId: role._id,
        createdAt: 100,
      });
    });
    const records = await createQueueRecords(t, owner.countryUserId);
    const overview = await owner.authed.query(
      api.adminOverview.queries.getOverview,
      {},
    );

    expect(overview).toEqual({
      moderation: {
        pending: { count: 1, capped: false },
        tasks: [
          {
            id: records.pendingProfessionalId,
            targetKind: "professional",
            targetName: "Pending Professional",
            targetSlug: "pending-professional",
            updatedAt: 25,
          },
        ],
      },
      companyModeration: {
        pending: { count: 1, capped: false },
        tasks: [
          {
            id: records.pendingCompanyId,
            targetKind: "company",
            targetName: "Pending Company",
            targetSlug: "pending-company",
            updatedAt: 35,
          },
        ],
      },
      publishedProfessionals: { count: 1, capped: false },
      publishedCompanies: { count: 1, capped: false },
      openListingRequests: { count: 0, capped: false },
      listingQuality: expect.arrayContaining([expect.objectContaining({ view: "published_incomplete" })]),
      claims: {
        pending: { count: 2, capped: false },
        tasks: [
          {
            id: records.companyClaimId,
            targetKind: "company",
            targetName: "Public Company",
            updatedAt: 50,
          },
          {
            id: records.professionalClaimId,
            targetKind: "professional",
            targetName: "Public Professional",
            updatedAt: 60,
          },
        ],
      },
      verification: {
        pending: { count: 2, capped: false },
        tasks: [
          {
            id: records.professionalVerificationId,
            targetKind: "professional",
            targetName: "Public Professional",
            updatedAt: 65,
          },
          {
            id: records.companyVerificationId,
            targetKind: "company",
            targetName: "Public Company",
            updatedAt: 75,
          },
        ],
      },
    });

    const activity = api.adminOverview.queries.getRecentActivity;
    await expect(owner.authed.query(activity, {})).resolves.toEqual({
      kinds: ["claim", "verification", "authorization"],
      limit: 100,
      events: [
        {
          id: records.auditId,
          kind: "authorization",
          action: "recorded",
          occurredAt: 100,
        },
        {
          id: records.revocationId,
          kind: "verification",
          action: "revoked",
          targetKind: "professional",
          targetName: "Public Professional",
          occurredAt: 95,
        },
        {
          id: records.rejectedVerificationId,
          kind: "verification",
          action: "rejected",
          targetKind: "company",
          targetName: "Public Company",
          occurredAt: 90,
        },
        {
          id: records.approvedClaimId,
          kind: "claim",
          action: "approved",
          targetKind: "professional",
          targetName: "Public Professional",
          occurredAt: 80,
        },
      ],
    });

    await t.run((ctx) =>
      ctx.db.patch("professionalClaims", records.professionalClaimId, {
        status: "rejected",
        reviewedAt: 110,
        updatedAt: 110,
      }),
    );
    const locale = "en" as const;
    const review = await owner.authed.query(api.companies.queries.getCompanyPublicationReviewBySlug, {
      slug: "pending-company",
      locale,
    });
    await owner.authed.mutation(api.companies.mutations.publishCompanyFromReview, {
      companyId: records.pendingCompanyId,
      locale,
      expectedRevision: review!.revision,
    });
    const afterReview = await owner.authed.query(
      api.adminOverview.queries.getOverview,
      {},
    );
    expect(afterReview.claims?.pending).toEqual({ count: 1, capped: false });
    expect(afterReview.companyModeration).toEqual({ pending: { count: 0, capped: false }, tasks: [] });
    expect(afterReview.publishedCompanies).toEqual({ count: 2, capped: false });
    const updatedActivity = await owner.authed.query(activity, {});
    expect(updatedActivity.events[0]).toMatchObject({
      id: records.professionalClaimId,
      action: "rejected",
      occurredAt: 110,
    });
  });

  it("bounds counts, task previews and the recent activity feed", async () => {
    const t = await setup();
    const { authed, countryUserId } = await createUser(t, "busy-reviewer", [
      "claims.manage",
    ]);
    const { companyId, professionalId, oldest } = await t.run(async (ctx) => {
      const companyId = await ctx.db.insert("companies", {
        slug: "company",
        displayName: "Company",
        profileStatus: "published",
        verificationStatus: "unverified",
        updatedAt: 10,
      });
      const professionalId = await ctx.db.insert("professionals", {
        slug: "professional",
        displayName: "Professional",
        profileStatus: "published",
        verificationStatus: "unverified",
        updatedAt: 10,
      });
      const oldest = [];
      for (let index = 0; index < 50; index++) {
        const base = {
          claimantCountryUserId: countryUserId,
          claimantStatement: "Fixture",
          status: "pending_review" as const,
          submittedAt: index * 2,
        };
        const companyClaimId = await ctx.db.insert("companyClaims", {
          ...base,
          companyId,
          claimantRelationship: "owner",
          updatedAt: index * 2,
        });
        const professionalClaimId = await ctx.db.insert("professionalClaims", {
          ...base,
          professionalId,
          claimantSelfAttestation: true,
          updatedAt: index * 2 + 1,
        });
        if (index < 3) oldest.push(companyClaimId, professionalClaimId);
      }
      return { companyId, professionalId, oldest: oldest.slice(0, 5) };
    });
    const overview = api.adminOverview.queries.getOverview;
    const atLimit = await authed.query(overview, {});
    expect(atLimit.claims?.pending).toEqual({ count: 100, capped: false });
    expect(atLimit.claims?.tasks.map((task) => task.id)).toEqual(oldest);

    await t.run(async (ctx) => {
      await ctx.db.insert("companyClaims", {
        claimantCountryUserId: countryUserId,
        claimantStatement: "Fixture",
        companyId,
        claimantRelationship: "owner",
        status: "pending_review",
        updatedAt: 200,
        submittedAt: 200,
      });
      for (let index = 0; index < 104; index++) {
        await ctx.db.insert("professionalClaims", {
          claimantCountryUserId: countryUserId,
          claimantStatement: "Fixture",
          professionalId,
          claimantSelfAttestation: true,
          status: "rejected",
          updatedAt: index + 300,
          reviewedAt: index + 300,
          submittedAt: 200,
        });
      }
    });

    const aboveLimit = await authed.query(overview, {});
    expect(aboveLimit.claims?.pending).toEqual({ count: 100, capped: true });
    expect(aboveLimit.claims?.tasks.map((task) => task.id)).toEqual(oldest);
    const { events, limit } = await authed.query(api.adminOverview.queries.getRecentActivity, {});
    expect(events.map((event) => event.occurredAt)).toEqual(
      Array.from({ length: limit }, (_, index) => 403 - index),
    );
    await expect(authed.query(api.adminOverview.queries.getRecentActivity, { preview: true })).resolves.toEqual({
      events: events.slice(0, 5),
      kinds: ["claim"],
      limit: 5,
    });
  });
});
