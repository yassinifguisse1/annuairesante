/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey, RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
const PAGE = { cursor: null, numItems: 12 };

async function createUser(t: TestBackend, email: string) {
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", { email, name: email.split("@")[0] }),
  );
  const issuer = "https://admin-leads.test";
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
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    if (role === null) throw new Error("missing role");
    await ctx.db.insert("roleAssignments", {
      roleId: role._id,
      countryUserId,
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
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    if (permission === null) throw new Error("missing permission");
    await ctx.db.insert("permissionAssignments", {
      permissionId: permission._id,
      countryUserId,
      grantedBy: countryUserId,
      createdAt: Date.now(),
    });
  });
}

async function seedUserWithRole(t: TestBackend, email: string, role: RoleKey) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const user = await createUser(t, email);
  await assignRole(t, user.countryUser._id, role);
  return user;
}

async function createProviders(t: TestBackend) {
  return await t.run(async (ctx) => {
    const now = Date.now();
    const professionalId = await ctx.db.insert("professionals", {
      slug: "admin-safe-doctor",
      displayName: "Dr Admin Safe",
      profileStatus: "published",
      verificationStatus: "unverified",
      publishedAt: now,
      updatedAt: now,
    });
    const companyId = await ctx.db.insert("companies", {
      slug: "admin-safe-company",
      displayName: "Admin Safe Company",
      profileStatus: "published",
      verificationStatus: "unverified",
      publishedAt: now,
      updatedAt: now,
    });
    return { professionalId, companyId };
  });
}

async function insertLeads(t: TestBackend) {
  const providers = await createProviders(t);
  const requester = await createUser(t, "requester-secret@example.ma");
  const ids = await t.run(async (ctx) => {
    const professionalLeadId = await ctx.db.insert("leads", {
      targetType: "professional",
      professionalId: providers.professionalId,
      requesterCountryUserId: requester.countryUser._id,
      contactName: "Private Person One",
      contactEmail: "private-one@example.ma",
      contactPhone: "+212600000001",
      message: "PRIVATE PROFESSIONAL MESSAGE",
      source: "professional_profile",
      status: "new",
      createdAt: 100,
      updatedAt: 101,
    });
    const companyLeadId = await ctx.db.insert("leads", {
      targetType: "company",
      companyId: providers.companyId,
      contactName: "Private Person Two",
      contactEmail: "private-two@example.ma",
      message: "PRIVATE COMPANY MESSAGE",
      source: "company_directory",
      status: "qualified",
      createdAt: 200,
      updatedAt: 201,
    });
    await ctx.db.insert("leadNotes", {
      targetType: "company",
      companyId: providers.companyId,
      leadId: companyLeadId,
      content: "PRIVATE ADMIN-INVISIBLE NOTE",
      createdByCountryUserId: requester.countryUser._id,
      createdAt: 202,
      updatedAt: 202,
    });
    return { professionalLeadId, companyLeadId };
  });
  return { ...providers, ...ids, requester };
}

