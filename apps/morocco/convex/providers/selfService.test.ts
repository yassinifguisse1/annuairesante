/// <reference types="vite/client" />

import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type Authenticated = Awaited<
  ReturnType<typeof createAuthenticatedCountryUser>
>["authenticated"];

afterEach(() => vi.unstubAllEnvs());

async function createAuthenticatedCountryUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) =>
    ctx.db.insert("users", { email, name: email.split("@")[0] }),
  );
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: authUserId + "|test-session",
    tokenIdentifier: issuer + "|" + authUserId + "|test-session",
  });
  const countryUser = await authenticated.mutation(
    api.users.mutations.ensureCurrentUser,
    {},
  );
  return {
    authenticated,
    authSubject: issuer + "|" + authUserId,
    countryUser,
  };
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
    if (role === null) throw new Error("Missing role " + roleKey);
    await ctx.db.insert("roleAssignments", {
      countryUserId,
      roleId: role._id,
      createdAt: Date.now(),
    });
  });
}

async function createCountryAdmin(t: TestBackend, suffix: string) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const admin = await createAuthenticatedCountryUser(
    t,
    "self-admin-" + suffix + "@example.ma",
  );
  await assignRole(t, admin.countryUser._id, "country_admin");
  return admin;
}

async function createHierarchy(admin: Authenticated, prefix: string) {
  const regionId = await admin.mutation(api.geography.mutations.createRegion, {
    nameFr: "Région " + prefix,
    nameAr: "جهة " + prefix,
    nameEn: "Region " + prefix,
    slug: prefix + "-region",
    status: "active",
  });
  const provincePrefectureId = await admin.mutation(
    api.geography.mutations.createProvincePrefecture,
    {
      regionId,
      type: "prefecture",
      nameFr: "Préfecture " + prefix,
      nameAr: "عمالة " + prefix,
      nameEn: "Prefecture " + prefix,
      slug: prefix + "-prefecture",
      status: "active",
    },
  );
  const cityId = await admin.mutation(api.geography.mutations.createCity, {
    regionId,
    provincePrefectureId,
    nameFr: "Ville " + prefix,
    nameAr: "مدينة " + prefix,
    nameEn: "City " + prefix,
    slug: prefix + "-city",
    status: "active",
  });
  return { regionId, provincePrefectureId, cityId };
}

async function roleKeysFor(t: TestBackend, countryUserId: Id<"countryUsers">) {
  return await t.run(async (ctx) => {
    const assignments = await ctx.db
      .query("roleAssignments")
      .withIndex("by_user", (index) => index.eq("countryUserId", countryUserId))
      .collect();
    const roles = await Promise.all(
      assignments.map((assignment) => ctx.db.get("roles", assignment.roleId)),
    );
    return roles.flatMap((role) => (role === null ? [] : [role.key]));
  });
}

async function permissionKeysFor(
  t: TestBackend,
  countryUserId: Id<"countryUsers">,
) {
  return await t.run(async (ctx) => {
    const assignments = await ctx.db
      .query("permissionAssignments")
      .withIndex("by_user", (index) => index.eq("countryUserId", countryUserId))
      .collect();
    const permissions = await Promise.all(
      assignments.map((assignment) =>
        ctx.db.get("permissions", assignment.permissionId),
      ),
    );
    return permissions.flatMap((permission) =>
      permission === null ? [] : [permission.key],
    );
  });
}

