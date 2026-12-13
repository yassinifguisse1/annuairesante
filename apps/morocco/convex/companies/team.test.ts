import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { listNewLeadRecipients, listingAcceptsLeads } from "../leads/recipients";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { MAXIMUM_COMPANY_CUSTOM_ROLES } from "../providers/permissions";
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

describe("Custom Company Roles", () => {
  const roles = api.companies.customRoles;
  const leadPage = { locale: "en", paginationOpts: { cursor: null, numItems: 10 } } as const;

  async function roleOf(t: TestBackend, customRoleId: Id<"companyCustomRoles">) {
    const role = await t.run((ctx) => ctx.db.get("companyCustomRoles", customRoleId));
    if (!role) throw new Error("Missing custom role.");
    return role;
  }

  async function memberOf(t: TestBackend, companyId: Id<"companies">, countryUserId: Id<"countryUsers">) {
    const member = await membershipOf(t, companyId, countryUserId);
    if (!member) throw new Error("Missing membership.");
    return member;
  }

  async function assign(
    t: TestBackend,
    actor: { client: Awaited<ReturnType<typeof account>>["client"] },
    companyId: Id<"companies">,
    countryUserId: Id<"countryUsers">,
    customRoleId: Id<"companyCustomRoles">,
    extra: Record<string, unknown> = {},
  ) {
    const member = await memberOf(t, companyId, countryUserId);
    await actor.client.mutation(team.updateCompanyTeamMember, {
      companyId, membershipId: member._id, role: "staff", status: "active",
      customRoleId, expectedUpdatedAt: member.updatedAt, ...extra,
    });
  }

  async function makeDelegate(t: TestBackend, companyId: Id<"companies">, countryUserId: Id<"countryUsers">) {
    const member = await memberOf(t, companyId, countryUserId);
    await t.run((ctx) => ctx.db.patch("companyMembers", member._id, { permissions: ["team.view", "team.manage"] }));
  }

  it("lets only an active Owner create, edit, and delete roles", async () => {
    const { t, owner, manager, sales, companyId } = await setup();
    await makeDelegate(t, companyId, manager.user._id);
    const draft = { companyId, name: "Receptionist", permissions: ["leads.manage" as const] };
    for (const outsider of [manager, sales]) {
      await expect(outsider.client.mutation(roles.create, draft)).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    }
    const customRoleId = await owner.client.mutation(roles.create, draft);
    const { updatedAt } = await roleOf(t, customRoleId);
    const edit = { ...draft, customRoleId, expectedUpdatedAt: updatedAt };
    await expect(manager.client.mutation(roles.update, edit)).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    await expect(manager.client.mutation(roles.remove, { companyId, customRoleId, expectedUpdatedAt: updatedAt }))
      .rejects.toThrow("COMPANY_OWNER_REQUIRED");

    const delegateView = await manager.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(delegateView).toMatchObject({ canManage: true, canManageCustomRoles: false });
    expect(delegateView?.customRoles).toHaveLength(1);

    await expect(owner.client.mutation(roles.update, { ...edit, expectedUpdatedAt: 1 })).rejects.toThrow("COMPANY_CUSTOM_ROLE_CHANGED");
    await owner.client.mutation(roles.update, { ...edit, name: "RECEPTIONIST" });
    expect((await roleOf(t, customRoleId)).name).toBe("RECEPTIONIST");

    await t.run((ctx) => ctx.db.patch("companies", companyId, { profileStatus: "archived" }));
    await expect(owner.client.mutation(roles.create, { ...draft, name: "Courier" })).rejects.toThrow("ARCHIVED_COMPANY_IMMUTABLE");
  });

  it("validates names and permissions and caps the roles of one Company", async () => {
    const { t, owner, companyId } = await setup();
    const create = (name: string, permissions: Array<"team.manage" | "leads.assigned" | "leads.manage"> = ["leads.assigned"]) =>
      owner.client.mutation(roles.create, { companyId, name, permissions });
    const customRoleId = await create("  Delivery   coordinator ", ["team.manage", "leads.manage", "leads.assigned"]);
    expect(await roleOf(t, customRoleId)).toMatchObject({
      name: "Delivery coordinator", permissions: ["leads.manage", "team.view", "team.manage"],
    });
    await expect(create("DELIVERY coordinator")).rejects.toThrow("DUPLICATE_COMPANY_CUSTOM_ROLE");
    for (const reserved of ["owner", "PROPRIÉTAIRE", "مدير", "Ow\u200bner"]) {
      await expect(create(reserved)).rejects.toThrow("RESERVED_COMPANY_CUSTOM_ROLE_NAME");
    }
    for (const invalid of ["   ", "\u200b", "x".repeat(41)]) {
      await expect(create(invalid)).rejects.toThrow("INVALID_COMPANY_CUSTOM_ROLE_NAME");
    }
    await expect(create("Empty", [])).rejects.toThrow("COMPANY_CUSTOM_ROLE_PERMISSIONS_REQUIRED");
    for (let index = 1; index < MAXIMUM_COMPANY_CUSTOM_ROLES; index += 1) await create(`Role ${index}`);
    await expect(create("One too many")).rejects.toThrow("COMPANY_CUSTOM_ROLE_LIMIT");
  });

  it("takes permissions from the role, never from the client, and refuses another Company's role", async () => {
    const { t, owner, sales, companyId } = await setup();
    const other = await account(t, "other-owner@example.test");
    const { companyId: otherCompanyId } = await other.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "other-clinic", displayName: "Other clinic",
    });
    const foreignRoleId = await other.client.mutation(roles.create, {
      companyId: otherCompanyId, name: "Receptionist", permissions: ["leads.manage"],
    });
    await expect(assign(t, owner, companyId, sales.user._id, foreignRoleId)).rejects.toThrow("COMPANY_CUSTOM_ROLE_NOT_FOUND");
    await expect(owner.client.action(invitations.createLink, {
      companyId, email: "new@example.test", customRoleId: foreignRoleId, locale: "en",
    })).rejects.toThrow("COMPANY_CUSTOM_ROLE_NOT_FOUND");
    const foreign = await roleOf(t, foreignRoleId);
    await expect(owner.client.mutation(roles.update, {
      companyId, customRoleId: foreignRoleId, name: "Taken", permissions: ["team.manage"], expectedUpdatedAt: foreign.updatedAt,
    })).rejects.toThrow("COMPANY_CUSTOM_ROLE_NOT_FOUND");
    await expect(owner.client.mutation(roles.remove, {
      companyId, customRoleId: foreignRoleId, expectedUpdatedAt: foreign.updatedAt,
    })).rejects.toThrow("COMPANY_CUSTOM_ROLE_NOT_FOUND");

    const customRoleId = await owner.client.mutation(roles.create, { companyId, name: "Receptionist", permissions: ["leads.assigned"] });
    await assign(t, owner, companyId, sales.user._id, customRoleId, { role: "owner", permissions: ["leads.manage", "team.manage"] });
    expect(await memberOf(t, companyId, sales.user._id)).toMatchObject({
      role: "staff", customRoleId, permissions: ["leads.assigned"],
    });
    const view = await owner.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(view?.members.find(({ email }) => email === "sales@example.test")).toMatchObject({
      customRoleId, customRoleName: "Receptionist", hasCustomPermissions: false, crmScope: "assigned",
    });
    expect(view?.customRoles).toMatchObject([{ name: "Receptionist", memberCount: 1 }]);
  });

  it("lets a delegated manager assign a role, but never one that grants team management", async () => {
    const { t, owner, manager, sales, companyId } = await setup();
    await makeDelegate(t, companyId, manager.user._id);
    const plain = await owner.client.mutation(roles.create, { companyId, name: "Receptionist", permissions: ["leads.manage"] });
    const powerful = await owner.client.mutation(roles.create, { companyId, name: "Team lead", permissions: ["team.manage"] });
    await expect(assign(t, manager, companyId, sales.user._id, powerful)).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    const invite = { companyId, email: "new@example.test", locale: "en" } as const;
    await expect(manager.client.action(invitations.createLink, { ...invite, customRoleId: powerful })).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    await assign(t, manager, companyId, sales.user._id, plain);
    await manager.client.action(invitations.createLink, { ...invite, customRoleId: plain });
    const view = await manager.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(view?.customRoles.map(({ name, canAssign }) => [name, canAssign])).toEqual([["Receptionist", true], ["Team lead", false]]);

    // A delegate holding a custom role manages the team, but gains no Owner power.
    await assign(t, owner, companyId, manager.user._id, powerful);
    const delegated = await manager.client.query(team.getCompanyTeam, { slug: "team-clinic" });
    expect(delegated).toMatchObject({ canManage: true, canManageOwners: false, canGrantTeamManage: false, canManageCustomRoles: false });
    await expect(manager.client.mutation(roles.create, { companyId, name: "Mine", permissions: ["team.manage"] })).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    const salesRow = await memberOf(t, companyId, sales.user._id);
    await expect(manager.client.mutation(team.updateCompanyTeamMember, {
      companyId, membershipId: salesRow._id, role: "owner", status: "active", expectedUpdatedAt: salesRow.updatedAt,
    })).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    await expect(manager.client.mutation(api.companies.listingControl.archiveMyCompany, { companyId })).rejects.toThrow();
  });

  it("applies a role edit to active and suspended members and to pending invitations at once", async () => {
    const { t, owner, manager, sales, companyId } = await setup();
    const customRoleId = await owner.client.mutation(roles.create, { companyId, name: "Receptionist", permissions: ["leads.manage"] });
    await assign(t, owner, companyId, sales.user._id, customRoleId);
    await assign(t, owner, companyId, manager.user._id, customRoleId, { status: "suspended" });
    await owner.client.action(invitations.createLink, { companyId, email: "new@example.test", customRoleId, locale: "en" });
    const before = await memberOf(t, companyId, sales.user._id);
    expect((await sales.client.query(api.leads.queries.listCompanyLeads, { companyId, ...leadPage })).page).toEqual([]);

    await owner.client.mutation(roles.update, {
      companyId, customRoleId, name: "Editor", permissions: ["listing.edit"], expectedUpdatedAt: (await roleOf(t, customRoleId)).updatedAt,
    });
    const after = await memberOf(t, companyId, sales.user._id);
    expect(after.permissions).toEqual(["listing.edit"]);
    expect(after.updatedAt).toBeGreaterThan(before.updatedAt);
    expect(await memberOf(t, companyId, manager.user._id)).toMatchObject({ status: "suspended", permissions: ["listing.edit"] });
    expect((await owner.client.query(invitations.listPending, { companyId })).invitations)
      .toMatchObject([{ customRoleId, customRoleName: "Editor", permissions: ["listing.edit"] }]);
    await expect(sales.client.query(api.leads.queries.listCompanyLeads, { companyId, ...leadPage })).rejects.toThrow("FORBIDDEN");
  });

  it("refuses to delete a role in use and leaves no reference on removed members or dead invitations", async () => {
    const { t, owner, sales, companyId } = await setup();
    const customRoleId = await owner.client.mutation(roles.create, { companyId, name: "Receptionist", permissions: ["leads.assigned"] });
    const remove = { companyId, customRoleId, expectedUpdatedAt: (await roleOf(t, customRoleId)).updatedAt };
    await assign(t, owner, companyId, sales.user._id, customRoleId);
    await expect(owner.client.mutation(roles.remove, remove)).rejects.toThrow("COMPANY_CUSTOM_ROLE_IN_USE");
    await assign(t, owner, companyId, sales.user._id, customRoleId, { status: "suspended" });
    await expect(owner.client.mutation(roles.remove, remove)).rejects.toThrow("COMPANY_CUSTOM_ROLE_IN_USE");
    const member = await memberOf(t, companyId, sales.user._id);
    await owner.client.mutation(team.removeCompanyTeamMember, { companyId, membershipId: member._id, expectedUpdatedAt: member.updatedAt });

    await owner.client.action(invitations.createLink, { companyId, email: "new@example.test", customRoleId, locale: "en" });
    await expect(owner.client.mutation(roles.remove, remove)).rejects.toThrow("COMPANY_CUSTOM_ROLE_IN_USE");
    await t.run(async (ctx) => {
      for await (const row of ctx.db.query("companyInvitations")) await ctx.db.patch("companyInvitations", row._id, { expiresAt: Date.now() - 1 });
    });
    await owner.client.mutation(roles.remove, remove);
    const left = await t.run(async (ctx) => ({
      members: await ctx.db.query("companyMembers").take(10),
      invitations: await ctx.db.query("companyInvitations").take(10),
      roles: await ctx.db.query("companyCustomRoles").take(10),
    }));
    expect(left.roles).toEqual([]);
    expect([...left.members, ...left.invitations].filter((row) => row.customRoleId !== undefined)).toEqual([]);
  });

  it("clears the custom role when switching to a built-in role or becoming an Owner", async () => {
    const { t, owner, sales, companyId } = await setup();
    const customRoleId = await owner.client.mutation(roles.create, { companyId, name: "Receptionist", permissions: ["leads.manage"] });
    for (const role of ["staff", "sales", "owner"] as const) {
      await assign(t, owner, companyId, sales.user._id, customRoleId);
      const member = await memberOf(t, companyId, sales.user._id);
      await owner.client.mutation(team.updateCompanyTeamMember, {
        companyId, membershipId: member._id, role, status: "active", expectedUpdatedAt: member.updatedAt,
      });
      const next = await memberOf(t, companyId, sales.user._id);
      expect(next.role).toBe(role);
      expect(next.customRoleId).toBeUndefined();
      expect(next.permissions).toBeUndefined();
    }
  });

  it("gives custom-role members the Leads access their permissions describe", async () => {
    const { t, owner, manager, sales, companyId } = await setup();
    const plainStaff = await account(t, "staff@example.test");
    const [leadId, staffMemberId] = await t.run(async (ctx) => [
      await ctx.db.insert("leads", {
        targetType: "company", companyId, contactName: "Patient", contactEmail: "patient@private.test", message: "Private request",
        source: "company_profile", status: "new", createdAt: 1, updatedAt: 1,
      }),
      await ctx.db.insert("companyMembers", { companyId, countryUserId: plainStaff.user._id, role: "staff", status: "active", updatedAt: 1 }),
    ] as const);
    const full = await owner.client.mutation(roles.create, { companyId, name: "Receptionist", permissions: ["leads.manage"] });
    const assigned = await owner.client.mutation(roles.create, { companyId, name: "Courier", permissions: ["leads.assigned"] });
    await assign(t, owner, companyId, manager.user._id, full);
    await assign(t, owner, companyId, sales.user._id, assigned);

    const list = (client: typeof owner.client) => client.query(api.leads.queries.listCompanyLeads, { companyId, ...leadPage });
    expect((await list(manager.client)).page).toHaveLength(1);
    expect((await list(sales.client)).page).toEqual([]);
    await expect(list(plainStaff.client)).rejects.toThrow("FORBIDDEN");

    const assignees = await manager.client.query(api.leads.assignment.listCompanyLeadAssignees, { companyId });
    expect(assignees.map(({ role, customRoleName }) => customRoleName ?? role).sort()).toEqual(["Courier", "Receptionist", "owner"]);
    expect(assignees.map(({ memberId }) => memberId)).not.toContain(staffMemberId);
    const courier = await memberOf(t, companyId, sales.user._id);
    await manager.client.mutation(api.leads.assignment.setCompanyLeadAssignee, { companyId, leadId, memberId: courier._id, expectedRevision: 0 });
    expect((await list(sales.client)).page).toHaveLength(1);

    // New Lead emails go to every full Lead manager and the assignee, by permission.
    const recipients = await t.run(async (ctx) => {
      const lead = await ctx.db.get("leads", leadId);
      return (await listNewLeadRecipients(ctx, lead!)).map(({ user }) => user.email).sort();
    });
    expect(recipients).toEqual(["manager@example.test", "owner@example.test", "sales@example.test"]);

    // A listing whose only Lead worker holds a custom role with full Lead access is managed.
    const ownerRow = await memberOf(t, companyId, owner.user._id);
    await t.run((ctx) => ctx.db.patch("companyMembers", ownerRow._id, { status: "suspended" }));
    expect(await t.run((ctx) => listingAcceptsLeads(ctx, { kind: "company", id: companyId }))).toBe(true);

    expect(await manager.client.query(api.workspace.queries.getMyProviderActivities, {}))
      .toMatchObject([{ role: "staff", customRoleName: "Receptionist", permissions: ["leads.manage"] }]);
    const destination = (client: typeof owner.client) => client.query(api.workspace.queries.resolveAuthorizedPostLoginDestination, {
      locale: "en", requestedReturnTo: "/en/espace/entreprise/team-clinic/leads",
    });
    expect((await destination(sales.client)).destination).toBe("/en/espace/entreprise/team-clinic/leads");
    expect((await destination(plainStaff.client)).destination).not.toContain("team-clinic");
  });
});
