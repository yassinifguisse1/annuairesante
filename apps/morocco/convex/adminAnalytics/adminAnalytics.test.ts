/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey, RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { companyCreation, professionalCreation } from "./aggregates";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const BACKFILL_KINDS = [
  "professionals",
  "companies",
  "leads",
  "professional_claims",
  "company_claims",
  "professional_verification",
  "company_verification",
] as const;

function analyticsTest() {
  return createConvexTest(schema);
}

async function createUser(t: TestBackend, email: string) {
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", { email, name: email.split("@")[0] }),
  );
  const issuer = "https://admin-analytics.test";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${userId}|session`,
    tokenIdentifier: `${issuer}|${userId}|session`,
  });
  const countryUser = await authenticated.mutation(
    api.users.mutations.ensureCurrentUser,
    {},
  );
  return { authenticated, countryUser };
}

async function assignRole(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
  key: RoleKey,
) {
  await t.run(async (ctx) => {
    const role = await ctx.db
      .query("roles")
      .withIndex("by_key", (query) => query.eq("key", key))
      .unique();
    if (role === null) throw new Error("missing role");
    await ctx.db.insert("roleAssignments", {
      countryUserId,
      roleId: role._id,
      createdAt: Date.now(),
    });
  });
}

async function grantPermission(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
  key: PermissionKey,
) {
  await t.run(async (ctx) => {
    const permission = await ctx.db
      .query("permissions")
      .withIndex("by_key", (query) => query.eq("key", key))
      .unique();
    if (permission === null) throw new Error("missing permission");
    await ctx.db.insert("permissionAssignments", {
      countryUserId,
      permissionId: permission._id,
      grantedBy: countryUserId,
      createdAt: Date.now(),
    });
  });
}

async function createAuthorizedUser(
  t: TestBackend,
  email: string,
  role: RoleKey,
) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const user = await createUser(t, email);
  await assignRole(t, user.countryUser._id, role);
  return user;
}

async function runBackfill(t: TestBackend) {
  for (const kind of BACKFILL_KINDS) {
    const first = await t.mutation(
      internal.adminAnalytics.backfill.backfillPage,
      { kind, cursor: null },
    );
    expect(first.isDone).toBe(true);
  }
}

async function seedAnalyticsSources(t: TestBackend, countryUserId: Id<"countryUsers">) {
  return await t.run(async (ctx) => {
    const now = Date.now();
    const professionalIds = await Promise.all([
      ctx.db.insert("professionals", {
        slug: "analytics-draft",
        displayName: "Private Draft Name",
        profileStatus: "draft",
        verificationStatus: "unverified",
        updatedAt: now,
      }),
      ctx.db.insert("professionals", {
        slug: "analytics-published",
        displayName: "Published Professional",
        profileStatus: "published",
        verificationStatus: "identity_verified",
        publishedAt: now,
        updatedAt: now,
      }),
      ctx.db.insert("professionals", {
        slug: "analytics-review",
        displayName: "Review Professional",
        profileStatus: "pending_review",
        verificationStatus: "professional_verified",
        updatedAt: now,
      }),
    ]);
    const companyIds = await Promise.all([
      ctx.db.insert("companies", {
        slug: "analytics-company-published",
        displayName: "Published Company",
        profileStatus: "published",
        verificationStatus: "company_verified",
        publishedAt: now,
        updatedAt: now,
      }),
      ctx.db.insert("companies", {
        slug: "analytics-company-suspended",
        displayName: "Suspended Company",
        profileStatus: "suspended",
        verificationStatus: "identity_verified",
        updatedAt: now,
      }),
    ]);

    const leadIds = [];
    const statuses = [
      "new",
      "contacted",
      "qualified",
      "in_progress",
      "won",
      "lost",
    ] as const;
    for (const [index, status] of statuses.entries()) {
      leadIds.push(
        await ctx.db.insert("leads", {
          targetType: "professional",
          professionalId: professionalIds[1],
          requesterCountryUserId: countryUserId,
          contactName: `PRIVATE CONTACT ${index}`,
          contactEmail: `private-${index}@example.ma`,
          message: `PRIVATE MESSAGE ${index}`,
          source: "professional_profile",
          status,
          createdAt: now + index,
          updatedAt: now + index,
        }),
      );
    }

    await ctx.db.insert("professionalClaims", {
      professionalId: professionalIds[1],
      claimantCountryUserId: countryUserId,
      claimantSelfAttestation: true,
      status: "pending_review",
      claimantStatement: "PRIVATE CLAIM EVIDENCE",
      submittedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("companyClaims", {
      companyId: companyIds[0],
      claimantCountryUserId: countryUserId,
      claimantRelationship: "owner",
      status: "pending_review",
      claimantStatement: "PRIVATE COMPANY CLAIM",
      submittedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("professionalVerificationRequests", {
      professionalId: professionalIds[1],
      submittedByCountryUserId: countryUserId,
      requestedLevel: "professional",
      status: "pending_review",
      applicantStatement: "PRIVATE PROFESSIONAL EVIDENCE",
      createdAt: now,
      submittedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("companyVerificationRequests", {
      companyId: companyIds[0],
      submittedByCountryUserId: countryUserId,
      requestedLevel: "company",
      status: "pending_review",
      applicantStatement: "PRIVATE COMPANY EVIDENCE",
      createdAt: now,
      submittedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("professionalMembers", {
      professionalId: professionalIds[1],
      countryUserId,
      role: "owner",
      status: "active",
      updatedAt: now,
    });

    return { professionalIds, companyIds, leadIds, now };
  });
}

beforeEach(() => vi.stubEnv("QA_DEV_MUTATIONS_ENABLED", "true"));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("Admin analytics", () => {
  it("returns exact aggregate-only current KPIs and an idempotent backfill", async () => {
    const t = analyticsTest();
    const owner = await createAuthorizedUser(t, "analytics-owner@example.ma", "platform_owner");
    await seedAnalyticsSources(t, owner.countryUser._id);

    await runBackfill(t);
    await runBackfill(t);
    const overview = await owner.authenticated.query(
      api.adminAnalytics.queries.getOverview,
      {},
    );

    expect(overview.providers.professionals).toEqual({
      total: 3,
      draft: 1,
      pendingReview: 1,
      published: 1,
      suspended: 0,
      archived: 0,
      verification: {
        unverified: 1,
        identityVerified: 1,
        fullyVerified: 1,
      },
    });
    expect(overview.providers.companies).toEqual({
      total: 2,
      draft: 0,
      pendingReview: 0,
      published: 1,
      suspended: 1,
      archived: 0,
      verification: {
        unverified: 0,
        identityVerified: 1,
        fullyVerified: 1,
      },
    });
    expect(overview.leads).toEqual({
      total: 6,
      new: 1,
      contacted: 1,
      qualified: 1,
      inProgress: 1,
      won: 1,
      lost: 1,
    });
    expect(overview.operations).toEqual({
      pendingClaims: { total: 2, professionals: 1, companies: 1 },
      pendingVerification: { total: 2, professionals: 1, companies: 1 },
      professionalsAwaitingReview: 1,
      companiesAwaitingReview: 0,
    });

    const serialized = JSON.stringify(overview);
    for (const forbidden of [
      "PRIVATE",
      "contactEmail",
      "contactName",
      "message",
      "authSubject",
      "requesterCountryUserId",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it("enforces the exact analytics permission for every analytics query", async () => {
    const t = analyticsTest();
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const explicitAdmin = await createUser(t, "explicit-admin@example.ma");
    await assignRole(t, explicitAdmin.countryUser._id, "platform_admin");
    await grantPermission(t, explicitAdmin.countryUser._id, "admin.analytics.read");
    await expect(
      explicitAdmin.authenticated.query(api.adminAnalytics.queries.getOverview, {}),
    ).resolves.toBeTruthy();

    for (const role of ["platform_admin", "country_admin", "country_staff"] as const) {
      const denied = await createUser(t, `${role}-analytics@example.ma`);
      await assignRole(t, denied.countryUser._id, role);
      await expect(
        denied.authenticated.query(api.adminAnalytics.queries.getOverview, {}),
      ).rejects.toThrow("permission");
    }

    const provider = await createUser(t, "provider-analytics@example.ma");
    await expect(
      provider.authenticated.query(api.adminAnalytics.queries.getProviderGrowth, {
        range: "12_months",
      }),
    ).rejects.toThrow("permission");
    await expect(
      t.query(api.adminAnalytics.queries.getLeadVolume, { range: "6_months" }),
    ).rejects.toThrow("Authentication is required");
  });

  it("keeps new records and lifecycle transitions accurate without double counting", async () => {
    const t = analyticsTest();
    const owner = await createAuthorizedUser(t, "transition-owner@example.ma", "platform_owner");
    const seeded = await seedAnalyticsSources(t, owner.countryUser._id);
    await runBackfill(t);

    const createdProfessionalId = await owner.authenticated.mutation(
      api.professionals.mutations.createProfessional,
      { slug: "created-after-backfill", displayName: "Created after backfill" },
    );
    await owner.authenticated.mutation(api.leads.mutations.submitPublicLead, {
      targetType: "professional",
      slug: "analytics-published",
      contactName: "New private lead",
      contactEmail: "new-private@example.ma",
      message: "A new private message for analytics trigger coverage.",
      source: "professional_profile",
      submissionToken: "analytics-trigger-token-0001",
    });
    await owner.authenticated.mutation(
      api.professionals.mutations.suspendProfessional,
      { professionalId: seeded.professionalIds[1] },
    );
    await owner.authenticated.mutation(api.leads.mutations.updateProfessionalLeadStatus, {
      professionalId: seeded.professionalIds[1],
      leadId: seeded.leadIds[0]!,
      newStatus: "won",
      expectedUpdatedAt: seeded.now,
    });

    const overview = await owner.authenticated.query(
      api.adminAnalytics.queries.getOverview,
      {},
    );
    expect(overview.providers.professionals).toMatchObject({
      total: 4,
      draft: 2,
      published: 0,
      suspended: 1,
    });
    expect(overview.leads).toMatchObject({ total: 7, new: 1, won: 2 });

    await runBackfill(t);
    const rerun = await owner.authenticated.query(
      api.adminAnalytics.queries.getOverview,
      {},
    );
    expect(rerun).toEqual(overview);
    expect(createdProfessionalId).toBeTruthy();
  });

  it("returns real monthly creation buckets with explicit empty periods", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-16T12:00:00.000Z"));
    const t = analyticsTest();
    const owner = await createAuthorizedUser(t, "history-owner@example.ma", "platform_owner");

    vi.setSystemTime(new Date("2026-04-10T12:00:00.000Z"));
    const aprilProfessionalId = await t.run((ctx) =>
      ctx.db.insert("professionals", {
        slug: "history-april-professional",
        displayName: "April Professional",
        profileStatus: "draft",
        verificationStatus: "unverified",
        updatedAt: Date.now(),
      }),
    );
    vi.setSystemTime(new Date("2026-08-03T12:00:00.000Z"));
    const augustCompanyId = await t.run((ctx) =>
      ctx.db.insert("companies", {
        slug: "history-august-company",
        displayName: "August Company",
        profileStatus: "draft",
        verificationStatus: "unverified",
        updatedAt: Date.now(),
      }),
    );
    vi.setSystemTime(new Date("2026-09-16T12:00:00.000Z"));
    const professionalId = await t.run((ctx) =>
      ctx.db.insert("professionals", {
        slug: "history-lead-target",
        displayName: "Lead Target",
        profileStatus: "published",
        verificationStatus: "unverified",
        publishedAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );
    await t.run((ctx) =>
      ctx.db.insert("leads", {
        targetType: "professional",
        professionalId,
        contactName: "Private historical contact",
        contactEmail: "historical@example.ma",
        message: "Private historical message",
        source: "professional_profile",
        status: "new",
        createdAt: new Date("2026-07-20T10:00:00.000Z").getTime(),
        updatedAt: Date.now(),
      }),
    );
    await t.run(async (ctx) => {
      const [aprilProfessional, augustCompany, septemberProfessional] =
        await Promise.all([
          ctx.db.get("professionals", aprilProfessionalId),
          ctx.db.get("companies", augustCompanyId),
          ctx.db.get("professionals", professionalId),
        ]);
      if (aprilProfessional === null || augustCompany === null || septemberProfessional === null) {
        throw new Error("historical fixture missing");
      }
      await professionalCreation.insertIfDoesNotExist(ctx, {
        ...aprilProfessional,
        _creationTime: new Date("2026-04-10T12:00:00.000Z").getTime(),
      });
      await companyCreation.insertIfDoesNotExist(ctx, {
        ...augustCompany,
        _creationTime: new Date("2026-08-03T12:00:00.000Z").getTime(),
      });
      await professionalCreation.insertIfDoesNotExist(ctx, {
        ...septemberProfessional,
        _creationTime: new Date("2026-09-16T12:00:00.000Z").getTime(),
      });
    });
    await t.mutation(internal.adminAnalytics.backfill.backfillPage, {
      kind: "leads",
      cursor: null,
    });

    const [providers, leads] = await Promise.all([
      owner.authenticated.query(api.adminAnalytics.queries.getProviderGrowth, {
        range: "6_months",
      }),
      owner.authenticated.query(api.adminAnalytics.queries.getLeadVolume, {
        range: "6_months",
      }),
    ]);
    expect(providers.buckets.map(({ period }) => period)).toEqual([
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
    ]);
    expect(providers.buckets[0]).toMatchObject({ professionals: 1, companies: 0 });
    expect(providers.buckets[1]).toMatchObject({ professionals: 0, companies: 0 });
    expect(providers.buckets[4]).toMatchObject({ professionals: 0, companies: 1 });
    expect(providers.buckets[5]).toMatchObject({ professionals: 1, companies: 0 });
    expect(leads.buckets[3]).toMatchObject({ period: "2026-07", leads: 1 });
    expect(leads.buckets.filter(({ leads: count }) => count === 0)).toHaveLength(5);

    const twelveMonths = await owner.authenticated.query(
      api.adminAnalytics.queries.getProviderGrowth,
      { range: "12_months" },
    );
    expect(twelveMonths.buckets).toHaveLength(12);
    await expect(
      owner.authenticated.query(api.adminAnalytics.queries.getLeadVolume, {
        range: "24_months",
      } as never),
    ).rejects.toThrow();
  });
});