describe("Admin Lead oversight authorization", () => {
  it("allows Platform Owner and Country Admin through normalized role permissions", async () => {
    for (const role of ["platform_owner", "country_admin"] as const) {
      const t = createConvexTest(schema);
      const admin = await seedUserWithRole(t, `${role}@example.ma`, role);
      await insertLeads(t);
      await expect(
        admin.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, {
          paginationOpts: PAGE,
        }),
      ).resolves.toMatchObject({ page: expect.any(Array) });
    }
  });

  it("keeps bare Platform Admin, Country Staff, Provider member and anonymous callers denied", async () => {
    for (const role of ["platform_admin", "country_staff"] as const) {
      const t = createConvexTest(schema);
      const user = await seedUserWithRole(t, `${role}@example.ma`, role);
      await expect(
        user.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, {
          paginationOpts: PAGE,
        }),
      ).rejects.toThrow("permission");
    }
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const providerUser = await createUser(t, "provider-only@example.ma");
    const { professionalId } = await createProviders(t);
    await t.run((ctx) =>
      ctx.db.insert("professionalMembers", {
        professionalId,
        countryUserId: providerUser.countryUser._id,
        role: "owner",
        status: "active",
        updatedAt: Date.now(),
      }),
    );
    await expect(
      providerUser.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, {
        paginationOpts: PAGE,
      }),
    ).rejects.toThrow("permission");
    await expect(
      t.query(api.leads.adminQueries.listAdminLeadOversight, { paginationOpts: PAGE }),
    ).rejects.toThrow("Authentication is required");
  });

  it("denies Country Admin when the exact permission is absent from effective grants", async () => {
    const t = createConvexTest(schema);
    const admin = await seedUserWithRole(t, "country-admin-no-grant@example.ma", "country_admin");
    await t.run(async (ctx) => {
      const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", "country_admin")).unique();
      const permission = await ctx.db.query("permissions").withIndex("by_key", (q) => q.eq("key", "admin.leads.review")).unique();
      if (role === null || permission === null) throw new Error("missing authorization seed");
      const grant = await ctx.db.query("rolePermissions").withIndex("by_role_and_permission", (q) => q.eq("roleId", role._id).eq("permissionId", permission._id)).unique();
      if (grant !== null) await ctx.db.delete("rolePermissions", grant._id);
    });
    await expect(
      admin.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, { paginationOpts: PAGE }),
    ).rejects.toThrow("permission");
  });

  it("denies an unrelated authenticated Visitor", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const visitor = await createUser(t, "visitor@example.ma");
    await expect(
      visitor.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, { paginationOpts: PAGE }),
    ).rejects.toThrow("permission");
  });

  it("supports an explicit direct grant without a broad role", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reviewer = await createUser(t, "narrow-reviewer@example.ma");
    await grantPermission(t, reviewer.countryUser._id, "admin.leads.review");
    const access = await reviewer.authenticated.query(
      api.leads.adminQueries.getAdminLeadOversightAccess,
      {},
    );
    expect(access.displayName).toBe("narrow-reviewer");
  });

  it("does not give a reviewer Provider CRM mutations, assignment, Notes or Follow-ups", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reviewer = await createUser(t, "readonly-reviewer@example.ma");
    await grantPermission(t, reviewer.countryUser._id, "admin.leads.review");
    const fixture = await insertLeads(t);
    await expect(
      reviewer.authenticated.mutation(api.leads.mutations.updateProfessionalLeadStatus, {
        professionalId: fixture.professionalId,
        leadId: fixture.professionalLeadId,
        newStatus: "contacted",
        expectedUpdatedAt: 101,
      }),
    ).rejects.toThrow();
    await expect(
      reviewer.authenticated.mutation(api.leads.mutations.updateCompanyLeadStatus, {
        companyId: fixture.companyId,
        leadId: fixture.companyLeadId,
        newStatus: "contacted",
        expectedUpdatedAt: 201,
      }),
    ).rejects.toThrow();
    await expect(
      reviewer.authenticated.mutation(api.leads.assignmentMutations.setCompanyLeadAssignment, {
        companyId: fixture.companyId,
        leadId: fixture.companyLeadId,
        assigneeCompanyMemberId: null,
        expectedUpdatedAt: null,
      }),
    ).rejects.toThrow();
    await expect(
      reviewer.authenticated.query(api.leads.crmQueries.listProfessionalLeadNotes, {
        professionalId: fixture.professionalId,
        leadId: fixture.professionalLeadId,
        paginationOpts: PAGE,
      }),
    ).rejects.toThrow();
    await expect(
      reviewer.authenticated.query(api.leads.crmQueries.listCompanyLeadFollowUps, {
        companyId: fixture.companyId,
        leadId: fixture.companyLeadId,
        paginationOpts: PAGE,
      }),
    ).rejects.toThrow();
  });

  it("keeps permission and Provider membership as independent dual capabilities", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const user = await createUser(t, "dual@example.ma");
    await grantPermission(t, user.countryUser._id, "admin.leads.review");
    const fixture = await insertLeads(t);
    await t.run((ctx) =>
      ctx.db.insert("professionalMembers", {
        professionalId: fixture.professionalId,
        countryUserId: user.countryUser._id,
        role: "owner",
        status: "active",
        updatedAt: Date.now(),
      }),
    );
    await expect(
      user.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, { paginationOpts: PAGE }),
    ).resolves.toMatchObject({ page: expect.any(Array) });
    await expect(
      user.authenticated.query(api.leads.queries.getProfessionalLead, {
        professionalId: fixture.professionalId,
        leadId: fixture.professionalLeadId,
        locale: "en",
      }),
    ).resolves.toMatchObject({ id: fixture.professionalLeadId });
    await expect(
      user.authenticated.query(api.leads.queries.getCompanyLead, {
        companyId: fixture.companyId,
        leadId: fixture.companyLeadId,
        locale: "en",
      }),
    ).rejects.toThrow();
  });
});

