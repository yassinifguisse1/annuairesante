import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { emailCodeProviderId } from "../../lib/email-code";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
const accessQueries = api.authorization.queries;
const admin = api.authorization.admin;
const emptyAccess = { roleKeys: [], permissionKeys: [] };

async function createAccount(t: TestBackend, email: string, verified = false) {
  const [userId, sessionId] = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { email, ...(verified ? { emailVerificationTime: Date.now() } : {}) });
    const sessionId = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 60_000 });
    if (verified) {
      await ctx.db.insert("authAccounts", { userId, provider: emailCodeProviderId, providerAccountId: email, emailVerified: email });
    }
    return [userId, sessionId] as const;
  });
  const client = t.withIdentity({ issuer: "https://morocco.example.test", subject: `${userId}|${sessionId}` });
  const profile = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { client, id: profile._id };
}

async function createPlatformOwner(t: TestBackend) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const owner = await createAccount(t, "owner@example.test");
  await t.run(async (ctx) => {
    const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", "platform_owner")).unique();
    if (!role) throw new Error("Platform owner role was not seeded.");
    await ctx.db.insert("roleAssignments", { countryUserId: owner.id, roleId: role._id, createdAt: Date.now() });
  });
  return owner;
}

describe("Morocco administrative Team & Permissions", () => {
  it("updates roles and direct grants, audits them, and removes administrative access", async () => {
    const t = createConvexTest(schema);
    const owner = await createPlatformOwner(t);
    const worker = await createAccount(t, "worker@example.test");
    const provider = await createAccount(t, "provider@example.test");
    const { companyId } = await provider.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "provider-clinic", displayName: "Provider clinic",
    });
    await expect(owner.client.query(api.leads.queries.listCompanyLeads, {
      companyId, locale: "en", paginationOpts: { numItems: 10, cursor: null },
    })).rejects.toThrow("FORBIDDEN");
    const accountReference = worker.id;
    expect((await owner.client.query(accessQueries.listTeam, {})).members.map(({ countryUserId }) => countryUserId)).toEqual([owner.id]);
    expect(await owner.client.query(accessQueries.getTeamMember, { accountReference })).toMatchObject({ access: emptyAccess });
    expect(await owner.client.query(accessQueries.getTeamMember, { accountReference: companyId })).toBeNull();

    const role = { roleKeys: ["country_staff" as const], permissionKeys: ["claims.manage" as const] };
    await owner.client.mutation(admin.updateTeamMemberAccess, { countryUserId: worker.id, expected: emptyAccess, access: role });
    expect((await owner.client.query(accessQueries.listTeam, {})).members.map(({ countryUserId }) => countryUserId)).toContain(worker.id);
    await expect(worker.client.query(accessQueries.getMyAdminAccess, {})).resolves.toMatchObject({
      accessLevel: "admin_worker", permissionKeys: ["claims.manage"],
    });
    await expect(worker.client.query(accessQueries.listTeam, {})).rejects.toThrow("PLATFORM_OWNER_REQUIRED");
    await expect(worker.client.query(accessQueries.getTeamMember, { accountReference })).rejects.toThrow("PLATFORM_OWNER_REQUIRED");
    await expect(worker.client.mutation(admin.updateTeamMemberAccess, {
      countryUserId: worker.id, expected: role, access: emptyAccess,
    })).rejects.toThrow("PLATFORM_OWNER_REQUIRED");
    await expect(owner.client.mutation(admin.updateTeamMemberAccess, {
      countryUserId: worker.id, expected: emptyAccess, access: emptyAccess,
    })).rejects.toThrow("ADMIN_ACCESS_CHANGED");
    await expect(owner.client.mutation(admin.updateTeamMemberAccess, {
      countryUserId: owner.id, expected: emptyAccess, access: role,
    })).rejects.toThrow("PROTECTED_PLATFORM_OWNER");

    const administrator = { roleKeys: ["country_admin" as const], permissionKeys: [] };
    await owner.client.mutation(admin.updateTeamMemberAccess, { countryUserId: worker.id, expected: role, access: administrator });
    expect(await owner.client.query(accessQueries.getTeamMember, { accountReference })).toMatchObject({
      access: administrator, effectivePermissionKeys: expect.arrayContaining(["claims.manage", "companies.publish"]),
    });
    const directOnly = { roleKeys: [], permissionKeys: role.permissionKeys };
    await owner.client.mutation(admin.updateTeamMemberAccess, { countryUserId: worker.id, expected: administrator, access: directOnly });
    expect((await owner.client.query(accessQueries.listTeam, {})).members.map(({ countryUserId }) => countryUserId)).toContain(worker.id);
    await owner.client.mutation(admin.updateTeamMemberAccess, { countryUserId: worker.id, expected: directOnly, access: emptyAccess });
    await expect(worker.client.query(accessQueries.getMyAdminAccess, {})).rejects.toThrow("FORBIDDEN");
    await expect(worker.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "worker-clinic", displayName: "Worker clinic",
    })).resolves.toMatchObject({ membershipRole: "owner" });
    expect((await owner.client.query(accessQueries.listTeam, {})).members.map(({ countryUserId }) => countryUserId)).not.toContain(worker.id);
    const audit = await owner.client.query(accessQueries.listAuditEvents, { paginationOpts: { numItems: 10, cursor: null } });
    expect(audit.page.map(({ action }) => action)).toEqual(expect.arrayContaining(["role.granted", "permission.granted", "role.revoked", "permission.revoked"]));
  });

  it("rolls back a mixed edit when the target cannot receive a new grant", async () => {
    const t = createConvexTest(schema);
    const owner = await createPlatformOwner(t);
    const worker = await createAccount(t, "suspended@example.test");
    const current = { roleKeys: ["country_staff" as const], permissionKeys: [] };
    await owner.client.mutation(admin.updateTeamMemberAccess, { countryUserId: worker.id, expected: emptyAccess, access: current });
    await t.run((ctx) => ctx.db.patch("countryUsers", worker.id, { status: "suspended" }));
    await expect(owner.client.mutation(admin.updateTeamMemberAccess, {
      countryUserId: worker.id, expected: current, access: { roleKeys: [], permissionKeys: ["claims.manage"] },
    })).rejects.toThrow("COUNTRY_USER_INACTIVE");
    expect(await owner.client.query(accessQueries.getTeamMember, { accountReference: worker.id })).toMatchObject({ access: current });
  });

  it("requires a verified email-code session for existing administrative invitation acceptance", async () => {
    const t = createConvexTest(schema);
    const owner = await createPlatformOwner(t);
    const email = "invitee@example.test";
    const unverified = await createAccount(t, email);
    const verified = await createAccount(t, email, true);
    const { invitationId } = await owner.client.mutation(admin.inviteWorker, {
      email, roleKey: "country_staff", permissionKeys: ["claims.manage"],
    });
    await expect(unverified.client.mutation(admin.acceptMyInvitation, { invitationId })).rejects.toThrow("INVITATION_EMAIL_REQUIRED");
    await expect(verified.client.mutation(admin.acceptMyInvitation, { invitationId })).resolves.toEqual({ accepted: true });
    await expect(verified.client.query(accessQueries.getMyAdminAccess, {})).resolves.toMatchObject({ permissionKeys: ["claims.manage"] });
  });

  it.each(["suspendWorker", "revokePlatformOwnership"] as const)(
    "denies a pending invitation after the inviter loses authority via %s",
    async (removeAuthority) => {
      const t = createConvexTest(schema);
      const owner = await createPlatformOwner(t);
      const secondOwner = await createAccount(t, "second-owner@example.test");
      await owner.client.mutation(admin.grantPlatformOwnership, { countryUserId: secondOwner.id });

      const email = "pending@example.test";
      const invitee = await createAccount(t, email, true);
      const { invitationId } = await owner.client.mutation(admin.inviteWorker, {
        email, roleKey: "country_staff", permissionKeys: ["claims.manage"],
      });

      await secondOwner.client.mutation(admin[removeAuthority], { countryUserId: owner.id });
      await expect(invitee.client.mutation(admin.acceptMyInvitation, { invitationId })).rejects.toThrow("INVITATION_UNAVAILABLE");
      await expect(invitee.client.query(accessQueries.getMyAdminAccess, {})).rejects.toThrow("FORBIDDEN");
    },
  );
});
