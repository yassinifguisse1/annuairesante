/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey, RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) =>
    ctx.db.insert("users", { email, name: email.split("@")[0] }),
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

async function assignRole(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
  roleKey: RoleKey,
) {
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

async function assignPermission(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
  permissionKey: PermissionKey,
) {
  await t.run(async (ctx) => {
    const permission = await ctx.db
      .query("permissions")
      .withIndex("by_key", (index) => index.eq("key", permissionKey))
      .unique();
    if (permission === null) {
      throw new Error(`Missing permission ${permissionKey}`);
    }
    await ctx.db.insert("permissionAssignments", {
      countryUserId,
      permissionId: permission._id,
      grantedBy: countryUserId,
      createdAt: Date.now(),
    });
  });
}

async function resolveDestination(
  user: Awaited<ReturnType<typeof createUser>>,
  requestedReturnTo: string | null,
  locale: "fr" | "ar" | "en" = "en",
) {
  return user.authenticated.query(
    api.workspace.queries.resolveAuthorizedPostLoginDestination,
    { locale, requestedReturnTo },
  );
}

describe("authorized post-login destination", () => {
  it("sends a Company owner leftover Professional path to the workspace fallback", async () => {
    const t = createConvexTest(schema);
    const companyOwner = await createUser(t, "company-owner@example.ma");
    const professionalOwner = await createUser(
      t,
      "professional-owner@example.ma",
    );
    await companyOwner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Test Company", slug: "test-company" },
    );
    await professionalOwner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      {
        displayName: "Dr Unclaimed Claims Test",
        slug: "dr-unclaimed-claims-test",
      },
    );

    await expect(
      resolveDestination(
        professionalOwner,
        "/en/espace/entreprise/test-company",
      ),
    ).resolves.toEqual({ destination: "/en/espace" });
    await expect(
      resolveDestination(
        companyOwner,
        "/en/espace/professionnel/dr-unclaimed-claims-test",
      ),
    ).resolves.toEqual({ destination: "/en/espace" });
  });

  it("allows a Professional owner to return to their own workspace only", async () => {
    const t = createConvexTest(schema);
    const owner = await createUser(t, "own-pro@example.ma");
    const other = await createUser(t, "other-pro@example.ma");
    await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      {
        displayName: "Dr Unclaimed Claims Test",
        slug: "dr-unclaimed-claims-test",
      },
    );
    await other.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Other", slug: "dr-other" },
    );

    await expect(
      resolveDestination(
        owner,
        "/en/espace/professionnel/dr-unclaimed-claims-test",
      ),
    ).resolves.toEqual({
      destination: "/en/espace/professionnel/dr-unclaimed-claims-test",
    });
    await expect(
      resolveDestination(owner, "/en/espace/professionnel/dr-other"),
    ).resolves.toEqual({ destination: "/en/espace" });
    await expect(
      resolveDestination(
        owner,
        "/fr/espace/professionnel/dr-unclaimed-claims-test",
      ),
    ).resolves.toEqual({
      destination: "/fr/espace/professionnel/dr-unclaimed-claims-test",
    });
  });

  it("allows a Company owner to return to their own workspace only", async () => {
    const t = createConvexTest(schema);
    const owner = await createUser(t, "own-co@example.ma");
    const other = await createUser(t, "other-co@example.ma");
    await owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Test Company", slug: "test-company" },
    );
    await other.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Other Company", slug: "other-company" },
    );

    await expect(
      resolveDestination(owner, "/en/espace/entreprise/test-company"),
    ).resolves.toEqual({
      destination: "/en/espace/entreprise/test-company",
    });
    await expect(
      resolveDestination(owner, "/en/espace/entreprise/other-company"),
    ).resolves.toEqual({ destination: "/en/espace" });
    await expect(
      resolveDestination(owner, "/ar/espace/entreprise/test-company"),
    ).resolves.toEqual({
      destination: "/ar/espace/entreprise/test-company",
    });
  });

  it("does not treat inactive or staff membership as an authorized destination", async () => {
    const t = createConvexTest(schema);
    const staff = await createUser(t, "staff@example.ma");
    const companyId = await t.run((ctx) =>
      ctx.db.insert("companies", {
        slug: "staff-company",
        displayName: "Staff Company",
        profileStatus: "draft",
        verificationStatus: "unverified",
        updatedAt: Date.now(),
      }),
    );
    await t.run((ctx) =>
      ctx.db.insert("companyMembers", {
        companyId,
        countryUserId: staff.countryUser._id,
        role: "staff",
        status: "active",
        updatedAt: Date.now(),
      }),
    );

    await expect(
      resolveDestination(staff, "/en/espace/entreprise/staff-company"),
    ).resolves.toEqual({ destination: "/en/espace" });
    await expect(
      resolveDestination(staff, "/en/espace/compte?company=staff-company&section=equipment"),
    ).resolves.toEqual({ destination: "/en/espace" });
  });

  it("allows Sales to return to its Company CRM and requires membership for private Company destinations", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const owner = await createUser(t, "team-redirect-owner@example.ma");
    const sales = await createUser(t, "team-redirect-sales@example.ma");
    const admin = await createUser(t, "team-redirect-admin@example.ma");
    await assignPermission(t, admin.countryUser._id, "companies.manage");
    const { companyId } = await owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Redirect Clinic", slug: "redirect-clinic" },
    );
    const salesMembershipId = await t.run((ctx) => ctx.db.insert("companyMembers", {
      companyId, countryUserId: sales.countryUser._id, role: "sales",
      status: "active", updatedAt: Date.now(),
    }));

    const teamPath = "/en/espace/entreprise/redirect-clinic/members";
    const crmPath = "/en/espace/entreprise/redirect-clinic/leads?view=pipeline";
    const fallback = { destination: "/en/espace" };
    await expect(resolveDestination(sales, crmPath)).resolves.toEqual({ destination: crmPath });
    await expect(resolveDestination(sales, teamPath)).resolves.toEqual(fallback);
    await expect(resolveDestination(owner, teamPath)).resolves.toEqual({ destination: teamPath });
    for (const path of [teamPath, crmPath]) {
      await expect(resolveDestination(admin, path)).resolves.toEqual({ destination: "/en/espace/admin" });
    }
    await t.run((ctx) => ctx.db.patch("companyMembers", salesMembershipId, { status: "suspended" }));
    await expect(resolveDestination(sales, crmPath)).resolves.toEqual(fallback);
  });

  it("checks provider settings destinations against the selected listing and capability", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const member = await createUser(t, "provider-settings-owner@example.ma");
    const reviewer = await createUser(t, "provider-settings-reviewer@example.ma");
    const manager = await createUser(t, "provider-settings-manager@example.ma");
    await member.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Atlas Clinic", slug: "atlas-clinic" },
    );
    await member.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Atlas Practitioner", slug: "atlas-practitioner" },
    );
    await assignPermission(t, reviewer.countryUser._id, "companies.publish");
    await assignPermission(t, manager.countryUser._id, "companies.manage");

    const companyPath = "/fr/espace/compte?company=atlas-clinic&section=equipment";
    const professionalPath = "/en/espace/compte?professional=atlas-practitioner&section=profession";
    await expect(resolveDestination(member, companyPath)).resolves.toEqual({ destination: companyPath });
    await expect(resolveDestination(member, professionalPath)).resolves.toEqual({ destination: professionalPath });
    await expect(resolveDestination(manager, companyPath)).resolves.toEqual({ destination: "/en/espace/admin" });
    await expect(resolveDestination(manager, professionalPath)).resolves.toEqual({ destination: "/en/espace/admin" });
    await expect(resolveDestination(reviewer, companyPath)).resolves.toEqual({ destination: "/en/espace/admin" });
  });

  it("allows authorized Admin verification deep links and rejects others", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const admin = await createUser(t, "admin@example.ma");
    const visitor = await createUser(t, "visitor@example.ma");
    await assignRole(t, admin.countryUser._id, "country_admin");

    await expect(
      resolveDestination(admin, "/en/espace/admin/verification"),
    ).resolves.toEqual({ destination: "/en/espace/admin/verification" });
    await expect(
      resolveDestination(visitor, "/en/espace/admin/verification"),
    ).resolves.toEqual({ destination: "/en/espace" });
  });

  it("uses the Admin fallback for an administrator without provider activities", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const admin = await createUser(t, "admin-only@example.ma");
    await assignRole(t, admin.countryUser._id, "country_admin");

    await expect(resolveDestination(admin, null)).resolves.toEqual({
      destination: "/en/espace/admin",
    });
    await expect(
      resolveDestination(admin, "https://evil.example"),
    ).resolves.toEqual({ destination: "/en/espace/admin" });
  });

  it("keeps administrators inside the Administrative Workspace, including legacy mixed accounts", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const mixed = await createUser(t, "mixed@example.ma");
    await mixed.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Mixed", slug: "dr-mixed" },
    );
    await assignRole(t, mixed.countryUser._id, "country_admin");

    for (const [requested, destination] of [
      [null, "/ar/espace/admin"],
      ["/fr/espace", "/fr/espace/admin"],
      ["/fr/espace/onboarding", "/fr/espace/admin"],
      ["/fr/espace/revendications", "/fr/espace/admin"],
      ["/fr/espace/compte", "/fr/espace/admin/compte"],
      ["/fr/espace/compte?professional=dr-mixed&section=profession", "/ar/espace/admin"],
      ["/en/espace/professionnel/dr-mixed", "/ar/espace/admin"],
      ["/en/espace/professionnel/dr-mixed/leads", "/ar/espace/admin"],
      ["/en/professionnel/dr-mixed", "/en/professionnel/dr-mixed"],
    ] as const) {
      await expect(resolveDestination(mixed, requested, "ar")).resolves.toEqual({ destination });
    }
    await expect(
      mixed.authenticated.query(api.workspace.queries.getMyProviderActivities, {}),
    ).resolves.toEqual([]);
  });

  it("preserves safe public returnTo and rejects open redirects", async () => {
    const t = createConvexTest(schema);
    const visitor = await createUser(t, "public@example.ma");

    await expect(
      resolveDestination(visitor, "/en/professionnel/dr-unclaimed-claims-test"),
    ).resolves.toEqual({
      destination: "/en/professionnel/dr-unclaimed-claims-test",
    });
    await expect(
      resolveDestination(visitor, "/fr/espace/onboarding"),
    ).resolves.toEqual({ destination: "/fr/espace/onboarding" });
    await expect(
      resolveDestination(visitor, "/en/espace/revendications"),
    ).resolves.toEqual({ destination: "/en/espace/revendications" });
    await expect(
      resolveDestination(visitor, "https://evil.example"),
    ).resolves.toEqual({ destination: "/en/espace" });
    await expect(resolveDestination(visitor, "//evil.example")).resolves.toEqual(
      { destination: "/en/espace" },
    );
    await expect(
      resolveDestination(visitor, "/en/%2e%2e/evil"),
    ).resolves.toEqual({ destination: "/en/espace" });
  });

  it("does not leak a missing Professional through an unauthorized destination", async () => {
    const t = createConvexTest(schema);
    const visitor = await createUser(t, "ghost@example.ma");
    const missing = await resolveDestination(
      visitor,
      "/en/espace/professionnel/does-not-exist",
    );
    const foreign = await createUser(t, "foreign-pro@example.ma");
    await foreign.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Foreign", slug: "dr-foreign-private" },
    );
    const unauthorized = await resolveDestination(
      visitor,
      "/en/espace/professionnel/dr-foreign-private",
    );

    expect(missing).toEqual({ destination: "/en/espace" });
    expect(unauthorized).toEqual({ destination: "/en/espace" });
  });

  it("requires claims.manage for the Claims Admin deep link", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reviewer = await createUser(t, "claims-admin@example.ma");
    const portalOnly = await createUser(t, "portal-only@example.ma");
    await assignPermission(t, reviewer.countryUser._id, "claims.manage");
    await assignPermission(
      t,
      portalOnly.countryUser._id,
      "admin.providers.review",
    );

    await expect(
      resolveDestination(reviewer, "/en/espace/admin/revendications"),
    ).resolves.toEqual({
      destination: "/en/espace/admin/revendications",
    });
    await expect(
      resolveDestination(portalOnly, "/en/espace/admin/revendications"),
    ).resolves.toEqual({ destination: "/en/espace/admin" });
  });

  it("requires companies.publish for a Company publication detail deep link", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const publisher = await createUser(t, "company-publisher@example.ma");
    const manager = await createUser(t, "company-manager@example.ma");
    await assignPermission(t, publisher.countryUser._id, "companies.publish");
    await assignPermission(t, manager.countryUser._id, "companies.manage");
    const destination = "/ar/espace/admin/entreprises/clinic-atlas";

    await expect(resolveDestination(publisher, destination, "ar")).resolves.toEqual({ destination });
    await expect(resolveDestination(manager, destination, "ar")).resolves.toEqual({ destination: "/ar/espace/admin" });
  });

  it.each([
    ["leads", "admin.leads.review"],
    ["geographie", "geography.manage"],
    ["taxonomies", "taxonomy.manage"],
  ] as const)("requires the dedicated permission for the %s Admin deep link", async (section, permission) => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const moduleAdmin = await createUser(t, "module-admin@example.ma");
    const unrelatedAdmin = await createUser(t, "unrelated-admin@example.ma");
    await assignPermission(t, moduleAdmin.countryUser._id, permission);
    await assignPermission(t, unrelatedAdmin.countryUser._id, "admin.providers.review");
    const destination = `/ar/espace/admin/${section}`;

    await expect(resolveDestination(moduleAdmin, destination, "ar")).resolves.toEqual({ destination });
    await expect(resolveDestination(unrelatedAdmin, destination, "ar")).resolves.toEqual({ destination: "/ar/espace/admin" });
  });
});