describe("Admin Lead oversight privacy, filters and pagination", () => {
  async function setup() {
    const t = createConvexTest(schema);
    const admin = await seedUserWithRole(t, "admin@example.ma", "country_admin");
    const fixture = await insertLeads(t);
    return { t, admin, fixture };
  }

  it("returns the exact narrow DTO and only contact-presence booleans", async () => {
    const { admin } = await setup();
    const result = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { paginationOpts: PAGE },
    );
    expect(Object.keys(result.page[0]!).sort()).toEqual([
      "assignmentState", "contactChannels", "createdAt", "id", "provider",
      "requesterType", "source", "status", "targetType", "updatedAt",
    ]);
    expect(Object.keys(result.page[0]!.provider).sort()).toEqual(["displayName", "slug"]);
    expect(Object.keys(result.page[0]!.contactChannels).sort()).toEqual(["hasEmail", "hasPhone"]);
    expect(result.page.find((row) => row.targetType === "professional")).toMatchObject({
      requesterType: "authenticated",
      contactChannels: { hasEmail: true, hasPhone: true },
      assignmentState: "not_applicable",
    });
  });

  it("never serializes PII, messages, CRM notes or requester identifiers", async () => {
    const { t, admin, fixture } = await setup();
    await t.run(async (ctx) => {
      await ctx.db.insert("leadRateLimits", { key: "PRIVATE-ANTI-ABUSE-KEY", windowStart: 1, count: 1 });
      await ctx.db.insert("leadSubmissionTokens", { token: "PRIVATE-SUBMISSION-TOKEN", leadId: fixture.companyLeadId, createdAt: 1 });
    });
    const result = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { paginationOpts: PAGE },
    );
    const serialized = JSON.stringify(result);
    for (const secret of [
      "Private Person One", "private-one@example.ma", "+212600000001",
      "PRIVATE PROFESSIONAL MESSAGE", "PRIVATE COMPANY MESSAGE",
      "PRIVATE ADMIN-INVISIBLE NOTE", fixture.requester.countryUser._id,
      "PRIVATE-ANTI-ABUSE-KEY", "PRIVATE-SUBMISSION-TOKEN",
    ]) expect(serialized).not.toContain(secret);
    for (const forbiddenKey of ["contactName", "contactEmail", "contactPhone", "message", "notes", "followUps", "assignee"])
      expect(serialized).not.toContain(`\"${forbiddenKey}\"`);
  });

  it("combines target and status filters with AND semantics", async () => {
    const { admin } = await setup();
    const professional = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { targetType: "professional", paginationOpts: PAGE },
    );
    expect(professional.page).toHaveLength(1);
    expect(professional.page[0]?.targetType).toBe("professional");
    const qualified = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { status: "qualified", paginationOpts: PAGE },
    );
    expect(qualified.page).toHaveLength(1);
    expect(qualified.page[0]?.status).toBe("qualified");
    const both = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { targetType: "professional", status: "qualified", paginationOpts: PAGE },
    );
    expect(both.page).toHaveLength(0);
  });

  it("reports Company assignment presence without assignee identity", async () => {
    const { t, admin, fixture } = await setup();
    const membershipId = await t.run((ctx) =>
      ctx.db.insert("companyMembers", {
        companyId: fixture.companyId,
        countryUserId: fixture.requester.countryUser._id,
        role: "sales",
        status: "active",
        updatedAt: 202,
      }),
    );
    await t.run((ctx) =>
      ctx.db.insert("companyLeadAssignments", {
        companyId: fixture.companyId,
        leadId: fixture.companyLeadId,
        assigneeCompanyMemberId: membershipId,
        assignedByCountryUserId: fixture.requester.countryUser._id,
        leadStatus: "qualified",
        leadCreatedAt: 200,
        createdAt: 203,
        updatedAt: 203,
      }),
    );
    const result = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { targetType: "company", paginationOpts: PAGE },
    );
    expect(result.page[0]?.assignmentState).toBe("assigned");
    expect(JSON.stringify(result)).not.toContain(membershipId);
  });

  it("paginates newest-first without duplication and rejects oversized pages", async () => {
    const { t, admin, fixture } = await setup();
    await t.run(async (ctx) => {
      for (let index = 0; index < 25; index += 1) {
        await ctx.db.insert("leads", {
          targetType: "professional",
          professionalId: fixture.professionalId,
          contactName: `Private ${index}`,
          message: "private",
          source: "other",
          status: "new",
          createdAt: 1_000 + index,
          updatedAt: 1_000 + index,
        });
      }
    });
    const first = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { paginationOpts: { cursor: null, numItems: 12 } },
    );
    const second = await admin.authenticated.query(
      api.leads.adminQueries.listAdminLeadOversight,
      { paginationOpts: { cursor: first.continueCursor, numItems: 12 } },
    );
    expect(first.page).toHaveLength(12);
    expect(new Set([...first.page, ...second.page].map((row) => row.id)).size).toBe(24);
    expect(first.page[0]!.createdAt).toBeGreaterThan(first.page.at(-1)!.createdAt);
    await expect(
      admin.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, {
        paginationOpts: { cursor: null, numItems: 25 },
      }),
    ).rejects.toThrow("between 1 and 24");
  });
});