describe("Provider self-service onboarding", () => {
  it("lets an authenticated user create a Professional draft and owner membership atomically", async () => {
    const t = createConvexTest(schema);
    const user = await createAuthenticatedCountryUser(t, "ahmed@example.ma");

    const created = await user.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Ahmed Benali", slug: "ahmed-benali" },
    );

    expect(created).toMatchObject({
      slug: "ahmed-benali",
      displayName: "Dr Ahmed Benali",
      profileStatus: "draft",
      membershipRole: "owner",
    });

    const professional = await t.run((ctx) =>
      ctx.db.get("professionals", created.professionalId),
    );
    expect(professional?.profileStatus).toBe("draft");
    expect(professional?.verificationStatus).toBe("unverified");

    const memberships = await t.run((ctx) =>
      ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", created.professionalId),
        )
        .collect(),
    );
    expect(memberships).toHaveLength(1);
    expect(memberships[0]).toMatchObject({
      countryUserId: user.countryUser._id,
      role: "owner",
      status: "active",
    });
    expect(await roleKeysFor(t, user.countryUser._id)).toEqual([]);
  });

  it("lets an authenticated user create a Company draft and owner membership atomically", async () => {
    const t = createConvexTest(schema);
    const user = await createAuthenticatedCountryUser(t, "atlas@example.ma");

    const created = await user.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Atlas Médical", slug: "atlas-medical" },
    );

    expect(created).toMatchObject({
      slug: "atlas-medical",
      profileStatus: "draft",
      membershipRole: "owner",
    });
    const company = await t.run((ctx) =>
      ctx.db.get("companies", created.companyId),
    );
    expect(company?.verificationStatus).toBe("unverified");
    expect(await roleKeysFor(t, user.countryUser._id)).toEqual([]);
  });

  it("rejects anonymous self-creation", async () => {
    const t = createConvexTest(schema);
    await expect(
      t.mutation(api.professionals.selfService.createMyProfessionalProfile, {
        displayName: "Dr Ahmed",
        slug: "ahmed",
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.companies.selfService.createMyCompanyProfile, {
        displayName: "Atlas",
        slug: "atlas",
      }),
    ).rejects.toThrow();
  });

  it("does not accept another countryUser as owner", async () => {
    const t = createConvexTest(schema);
    const user = await createAuthenticatedCountryUser(t, "owner@example.ma");
    const created = await user.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Owner", slug: "owner-profile" },
    );
    const memberships = await t.run((ctx) =>
      ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", created.professionalId),
        )
        .collect(),
    );
    expect(memberships[0]?.countryUserId).toBe(user.countryUser._id);
  });

  it("suggests a deterministic slug alternative on duplicate", async () => {
    const t = createConvexTest(schema);
    const first = await createAuthenticatedCountryUser(t, "one@example.ma");
    const second = await createAuthenticatedCountryUser(t, "two@example.ma");
    await first.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Atlas Médical", slug: "atlas-medical" },
    );
    await expect(
      second.authenticated.mutation(
        api.companies.selfService.createMyCompanyProfile,
        { displayName: "Atlas Médical", slug: "atlas-medical" },
      ),
    ).rejects.toMatchObject({
      data: {
        code: "DUPLICATE_COMPANY_SLUG",
        suggestion: "atlas-medical-2",
      },
    });
  });

  it("returns only the current user's activities, including mixed Professional and Company memberships", async () => {
    const t = createConvexTest(schema);
    const user = await createAuthenticatedCountryUser(t, "multi@example.ma");
    const other = await createAuthenticatedCountryUser(t, "other@example.ma");

    await expect(
      user.authenticated.query(
        api.workspace.queries.getMyProviderActivities,
        {},
      ),
    ).resolves.toEqual([]);

    await user.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Amina", slug: "amina" },
    );
    await user.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Atlas", slug: "atlas" },
    );
    await user.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Nour", slug: "nour" },
    );
    await other.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Secret", slug: "secret-co" },
    );

    const mine = await user.authenticated.query(
      api.workspace.queries.getMyProviderActivities,
      {},
    );
    const otherActivities = await other.authenticated.query(
      api.workspace.queries.getMyProviderActivities,
      {},
    );

    expect(mine.map((row) => row.slug).sort()).toEqual([
      "amina",
      "atlas",
      "nour",
    ]);
    expect(mine.some((row) => row.type === "professional")).toBe(true);
    expect(mine.filter((row) => row.type === "company")).toHaveLength(2);
    expect(otherActivities.map((row) => row.slug)).toEqual(["secret-co"]);
    expect(await roleKeysFor(t, user.countryUser._id)).toEqual([]);
  });
});

