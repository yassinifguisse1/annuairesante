/// <reference types="vite/client" />

import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type TestUser = Awaited<ReturnType<typeof createUser>>;

const ADMIN_BLOCKED = "administrative account cannot manage";
const PROVIDER_BLOCKED = "cannot receive administrative access";

afterEach(() => {
  vi.unstubAllEnvs();
});

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) =>
    ctx.db.insert("users", { email, emailVerificationTime: Date.now() }),
  );
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
    email,
    emailVerified: true,
  });
  const countryUser = await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  return { authenticated, countryUser, authSubject: `${issuer}|${authUserId}` };
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const owner = await createUser(t, "owner@example.ma");
  vi.stubEnv("EXPECTED_INITIAL_OWNER_AUTH_SUBJECT", owner.authSubject);
  await t.mutation(internal.authorization.admin.bootstrapPlatformOwner, {
    authSubject: owner.authSubject,
  });
  const provider = await createUser(t, "provider@example.ma");
  const { professionalId } = await provider.authenticated.mutation(
    api.professionals.selfService.createMyProfessionalProfile,
    { displayName: "Dr Provider", slug: "dr-provider" },
  );
  const { companyId } = await provider.authenticated.mutation(
    api.companies.selfService.createMyCompanyProfile,
    { displayName: "Provider Clinic", slug: "provider-clinic" },
  );
  return { t, owner, provider, professionalId, companyId };
}

async function archiveMemberships(t: TestBackend, countryUserId: Id<"countryUsers">) {
  await t.run(async (ctx) => {
    for (const table of ["professionalMembers", "companyMembers"] as const) {
      const rows = await ctx.db.query(table).collect();
      for (const row of rows) {
        if (row.countryUserId === countryUserId) await ctx.db.patch(row._id, { status: "archived" });
      }
    }
  });
}

function grantClaimsReview(owner: TestUser, target: TestUser) {
  return owner.authenticated.mutation(api.authorization.admin.grantAdministrativePermission, {
    countryUserId: target.countryUser._id,
    permissionKey: "claims.manage",
  });
}

