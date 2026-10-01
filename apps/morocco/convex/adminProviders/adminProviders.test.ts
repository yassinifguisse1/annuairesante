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
  const issuer = "https://admin-providers.test";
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

async function seedRole(t: TestBackend, email: string, role: RoleKey) {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const user = await createUser(t, email);
  await assignRole(t, user.countryUser._id, role);
  return user;
}

async function insertProfessional(
  t: TestBackend,
  fields: {
    slug: string;
    displayName: string;
    profileStatus?: "draft" | "pending_review" | "published" | "suspended" | "archived";
    verificationStatus?: "unverified" | "identity_verified" | "professional_verified";
  },
) {
  return await t.run(async (ctx) =>
    ctx.db.insert("professionals", {
      slug: fields.slug,
      displayName: fields.displayName,
      profileStatus: fields.profileStatus ?? "draft",
      verificationStatus: fields.verificationStatus ?? "unverified",
      updatedAt: Date.now(),
    }),
  );
}

async function insertCompany(
  t: TestBackend,
  fields: {
    slug: string;
    displayName: string;
    profileStatus?: "draft" | "pending_review" | "published" | "suspended" | "archived";
    verificationStatus?: "unverified" | "identity_verified" | "company_verified";
  },
) {
  return await t.run(async (ctx) =>
    ctx.db.insert("companies", {
      slug: fields.slug,
      displayName: fields.displayName,
      profileStatus: fields.profileStatus ?? "draft",
      verificationStatus: fields.verificationStatus ?? "unverified",
      updatedAt: Date.now(),
    }),
  );
}

const INVENTORY_KEYS = [
  "id",
  "slug",
  "displayName",
  "profileStatus",
  "verificationStatus",
  "profession",
  "primaryCity",
  "servicesCount",
  "contactChannels",
  "createdAt",
  "updatedAt",
  "isPubliclyListed",
] as const;

describe("Admin Provider Management authorization", () => {
  it("lets Platform Owner and inventory readers list both Provider types and read detail", async () => {
    const t = createConvexTest(schema);
    const owner = await seedRole(t, "owner@providers.test", "platform_owner");
    await insertProfessional(t, {
      slug: "qa-nurse-step-9",
      displayName: "QA Nurse Step 9",
      profileStatus: "published",
    });
    await insertCompany(t, {
      slug: "qa-medical-public-step-9",
      displayName: "QA Medical Public Step 9",
      profileStatus: "published",
      verificationStatus: "company_verified",
    });

    const professionals = await owner.authenticated.query(
      api.adminProviders.queries.listAdminProfessionals,
      { paginationOpts: PAGE },
    );
    const companies = await owner.authenticated.query(
      api.adminProviders.queries.listAdminCompanies,
      { paginationOpts: PAGE },
    );
    expect(professionals.page.map((row) => row.slug)).toContain("qa-nurse-step-9");
    expect(companies.page.map((row) => row.slug)).toContain("qa-medical-public-step-9");
    await expect(
      owner.authenticated.query(api.adminProviders.queries.getAdminProfessionalBySlug, {
        slug: "qa-nurse-step-9",
      }),
    ).resolves.toMatchObject({ slug: "qa-nurse-step-9", profileStatus: "published" });
    await expect(
      owner.authenticated.query(api.adminProviders.queries.getAdminCompanyBySlug, {
        slug: "qa-medical-public-step-9",
      }),
    ).resolves.toMatchObject({ slug: "qa-medical-public-step-9" });
  });

  it("denies Admin without inventory read, Provider members, visitors, and anonymous callers", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const claimsOnly = await createUser(t, "claims@providers.test");
    await assignRole(t, claimsOnly.countryUser._id, "country_staff");
    await grantPermission(t, claimsOnly.countryUser._id, "claims.manage");
    const visitor = await createUser(t, "visitor@providers.test");
    const owner = await seedRole(t, "provider-owner@providers.test", "country_staff");
    const owned = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { slug: "owned-pro", displayName: "Owned Professional" },
    );
    const company = await owner.authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { slug: "owned-co", displayName: "Owned Company" },
    );
    const sales = await createUser(t, "sales@providers.test");
    await t.run(async (ctx) => {
      await ctx.db.insert("companyMembers", {
        companyId: company.companyId,
        countryUserId: sales.countryUser._id,
        role: "sales",
        status: "active",
        updatedAt: Date.now(),
      });
    });

    const manager = await createUser(t, "manager@providers.test");
    await t.run(async (ctx) => {
      await ctx.db.insert("professionalMembers", {
        professionalId: owned.professionalId,
        countryUserId: manager.countryUser._id,
        role: "manager",
        status: "active",
        updatedAt: Date.now(),
      });
    });

    for (const caller of [claimsOnly, visitor, owner, sales, manager]) {
      await expect(
        caller.authenticated.query(api.adminProviders.queries.listAdminProfessionals, {
          paginationOpts: PAGE,
        }),
      ).rejects.toThrow(/permission|FORBIDDEN/i);
      await expect(
        caller.authenticated.query(api.adminProviders.queries.listAdminCompanies, {
          paginationOpts: PAGE,
        }),
      ).rejects.toThrow(/permission|FORBIDDEN/i);
    }
    await expect(
      t.query(api.adminProviders.queries.listAdminProfessionals, { paginationOpts: PAGE }),
    ).rejects.toThrow();
    expect(owned.professionalId).toBeTruthy();
  });

  it("does not let inventory read grant publish, CRM, or Verification evidence", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reader = await createUser(t, "reader@providers.test");
    await assignRole(t, reader.countryUser._id, "country_staff");
    await grantPermission(t, reader.countryUser._id, "admin.providers.review");
    const professionalId = await insertProfessional(t, {
      slug: "crm-pro",
      displayName: "CRM Professional",
      profileStatus: "published",
    });
    await expect(
      reader.authenticated.mutation(api.professionals.mutations.publishProfessional, {
        professionalId,
      }),
    ).rejects.toThrow(/permission|FORBIDDEN/i);
    await expect(
      reader.authenticated.query(api.leads.queries.listProfessionalLeads, {
        professionalId,
        locale: "en",
        paginationOpts: PAGE,
      }),
    ).rejects.toThrow();
    await expect(
      reader.authenticated.query(
        api.verification.queries.listProfessionalVerificationsAdmin,
        { paginationOpts: PAGE },
      ),
    ).rejects.toThrow(/permission|FORBIDDEN/i);
  });
});