describe("Provider review lifecycle", () => {
  it("lets an owner submit and withdraw a Professional without publishing or verifying", async () => {
    const t = createConvexTest(schema);
    const user = await createAuthenticatedCountryUser(t, "review@example.ma");
    const created = await user.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Review", slug: "dr-review" },
    );

    await user.authenticated.mutation(
      api.professionals.selfService.submitMyProfessionalForReview,
      { professionalId: created.professionalId },
    );
    const pending = await t.run((ctx) =>
      ctx.db.get("professionals", created.professionalId),
    );
    expect(pending?.profileStatus).toBe("pending_review");
    expect(pending?.verificationStatus).toBe("unverified");

    await user.authenticated.mutation(
      api.professionals.selfService.withdrawMyProfessionalFromReview,
      { professionalId: created.professionalId },
    );
    const draft = await t.run((ctx) =>
      ctx.db.get("professionals", created.professionalId),
    );
    expect(draft?.profileStatus).toBe("draft");

    await expect(
      user.authenticated.mutation(
        api.professionals.mutations.publishProfessional,
        { professionalId: created.professionalId },
      ),
    ).rejects.toThrow();
  });

  it("lets a manager submit a Company and rejects a non-member", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "mgr");
    const owner = await createAuthenticatedCountryUser(
      t,
      "co-owner@example.ma",
    );
    const manager = await createAuthenticatedCountryUser(
      t,
      "co-manager@example.ma",
    );
    const stranger = await createAuthenticatedCountryUser(
      t,
      "stranger@example.ma",
    );

    const companyId = await owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Clinic", slug: "clinic-mgr" },
    );
    await admin.authenticated.mutation(
      api.companies.mutations.assignCompanyMember,
      {
        companyId: companyId.companyId,
        countryUserId: manager.countryUser._id,
        role: "manager",
      },
    );

    await manager.authenticated.mutation(
      api.companies.selfService.submitMyCompanyForReview,
      { companyId: companyId.companyId },
    );
    await expect(
      stranger.authenticated.mutation(
        api.companies.selfService.submitMyCompanyForReview,
        { companyId: companyId.companyId },
      ),
    ).rejects.toThrow();
    await expect(
      owner.authenticated.mutation(api.companies.mutations.publishCompany, {
        companyId: companyId.companyId,
      }),
    ).rejects.toThrow();
  });
});

