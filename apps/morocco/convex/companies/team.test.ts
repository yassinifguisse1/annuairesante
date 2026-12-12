import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { MAXIMUM_COMPANY_MEMBERS } from "./helpers";

const siteUrl = "https://morocco.example.test";
const issuer = "https://auth.morocco.example.test";
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey
  .export({ format: "pem", type: "pkcs8" }).toString();
const team = api.companies.team;
const invitations = api.companies.invitations;
type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

async function account(t: TestBackend, email: string) {
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { email, emailVerificationTime: Date.now() });
    const session = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 600_000 });
    await ctx.db.insert("authAccounts", { userId, provider: "email-code", providerAccountId: email, emailVerified: email });
    return { userId, session };
  });
  const client = t.withIdentity({ issuer, subject: `${ids.userId}|${ids.session}` });
  const user = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { client, user };
}

function stubResend() {
  const emails: Array<{ to: string[]; text: string }> = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, options: RequestInit) => {
    emails.push(JSON.parse(String(options.body)));
    return new Response('{"id":"fake-delivery"}', { status: 200 });
  }));
  return emails;
}

function tokenFromEmail(text: string | undefined) {
  const token = text?.match(/\/invitation#([a-f0-9]{64})/)?.[1];
  if (!token) throw new Error("Missing invite link.");
  return token;
}

async function setup() {
  const t = createConvexTest(schema);
  const emails = stubResend();
  const owner = await account(t, "owner@example.test");
  const manager = await account(t, "manager@example.test");
  const sales = await account(t, "sales@example.test");
  const { companyId } = await owner.client.mutation(api.companies.selfService.createMyCompanyProfile, {
    slug: "team-clinic", displayName: "Team clinic",
  });
  const now = Date.now();
  await t.run(async (ctx) => {
    await ctx.db.insert("companyMembers", { companyId, countryUserId: manager.user._id, role: "manager", status: "active", updatedAt: now });
    await ctx.db.insert("companyMembers", { companyId, countryUserId: sales.user._id, role: "sales", status: "active", updatedAt: now });
  });
  return { t, emails, owner, manager, sales, companyId };
}

async function membershipOf(t: TestBackend, companyId: Id<"companies">, countryUserId: Id<"countryUsers">) {
  return await t.run(async (ctx) => await ctx.db.query("companyMembers")
    .withIndex("by_company_and_user", (q) => q.eq("companyId", companyId).eq("countryUserId", countryUserId)).unique());
}

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "test-resend-key");
  vi.stubEnv("RESEND_FROM_EMAIL", "Invitations <team@morocco.example.test>");
  vi.stubEnv("SITE_URL", siteUrl);
  vi.stubEnv("CONVEX_SITE_URL", issuer);
  vi.stubEnv("JWT_PRIVATE_KEY", fakeKey);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Company Team", () => {
  it("shows member emails to Owners only", async () => {
    const { owner, manager } = await setup();
    const ownerView = await owner.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(ownerView?.members.map(({ email }) => email).sort()).toEqual([
      "manager@example.test", "owner@example.test", "sales@example.test",
    ]);
    const managerView = await manager.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(managerView?.canManage).toBe(false);
    expect(managerView?.members).toHaveLength(3);
    expect(managerView?.members.every((member) => member.email === undefined)).toBe(true);
  });

  it("lets an Owner remove a member, frees the seat, and re-invites the same address", async () => {
    const { t, emails, owner, manager, sales, companyId } = await setup();
    const salesMembership = await membershipOf(t, companyId, sales.user._id);
    if (!salesMembership) throw new Error("Missing sales membership.");
    const remove = { companyId, membershipId: salesMembership._id, expectedUpdatedAt: salesMembership.updatedAt };
    await expect(manager.client.mutation(team.removeCompanyTeamMember, remove)).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    await expect(owner.client.mutation(team.removeCompanyTeamMember, { ...remove, expectedUpdatedAt: 1 }))
      .rejects.toThrow("COMPANY_TEAM_MEMBER_CHANGED");
    await owner.client.mutation(team.removeCompanyTeamMember, remove);
    // The row is retained (archived) so Lead assignments keep resolving; it leaves the roster.
    expect((await membershipOf(t, companyId, sales.user._id))?.status).toBe("archived");
    const roster = await owner.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(roster?.members.map(({ email }) => email)).not.toContain("sales@example.test");
    await expect(owner.client.mutation(team.removeCompanyTeamMember, remove)).rejects.toThrow("COMPANY_MEMBER_NOT_FOUND");
    await expect(sales.client.query(api.leads.queries.listCompanyLeads, {
      companyId, locale: "en", paginationOpts: { cursor: null, numItems: 10 },
    })).rejects.toThrow("FORBIDDEN");

    // A removed address can be invited again, and acceptance reactivates the retained row.
    await owner.client.action(invitations.send, { companyId, email: "sales@example.test", role: "manager", locale: "fr" });
    const token = tokenFromEmail(emails.at(-1)?.text);
    await expect(sales.client.mutation(invitations.accept, { token })).resolves.toEqual({
      companySlug: "team-clinic",
      role: "manager",
      permissions: [
        "listing.edit",
        "listing.submit",
        "affiliations.manage",
        "leads.manage",
        "team.view",
      ],
    });
    const reactivated = await membershipOf(t, companyId, sales.user._id);
    expect(reactivated).toMatchObject({ _id: salesMembership._id, status: "active", role: "manager" });
  });

  it("does not count removed members toward the team limit", async () => {
    const { t, owner, companyId } = await setup();
    // Fill every seat with active members (owner, manager and sales already hold three).
    await t.run(async (ctx) => {
      for (let index = 0; index < MAXIMUM_COMPANY_MEMBERS - 3; index += 1) {
        const countryUserId = await ctx.db.insert("countryUsers", {
          authSubject: `filler-${index}`, email: `filler-${index}@example.test`, displayName: `Filler ${index}`,
          preferredLocale: "fr", status: "active", createdAt: Date.now(), updatedAt: Date.now(),
        });
        await ctx.db.insert("companyMembers", { companyId, countryUserId, role: "sales", status: "active", updatedAt: Date.now() });
      }
    });
    const invite = { companyId, email: "newcomer@example.test", role: "sales", locale: "en" } as const;
    await expect(owner.client.action(invitations.send, invite)).rejects.toThrow("COMPANY_MEMBER_LIMIT");
    const roster = await owner.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    const filler = roster?.members.find(({ email }) => email === "filler-0@example.test");
    if (!filler) throw new Error("Missing filler member.");
    await owner.client.mutation(team.removeCompanyTeamMember, {
      companyId, membershipId: filler.membershipId, expectedUpdatedAt: filler.updatedAt,
    });
    await expect(owner.client.action(invitations.send, invite)).resolves.toBeNull();
  });

  it("lets members leave voluntarily but keeps the last active Owner", async () => {
    const { t, owner, manager, sales, companyId } = await setup();
    await sales.client.mutation(team.leaveCompany, { companyId });
    expect((await membershipOf(t, companyId, sales.user._id))?.status).toBe("archived");
    await expect(sales.client.mutation(team.leaveCompany, { companyId })).rejects.toThrow("COMPANY_MEMBER_NOT_FOUND");

    await expect(owner.client.mutation(team.leaveCompany, { companyId })).rejects.toThrow("LAST_COMPANY_OWNER_REQUIRED");
    const managerMembership = await membershipOf(t, companyId, manager.user._id);
    if (!managerMembership) throw new Error("Missing manager membership.");
    await owner.client.mutation(team.updateCompanyTeamMember, {
      companyId, membershipId: managerMembership._id, role: "owner", status: "active", expectedUpdatedAt: managerMembership.updatedAt,
    });
    await owner.client.mutation(team.leaveCompany, { companyId });
    expect(await owner.client.query(team.getCompanyTeam, { slug: "team-clinic" })).toBeNull();
    await expect(manager.client.mutation(team.leaveCompany, { companyId })).rejects.toThrow("LAST_COMPANY_OWNER_REQUIRED");
  });

  it("enforces customized Company member permissions and delegated team.manage boundaries", async () => {
    const { t, owner, manager, sales, companyId } = await setup();
    const managerRow = await membershipOf(t, companyId, manager.user._id);
    const salesRow = await membershipOf(t, companyId, sales.user._id);
    const ownerRow = await membershipOf(t, companyId, owner.user._id);

    // Grant team.manage to manager and strip leads.manage.
    await owner.client.mutation(team.updateCompanyTeamMember, {
      companyId,
      membershipId: managerRow!._id,
      role: "manager",
      status: "active",
      permissions: ["listing.edit", "team.manage"],
      expectedUpdatedAt: managerRow!.updatedAt,
    });

    // Manager now sees team with emails and can manage non-owners, but no longer accesses Leads.
    const managerTeamView = await manager.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(managerTeamView).toMatchObject({
      canManage: true,
      canManageOwners: false,
      canGrantTeamManage: false,
    });
    expect(managerTeamView?.members.find((m) => m.membershipId === salesRow!._id)?.email).toBe("sales@example.test");
    await expect(
      manager.client.query(api.leads.queries.listCompanyLeads, {
        companyId,
        locale: "en",
        paginationOpts: { cursor: null, numItems: 10 },
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Delegated team manager cannot touch Owner or escalate Sales to owner / team.manage.
    await expect(
      manager.client.mutation(team.updateCompanyTeamMember, {
        companyId,
        membershipId: ownerRow!._id,
        role: "manager",
        status: "active",
        expectedUpdatedAt: ownerRow!.updatedAt,
      }),
    ).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    await expect(
      manager.client.mutation(team.updateCompanyTeamMember, {
        companyId,
        membershipId: salesRow!._id,
        role: "sales",
        status: "active",
        permissions: ["leads.assigned", "team.manage"],
        expectedUpdatedAt: salesRow!.updatedAt,
      }),
    ).rejects.toThrow("COMPANY_OWNER_REQUIRED");

    // Delegated team manager CAN grant custom permissions (e.g. leads.manage) to Sales.
    await manager.client.mutation(team.updateCompanyTeamMember, {
      companyId,
      membershipId: salesRow!._id,
      role: "sales",
      status: "active",
      permissions: ["leads.manage"],
      expectedUpdatedAt: salesRow!.updatedAt,
    });
    expect(await sales.client.query(api.leads.assignment.listCompanyLeadAssignees, { companyId })).toHaveLength(2);
  });
});