describe("Admin Professional inventory", () => {
  it("lists every lifecycle, filters with AND semantics, paginates, and allow-lists DTO keys", async () => {
    const t = createConvexTest(schema);
    const admin = await seedRole(t, "pro-admin@providers.test", "country_admin");
    const professionId = await admin.authenticated.mutation(
      api.taxonomies.mutations.createProfession,
      {
        key: "nurse",
        slug: "nurse",
        nameFr: "Infirmier",
        nameAr: "ممرض",
        nameEn: "Nurse",
        status: "active",
      },
    );
    const published = await insertProfessional(t, {
      slug: "qa-nurse-step-9",
      displayName: "QA Nurse Step 9",
      profileStatus: "published",
      verificationStatus: "unverified",
    });
    const draft = await insertProfessional(t, {
      slug: "draft-nurse",
      displayName: "Draft Nurse",
      profileStatus: "draft",
    });
    const pending = await insertProfessional(t, {
      slug: "pending-nurse",
      displayName: "Pending Nurse",
      profileStatus: "pending_review",
    });
    await insertProfessional(t, {
      slug: "suspended-nurse",
      displayName: "Suspended Nurse",
      profileStatus: "suspended",
    });
    await insertProfessional(t, {
      slug: "archived-nurse",
      displayName: "Archived Nurse",
      profileStatus: "archived",
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("professionalProfessions", {
        professionalId: published,
        professionId,
        isPrimary: true,
        status: "active",
        updatedAt: Date.now(),
      });
    });

    const all = await admin.authenticated.query(api.adminProviders.queries.listAdminProfessionals, {
      paginationOpts: PAGE,
    });
    expect(all.page.map((row) => row.slug).sort()).toEqual([
      "archived-nurse",
      "draft-nurse",
      "pending-nurse",
      "qa-nurse-step-9",
      "suspended-nurse",
    ]);
    expect(Object.keys(all.page[0] ?? {}).sort()).toEqual([...INVENTORY_KEYS].sort());
    expect(JSON.stringify(all.page)).not.toMatch(/authSubject|countryUser|membership|contactName|follow-up/i);

    const publishedOnly = await admin.authenticated.query(
      api.adminProviders.queries.listAdminProfessionals,
      { profileStatus: "published", paginationOpts: PAGE },
    );
    expect(publishedOnly.page.map((row) => row.slug)).toEqual(["qa-nurse-step-9"]);
    const draftOnly = await admin.authenticated.query(
      api.adminProviders.queries.listAdminProfessionals,
      { profileStatus: "draft", paginationOpts: PAGE },
    );
    expect(draftOnly.page.map((row) => row.slug)).toEqual(["draft-nurse"]);
    expect(draft).toBeTruthy();
    expect(pending).toBeTruthy();
    const andFilter = await admin.authenticated.query(
      api.adminProviders.queries.listAdminProfessionals,
      {
        profileStatus: "published",
        verificationStatus: "unverified",
        professionSlug: "nurse",
        paginationOpts: PAGE,
      },
    );
    expect(andFilter.page.map((row) => row.slug)).toEqual(["qa-nurse-step-9"]);
    expect(andFilter.page[0]?.profession?.slug).toBe("nurse");

    const searched = await admin.authenticated.query(
      api.adminProviders.queries.listAdminProfessionals,
      { search: "QA Nurse", paginationOpts: PAGE },
    );
    expect(searched.page.map((row) => row.slug)).toEqual(["qa-nurse-step-9"]);
    const verifiedFilter = await admin.authenticated.query(
      api.adminProviders.queries.listAdminProfessionals,
      { verificationStatus: "unverified", profileStatus: "published", paginationOpts: PAGE },
    );
    expect(verifiedFilter.page.map((row) => row.slug)).toEqual(["qa-nurse-step-9"]);

    const first = await admin.authenticated.query(api.adminProviders.queries.listAdminProfessionals, {
      paginationOpts: { cursor: null, numItems: 2 },
    });
    const second = await admin.authenticated.query(api.adminProviders.queries.listAdminProfessionals, {
      paginationOpts: { cursor: first.continueCursor, numItems: 2 },
    });
    const slugs = [...first.page, ...second.page].map((row) => row.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(4);

    await expect(
      admin.authenticated.query(api.adminProviders.queries.listAdminProfessionals, {
        paginationOpts: { cursor: null, numItems: 25 },
      }),
    ).rejects.toThrow("INVALID_PAGINATION");
  });
});

describe("Admin Company inventory and detail", () => {
  it("lists draft and published Companies, filters by category/status, and keeps a privacy allowlist", async () => {
    const t = createConvexTest(schema);
    const admin = await seedRole(t, "co-admin@providers.test", "country_admin");
    const categoryId = await admin.authenticated.mutation(
      api.taxonomies.mutations.createCompanyCategory,
      {
        key: "medical-equipment",
        slug: "medical-equipment",
        nameFr: "Matériel médical",
        nameAr: "معدات طبية",
        nameEn: "Medical Equipment",
        status: "active",
      },
    );
    const published = await insertCompany(t, {
      slug: "qa-medical-public-step-9",
      displayName: "QA Medical Public Step 9",
      profileStatus: "published",
      verificationStatus: "company_verified",
    });
    await insertCompany(t, {
      slug: "company-3",
      displayName: "company)3",
      profileStatus: "draft",
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("companyCategoryLinks", {
        companyId: published,
        companyCategoryId: categoryId,
        isPrimary: true,
        status: "active",
        updatedAt: Date.now(),
      });
    });

    const all = await admin.authenticated.query(api.adminProviders.queries.listAdminCompanies, {
      paginationOpts: PAGE,
    });
    expect(all.page.map((row) => row.slug).sort()).toEqual([
      "company-3",
      "qa-medical-public-step-9",
    ]);
    const serialized = JSON.stringify(all.page);
    expect(serialized).not.toMatch(/authSubject|countryUserId|membership|leadNotes|evidence/i);

    const filtered = await admin.authenticated.query(
      api.adminProviders.queries.listAdminCompanies,
      {
        profileStatus: "published",
        verificationStatus: "company_verified",
        categorySlug: "medical-equipment",
        paginationOpts: PAGE,
      },
    );
    expect(filtered.page.map((row) => row.slug)).toEqual(["qa-medical-public-step-9"]);

    const detail = await admin.authenticated.query(
      api.adminProviders.queries.getAdminCompanyBySlug,
      { slug: "qa-medical-public-step-9" },
    );
    expect(detail?.categories[0]?.slug).toBe("medical-equipment");
    expect(detail).not.toHaveProperty("members");
    expect(JSON.stringify(detail)).not.toMatch(/contactName|followUp|authSubject/);

    const first = await admin.authenticated.query(api.adminProviders.queries.listAdminCompanies, {
      paginationOpts: { cursor: null, numItems: 1 },
    });
    const second = await admin.authenticated.query(api.adminProviders.queries.listAdminCompanies, {
      paginationOpts: { cursor: first.continueCursor, numItems: 1 },
    });
    expect([...first.page, ...second.page].map((row) => row.slug).sort()).toEqual([
      "company-3",
      "qa-medical-public-step-9",
    ]);
  });
});

describe("Admin Professional detail privacy", () => {
  it("returns directory facts without CRM, memberships, auth IDs, or evidence", async () => {
    const t = createConvexTest(schema);
    const admin = await seedRole(t, "detail@providers.test", "country_admin");
    await insertProfessional(t, {
      slug: "qa-nurse-step-9",
      displayName: "QA Nurse Step 9",
      profileStatus: "published",
    });
    const detail = await admin.authenticated.query(
      api.adminProviders.queries.getAdminProfessionalBySlug,
      { slug: "qa-nurse-step-9" },
    );
    expect(detail?.displayName).toBe("QA Nurse Step 9");
    expect(detail).not.toHaveProperty("authSubject");
    expect(detail).not.toHaveProperty("members");
    expect(detail).not.toHaveProperty("notes");
    expect(JSON.stringify(detail)).not.toMatch(/countryUserId|evidenceStorage|leadId/);
    expect(detail).toMatchObject({
      services: [],
      locations: [],
      serviceAreas: [],
      contacts: [],
      affiliations: [],
    });
  });
});