describe("Safe provider locations and branches", () => {
  it("lets a Professional member create a new linked Physical Location without geography.manage", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "loc");
    const user = await createAuthenticatedCountryUser(t, "physio@example.ma");
    const geo = await createHierarchy(admin.authenticated, "loc");
    const created = await user.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Physio", slug: "physio-loc" },
    );

    const assignmentId = await user.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalLocation,
      {
        professionalId: created.professionalId,
        regionId: geo.regionId,
        provincePrefectureId: geo.provincePrefectureId,
        cityId: geo.cityId,
        addressLine1: "12 Rue des Cliniques",
        isPrimary: true,
      },
    );
    expect(assignmentId).toBeTruthy();
    expect(await permissionKeysFor(t, user.countryUser._id)).not.toContain(
      "geography.manage",
    );

    const other = await createAuthenticatedCountryUser(
      t,
      "other-loc@example.ma",
    );
    await expect(
      other.authenticated.mutation(
        api.professionals.selfService.createMyProfessionalLocation,
        {
          professionalId: created.professionalId,
          regionId: geo.regionId,
          provincePrefectureId: geo.provincePrefectureId,
          cityId: geo.cityId,
          addressLine1: "Hijack",
        },
      ),
    ).rejects.toThrow();

    await expect(
      user.authenticated.mutation(
        api.professionals.coverage.linkProfessionalLocation,
        {
          professionalId: created.professionalId,
          locationId: geo.cityId as unknown as Id<"locations">,
        },
      ),
    ).rejects.toThrow();
  });

  it("rejects an invalid geography hierarchy for a Professional location", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "badgeo");
    const user = await createAuthenticatedCountryUser(t, "badgeo@example.ma");
    const casablanca = await createHierarchy(admin.authenticated, "casa");
    const rabat = await createHierarchy(admin.authenticated, "rabat");
    const created = await user.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Geo", slug: "geo-bad" },
    );

    await expect(
      user.authenticated.mutation(
        api.professionals.selfService.createMyProfessionalLocation,
        {
          professionalId: created.professionalId,
          regionId: casablanca.regionId,
          provincePrefectureId: rabat.provincePrefectureId,
          cityId: casablanca.cityId,
          addressLine1: "Mismatch",
        },
      ),
    ).rejects.toThrow();
  });

  it("lets a Company member create a Branch with a new Location and rejects cross-company Branch writes", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "br");
    const owner = await createAuthenticatedCountryUser(t, "branch@example.ma");
    const other = await createAuthenticatedCountryUser(
      t,
      "other-br@example.ma",
    );
    const geo = await createHierarchy(admin.authenticated, "br");
    const mine = await owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Mine", slug: "mine-br" },
    );
    const theirs = await other.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Theirs", slug: "theirs-br" },
    );

    const branchId = await owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyBranch,
      {
        companyId: mine.companyId,
        regionId: geo.regionId,
        provincePrefectureId: geo.provincePrefectureId,
        cityId: geo.cityId,
        addressLine1: "Agence Maarif",
        isPublic: true,
        isPrimary: true,
      },
    );
    expect(branchId).toBeTruthy();
    expect(await permissionKeysFor(t, owner.countryUser._id)).not.toContain(
      "geography.manage",
    );

    await expect(
      other.authenticated.mutation(
        api.companies.selfService.createMyCompanyBranch,
        {
          companyId: mine.companyId,
          regionId: geo.regionId,
          provincePrefectureId: geo.provincePrefectureId,
          cityId: geo.cityId,
          addressLine1: "Stolen",
          isPublic: true,
        },
      ),
    ).rejects.toThrow();

    await expect(
      other.authenticated.mutation(
        api.companies.selfService.updateMyCompanyBranch,
        {
          companyId: mine.companyId,
          branchId,
          isPublic: false,
        },
      ),
    ).rejects.toThrow();

    await expect(
      owner.authenticated.mutation(
        api.companies.selfService.updateMyCompanyBranch,
        {
          companyId: theirs.companyId,
          branchId,
          isPublic: false,
        },
      ),
    ).rejects.toThrow();
  });

  it("hides another user's workspace by slug", async () => {
    const t = createConvexTest(schema);
    const owner = await createAuthenticatedCountryUser(t, "slug-a@example.ma");
    const other = await createAuthenticatedCountryUser(t, "slug-b@example.ma");
    await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Private", slug: "private-pro" },
    );
    await owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Private Co", slug: "private-co" },
    );

    await expect(
      other.authenticated.query(
        api.professionals.selfService.getProfessionalWorkspaceBySlug,
        { slug: "private-pro" },
      ),
    ).resolves.toBeNull();
    await expect(
      other.authenticated.query(
        api.companies.selfService.getCompanyWorkspaceBySlug,
        { slug: "private-co" },
      ),
    ).resolves.toBeNull();
  });

  it("preserves an active Professional membership when the member also has admin access", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const owner = await createAuthenticatedCountryUser(
      t,
      "qa-nurse-owner@example.ma",
    );
    const created = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "QA Nurse Step 9", slug: "qa-nurse-step-9" },
    );
    await assignRole(t, owner.countryUser._id, "country_admin");

    const workspace = await owner.authenticated.query(
      api.professionals.selfService.getProfessionalWorkspaceBySlug,
      { slug: created.slug },
    );

    expect(workspace).not.toBeNull();
    expect(workspace?.membershipRole).toBe("owner");
  });
});
