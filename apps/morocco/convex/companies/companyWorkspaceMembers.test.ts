/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type TestUser = Awaited<ReturnType<typeof createUser>>;
type CompanyMemberRole = "owner" | "manager" | "sales" | "staff";

async function createUser(
  t: TestBackend,
  email: string,
  displayName: string,
) {
  const authUserId = await t.run((ctx) =>
    ctx.db.insert("users", { email, name: displayName }),
  );
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
  });
  const countryUser = await authenticated.mutation(
    api.users.mutations.ensureCurrentUser,
    {},
  );
  return { authenticated, countryUser };
}

function createCompany(t: TestBackend, slug: string) {
  return t.run((ctx) =>
    ctx.db.insert("companies", {
      slug,
      displayName: `Company ${slug}`,
      profileStatus: "published",
      verificationStatus: "unverified",
      publishedAt: 1,
      updatedAt: 1,
    }),
  );
}

function addMember(
  t: TestBackend,
  companyId: Id<"companies">,
  user: TestUser,
  role: CompanyMemberRole,
  status: "active" | "archived" = "active",
) {
  return t.run((ctx) =>
    ctx.db.insert("companyMembers", {
      companyId,
      countryUserId: user.countryUser._id,
      role,
      status,
      updatedAt: Date.now(),
    }),
  );
}

async function makeAdmin(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
  roleKey: RoleKey = "country_admin",
) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  await t.run(async (ctx) => {
    const role = await ctx.db
      .query("roles")
      .withIndex("by_key", (index) => index.eq("key", roleKey))
      .unique();
    if (role === null) throw new Error(`Missing role ${roleKey}`);
    await ctx.db.insert("roleAssignments", {
      countryUserId,
      roleId: role._id,
      createdAt: Date.now(),
    });
  });
}