describe("administrative and provider account separation", () => {
  it("stops an administrator from creating a Professional or a Company", async () => {
    const { t, owner } = await setup();
    await expect(owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Owner", slug: "dr-owner" },
    )).rejects.toThrow(ADMIN_BLOCKED);
    await expect(owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Owner Clinic", slug: "owner-clinic" },
    )).rejects.toThrow(ADMIN_BLOCKED);
    const created = await t.run(async (ctx) => [
      await ctx.db.query("professionals").withIndex("by_slug", (q) => q.eq("slug", "dr-owner")).unique(),
      await ctx.db.query("companies").withIndex("by_slug", (q) => q.eq("slug", "owner-clinic")).unique(),
    ]);
    expect(created).toEqual([null, null]);
  });

  it("stops a Professional membership from being assigned to an administrator", async () => {
    const { owner, professionalId } = await setup();
    await expect(owner.authenticated.mutation(api.professionals.mutations.assignProfessionalMember, {
      professionalId, countryUserId: owner.countryUser._id, role: "manager",
    })).rejects.toThrow(ADMIN_BLOCKED);
  });

  it("stops Company membership assignment and team reactivation for a delegated worker", async () => {
    const { t, owner, provider, companyId } = await setup();
    const worker = await createUser(t, "worker@example.ma");
    const membershipId = await t.run((ctx) => ctx.db.insert("companyMembers", {
      companyId, countryUserId: worker.countryUser._id, role: "manager", status: "suspended", updatedAt: 1,
    }));
    await expect(grantClaimsReview(owner, worker)).resolves.toEqual({ created: true });

    await expect(provider.authenticated.mutation(api.companies.team.updateCompanyTeamMember, {
      companyId, membershipId, role: "manager", status: "active", expectedUpdatedAt: 1,
    })).rejects.toThrow(ADMIN_BLOCKED);
    await expect(owner.authenticated.mutation(api.companies.mutations.assignCompanyMember, {
      companyId, countryUserId: worker.countryUser._id, role: "sales",
    })).rejects.toThrow(ADMIN_BLOCKED);
    expect((await t.run((ctx) => ctx.db.get("companyMembers", membershipId)))?.status).toBe("suspended");
  });

  it("stops administrators from claiming listings and blocks approval after a later grant", async () => {
    const { t, owner } = await setup();
    const claimant = await createUser(t, "claimant@example.ma");
    const professionalId = await t.run((ctx) => ctx.db.insert("professionals", {
      slug: "dr-unclaimed", displayName: "Dr Unclaimed", profileStatus: "published",
      verificationStatus: "unverified", publishedAt: Date.now(), updatedAt: Date.now(),
    }));
    const claim = {
      slug: "dr-unclaimed",
      claimantSelfAttestation: true,
      claimantStatement: "I am the professional represented by this listing.",
    };
    await expect(owner.authenticated.mutation(api.claims.mutations.submitProfessionalClaim, claim))
      .rejects.toThrow(ADMIN_BLOCKED);

    const { claimId } = await claimant.authenticated.mutation(api.claims.mutations.submitProfessionalClaim, claim);
    await grantClaimsReview(owner, claimant);
    await expect(owner.authenticated.mutation(api.claims.mutations.approveProfessionalClaim, { claimId }))
      .rejects.toThrow(ADMIN_BLOCKED);
    const after = await t.run(async (ctx) => ({
      claim: await ctx.db.get("professionalClaims", claimId),
      members: await ctx.db.query("professionalMembers")
        .withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(5),
    }));
    expect(after.claim?.status).toBe("pending_review");
    expect(after.members).toEqual([]);
  });

  it("refuses every administrative grant to an account with an active membership", async () => {
    const { t, owner, provider } = await setup();
    const countryUserId = provider.countryUser._id;
    const admin = api.authorization.admin;
    const access = { roleKeys: [], permissionKeys: [] };
    await expect(grantClaimsReview(owner, provider)).rejects.toThrow(PROVIDER_BLOCKED);
    await expect(owner.authenticated.mutation(admin.grantAdministrativeRole, { countryUserId, roleKey: "country_admin" }))
      .rejects.toThrow(PROVIDER_BLOCKED);
    await expect(owner.authenticated.mutation(admin.grantPlatformOwnership, { countryUserId }))
      .rejects.toThrow(PROVIDER_BLOCKED);
    await expect(owner.authenticated.mutation(admin.updateTeamMemberAccess, {
      countryUserId, expected: access, access: { roleKeys: ["country_staff"], permissionKeys: ["claims.manage"] },
    })).rejects.toThrow(PROVIDER_BLOCKED);
    const grants = await t.run(async (ctx) => [
      await ctx.db.query("roleAssignments").withIndex("by_user", (q) => q.eq("countryUserId", countryUserId)).take(5),
      await ctx.db.query("permissionAssignments").withIndex("by_user", (q) => q.eq("countryUserId", countryUserId)).take(5),
    ]);
    expect(grants).toEqual([[], []]);

    await archiveMemberships(t, countryUserId);
    await expect(grantClaimsReview(owner, provider)).resolves.toEqual({ created: true });
  });

  it("refuses to bootstrap a Platform Owner from a provider account", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const provider = await createUser(t, "provider-owner@example.ma");
    await provider.authenticated.mutation(api.companies.selfService.createMyCompanyProfile, {
      displayName: "Owner Clinic", slug: "owner-clinic",
    });
    vi.stubEnv("EXPECTED_INITIAL_OWNER_AUTH_SUBJECT", provider.authSubject);
    await expect(t.mutation(internal.authorization.admin.bootstrapPlatformOwner, {
      authSubject: provider.authSubject,
    })).rejects.toThrow(PROVIDER_BLOCKED);
  });

  it("lets a legacy account with both shed administrative access and then use its listing", async () => {
    const { t, owner, provider } = await setup();
    const countryUserId = provider.countryUser._id;
    await t.run(async (ctx) => {
      const permission = await ctx.db.query("permissions").withIndex("by_key", (q) => q.eq("key", "claims.manage")).unique();
      await ctx.db.insert("permissionAssignments", {
        countryUserId, permissionId: permission!._id, grantedBy: owner.countryUser._id, createdAt: Date.now(),
      });
    });
    const activities = () => provider.authenticated.query(api.workspace.queries.getMyProviderActivities, {});
    await expect(activities()).resolves.toEqual([]);
    await owner.authenticated.mutation(api.authorization.admin.revokeAdministrativePermission, {
      countryUserId, permissionKey: "claims.manage",
    });
    await expect(activities()).resolves.toHaveLength(2);
  });

  it("denies provider operations to a legacy account holding both kinds of access", async () => {
    const { t, owner, provider, professionalId, companyId } = await setup();
    const countryUserId = provider.countryUser._id;
    await t.run(async (ctx) => {
      const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", "country_admin")).unique();
      await ctx.db.insert("roleAssignments", {
        countryUserId, roleId: role!._id, grantedBy: owner.countryUser._id, createdAt: Date.now(),
      });
    });
    const as = provider.authenticated;
    const page = { numItems: 10, cursor: null };

    await expect(as.query(api.professionals.queries.getMyProfessionalMemberships, {})).resolves.toEqual([]);
    await expect(as.query(api.companies.queries.getMyCompanyMemberships, {})).resolves.toEqual([]);
    await expect(as.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", paginationOpts: page,
    })).rejects.toThrow("access");
    await expect(as.query(api.leads.queries.listCompanyLeads, {
      companyId, locale: "fr", paginationOpts: page,
    })).rejects.toThrow("access");
    await expect(as.query(api.verification.queries.getMyProfessionalVerification, { professionalId }))
      .rejects.toThrow();
    await expect(as.query(api.verification.queries.getMyCompanyVerification, { companyId }))
      .rejects.toThrow();
    const team = await as.query(api.companies.team.getCompanyTeam, { slug: "provider-clinic" }).catch(() => null);
    expect(team?.canManage ?? false).toBe(false);

    await t.run(async (ctx) => {
      const rows = await ctx.db.query("roleAssignments")
        .withIndex("by_user", (q) => q.eq("countryUserId", countryUserId)).take(5);
      for (const row of rows) await ctx.db.delete(row._id);
    });
    await expect(as.query(api.professionals.queries.getMyProfessionalMemberships, {})).resolves.toHaveLength(1);
    await expect(as.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", paginationOpts: page,
    })).resolves.toMatchObject({ page: [] });
  });

  it("reports accounts that already hold administrative access and an active membership", async () => {
    const { t, owner, provider } = await setup();
    const audit = () => t.query(internal.authorization.audit.listAccountSeparationConflicts, {});
    await expect(audit()).resolves.toEqual({ conflicts: [], truncated: false });

    // Simulate a grant recorded before the write-time guards existed.
    await t.run(async (ctx) => {
      const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", "country_admin")).unique();
      if (role === null) throw new Error("country_admin role is not seeded");
      await ctx.db.insert("roleAssignments", {
        countryUserId: provider.countryUser._id,
        roleId: role._id,
        grantedBy: owner.countryUser._id,
        createdAt: Date.now(),
      });
    });
    await expect(audit()).resolves.toEqual({
      conflicts: [{
        countryUserId: provider.countryUser._id,
        activeProfessionalMemberships: 1,
        activeCompanyMemberships: 1,
      }],
      truncated: false,
    });

    await archiveMemberships(t, provider.countryUser._id);
    await expect(audit()).resolves.toEqual({ conflicts: [], truncated: false });
  });
});