describe("listCompanyWorkspaceMembers", () => {
  it("lets owners and managers read the full privacy-safe Team roster", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "team-roster");
    const owner = await createUser(t, "owner@private.test", "Yassin Owner");
    const manager = await createUser(t, "manager@private.test", "Sara Manager");
    const sales = await createUser(t, "sales@private.test", "Youssef Sales");
    const staff = await createUser(t, "staff@private.test", "Nadia Staff");
    const former = await createUser(t, "former@private.test", "Former Member");

    await addMember(t, companyId, owner, "owner");
    await addMember(t, companyId, manager, "manager");
    await addMember(t, companyId, sales, "sales");
    await addMember(t, companyId, staff, "staff");
    await addMember(t, companyId, former, "staff", "archived");

    for (const caller of [owner, manager]) {
      const roster = await caller.authenticated.query(
        api.companies.queries.listCompanyWorkspaceMembers,
        { companyId },
      );

      expect(roster).toEqual([
        { displayName: "Former Member", role: "staff", status: "archived" },
        { displayName: "Nadia Staff", role: "staff", status: "active" },
        { displayName: "Sara Manager", role: "manager", status: "active" },
        { displayName: "Yassin Owner", role: "owner", status: "active" },
        { displayName: "Youssef Sales", role: "sales", status: "active" },
      ]);
      for (const member of roster) {
        expect(Object.keys(member).sort()).toEqual([
          "displayName",
          "role",
          "status",
        ]);
      }

      const serialized = JSON.stringify(roster);
      expect(serialized).not.toContain("authSubject");
      expect(serialized).not.toContain("countryUserId");
      expect(serialized).not.toContain("@private.test");
      expect(serialized).not.toContain("permission");
      expect(serialized).not.toContain("roleAssignment");
      expect(serialized).not.toContain("claim");
      expect(serialized).not.toContain("verification");
      expect(serialized).not.toContain("lead");
    }
  });

  it("denies Sales and Staff callers", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "team-role-denials");
    const sales = await createUser(t, "sales-denied@test.ma", "Sales Denied");
    const staff = await createUser(t, "staff-denied@test.ma", "Staff Denied");
    await addMember(t, companyId, sales, "sales");
    await addMember(t, companyId, staff, "staff");

    for (const caller of [sales, staff]) {
      await expect(
        caller.authenticated.query(
          api.companies.queries.listCompanyWorkspaceMembers,
          { companyId },
        ),
      ).rejects.toThrow("active owner or manager");
    }
  });

  it("denies inactive, archived, and removed owner/manager callers", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "team-inactive-denials");
    const inactiveOwner = await createUser(
      t,
      "inactive-owner@test.ma",
      "Inactive Owner",
    );
    const archivedManager = await createUser(
      t,
      "archived-manager@test.ma",
      "Archived Manager",
    );
    const removedOwner = await createUser(
      t,
      "removed-owner@test.ma",
      "Removed Owner",
    );
    await addMember(t, companyId, inactiveOwner, "owner");
    await addMember(t, companyId, archivedManager, "manager", "archived");
    await t.run((ctx) =>
      ctx.db.patch("countryUsers", inactiveOwner.countryUser._id, {
        status: "suspended",
      }),
    );

    for (const caller of [inactiveOwner, archivedManager, removedOwner]) {
      await expect(
        caller.authenticated.query(
          api.companies.queries.listCompanyWorkspaceMembers,
          { companyId },
        ),
      ).rejects.toThrow();
    }
  });

  it("keeps other Companies isolated in authorization and results", async () => {
    const t = createConvexTest(schema);
    const companyA = await createCompany(t, "team-company-a");
    const companyB = await createCompany(t, "team-company-b");
    const ownerA = await createUser(t, "owner-a@test.ma", "Owner A");
    const ownerB = await createUser(t, "owner-b@test.ma", "Owner B");
    const staffA = await createUser(t, "staff-a@test.ma", "Staff A");
    const staffB = await createUser(t, "staff-b@test.ma", "Staff B");
    await addMember(t, companyA, ownerA, "owner");
    await addMember(t, companyA, staffA, "staff");
    await addMember(t, companyB, ownerB, "owner");
    await addMember(t, companyB, staffB, "staff");

    await expect(
      ownerB.authenticated.query(
        api.companies.queries.listCompanyWorkspaceMembers,
        { companyId: companyA },
      ),
    ).rejects.toThrow("active owner or manager");

    const rosterA = await ownerA.authenticated.query(
      api.companies.queries.listCompanyWorkspaceMembers,
      { companyId: companyA },
    );
    expect(rosterA.map((member) => member.displayName)).toEqual([
      "Owner A",
      "Staff A",
    ]);
    expect(JSON.stringify(rosterA)).not.toContain("Owner B");
    expect(JSON.stringify(rosterA)).not.toContain("Staff B");
  });

  it("denies Admin-only identity and allows an owner who is also Admin only through membership", async () => {
    const t = createConvexTest(schema);
    const companyId = await createCompany(t, "team-admin-boundary");
    const admin = await createUser(t, "admin@test.ma", "Admin Owner");
    await makeAdmin(t, admin.countryUser._id);

    await expect(
      admin.authenticated.query(
        api.companies.queries.listCompanyWorkspaceMembers,
        { companyId },
      ),
    ).rejects.toThrow("active owner or manager");

    const membershipId = await addMember(t, companyId, admin, "owner");
    await expect(
      admin.authenticated.query(
        api.companies.queries.listCompanyWorkspaceMembers,
        { companyId },
      ),
    ).resolves.toEqual([
      { displayName: "Admin Owner", role: "owner", status: "active" },
    ]);

    await t.run((ctx) => ctx.db.delete("companyMembers", membershipId));
    await expect(
      admin.authenticated.query(
        api.companies.queries.listCompanyWorkspaceMembers,
        { companyId },
      ),
    ).rejects.toThrow("active owner or manager");
  });
});
