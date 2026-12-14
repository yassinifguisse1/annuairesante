import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
const administration = api.leads.adminQueries;
const day = 86_400_000;
const filters = { fromAt: 0, toAt: 4 * day };
const listArgs = { filters, locale: "en", paginationOpts: { cursor: null, numItems: 10 } } as const;

async function createAccount(t: TestBackend, name: string, grant?: PermissionKey) {
  const user = await t.run((ctx) => ctx.db.insert("users", { name, email: `${name}@example.test` }));
  const issuer = "https://admin-leads.test";
  const authenticated = t.withIdentity({ issuer, subject: `${user}|session` });
  const countryUser = await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  if (grant !== undefined) {
    await t.run(async (ctx) => {
      const permission = await ctx.db.query("permissions").withIndex("by_key", (q) => q.eq("key", grant)).unique();
      if (!permission) throw new Error("Missing permission " + grant);
      await ctx.db.insert("permissionAssignments", {
        permissionId: permission._id,
        countryUserId: countryUser._id,
        grantedBy: countryUser._id,
        createdAt: 1,
      });
    });
  }
  return { authenticated, countryUser };
}

async function seedLeadFixtures(t: TestBackend, requesterCountryUserId: Id<"countryUsers">) {
  return await t.run(async (ctx) => {
    const professionalId = await ctx.db.insert("professionals", {
      slug: "care-doctor",
      displayName: "Care Doctor",
      profileStatus: "published",
      verificationStatus: "unverified",
      updatedAt: 1,
    });
    const companyId = await ctx.db.insert("companies", {
      slug: "care-company",
      displayName: "Care Company",
      profileStatus: "published",
      verificationStatus: "unverified",
      updatedAt: 1,
    });
    const regionId = await ctx.db.insert("regions", {
      nameFr: "Côte",
      nameAr: "الساحل",
      slug: "cote",
      status: "active",
      updatedAt: 1,
    });
    const provincePrefectureId = await ctx.db.insert("provincesPrefectures", {
      regionId,
      nameFr: "Province",
      nameAr: "الإقليم",
      slug: "province",
      type: "province",
      status: "active",
      updatedAt: 1,
    });
    const cityId = await ctx.db.insert("cities", {
      regionId,
      provincePrefectureId,
      nameFr: "Ville côtière",
      nameAr: "مدينة ساحلية",
      nameEn: "Coastal City",
      slug: "ville-cotiere",
      status: "inactive",
      updatedAt: 1,
    });
    const otherCity = await ctx.db.insert("cities", {
      regionId,
      provincePrefectureId,
      nameFr: "Autre ville",
      nameAr: "مدينة أخرى",
      nameEn: "Another city",
      slug: "autre-ville",
      status: "active",
      updatedAt: 1,
    });
    const sensitive = {
      contactName: "Secret Customer",
      contactEmail: "private-customer@example.test",
      contactEmailNormalized: "private-customer@example.test",
      contactPhone: "+212600000009",
      message: "Private enquiry text",
      sourcePath: "/en/recherche?data=private-context",
      requesterCountryUserId,
    };
    const professionalLeadId = await ctx.db.insert("leads", {
      ...sensitive, targetType: "professional", professionalId, cityId,
      status: "won", source: "professional_profile", createdAt: 10, updatedAt: 30,
    });
    const noCityProfessionalLeadId = await ctx.db.insert("leads", {
      ...sensitive, targetType: "professional", professionalId,
      status: "new", source: "professional_profile", createdAt: 25, updatedAt: 25,
    });
    const companyLeadId = await ctx.db.insert("leads", {
      ...sensitive, targetType: "company", companyId, cityId,
      status: "lost", source: "company_profile", createdAt: 20, updatedAt: 20,
    });
    await ctx.db.insert("leads", {
      ...sensitive, targetType: "company", companyId, cityId: otherCity,
      status: "new", source: "company_profile", createdAt: 2 * day + 5, updatedAt: 2 * day + 5,
    });
    await ctx.db.insert("leadNotes", {
      leadId: professionalLeadId, body: "Private note text",
      authorCountryUserId: requesterCountryUserId, authorDisplayName: "Private Staff",
      createdAt: 26, updatedAt: 26, revision: 0,
    });
    await ctx.db.insert("leadFollowUps", {
      leadId: professionalLeadId, dueDate: "2030-01-01", dueAt: 1_893_456_000_000,
      title: "Private follow-up title", description: "Private follow-up description",
      completedAt: null, revision: 0,
    });
    await ctx.db.insert("leadStatusEvents", {
      leadId: professionalLeadId, previousStatus: "contacted", status: "won",
      actorCountryUserId: requesterCountryUserId, actorDisplayName: "Private Staff", createdAt: 30,
    });
    await ctx.db.insert("leadStatusEvents", {
      targetType: "professional", professionalId, leadId: professionalLeadId,
      fromStatus: "new", toStatus: "contacted", actorCountryUserId: requesterCountryUserId, createdAt: 12,
    });
    return { professionalId, companyId, cityId, professionalLeadId, noCityProfessionalLeadId, companyLeadId };
  });
}

describe("Admin Lead Oversight", () => {
  it("requires its dedicated grant for every entry point and grants no Provider CRM access", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const provider = await createAccount(t, "provider", "crm.leads.read");
    const reviewer = await createAccount(t, "oversight", "admin.leads.review");
    const { professionalId, professionalLeadId } = await seedLeadFixtures(t, provider.countryUser._id);
    await t.run((ctx) => ctx.db.insert("professionalMembers", {
      professionalId, countryUserId: provider.countryUser._id,
      role: "owner", status: "active", updatedAt: 1,
    }));

    for (const caller of [t, provider.authenticated]) {
      await expect(caller.query(administration.getAdminLeadOversightAccess, {})).rejects.toThrow();
      await expect(caller.query(administration.listAdminLeadOversight, listArgs)).rejects.toThrow();
      await expect(caller.query(administration.getAdminLeadOversightStats, { filters, observedAt: 2 * day })).rejects.toThrow();
      await expect(caller.query(administration.getAdminLeadOversightDetail, { leadId: professionalLeadId, locale: "en" })).rejects.toThrow();
      await expect(caller.query(administration.searchAdminLeadProviders, { term: "Care" })).rejects.toThrow();
      await expect(caller.query(administration.searchAdminLeadCities, { term: "Coast", locale: "en" })).rejects.toThrow();
    }
    await expect(reviewer.authenticated.query(administration.getAdminLeadOversightAccess, {})).resolves.toBeNull();
    await expect(reviewer.authenticated.query(api.leads.queries.getProfessionalLead, {
      professionalId, leadId: professionalLeadId, locale: "en",
    })).rejects.toThrow();
    await expect(reviewer.authenticated.mutation(api.leads.mutations.updateLeadStatus, {
      provider: { kind: "professional", id: professionalId }, leadId: professionalLeadId,
      status: "lost", expectedStatus: "won",
    })).rejects.toThrow();
    await t.run((ctx) => ctx.db.patch("countryUsers", reviewer.countryUser._id, { status: "suspended" }));
    await expect(reviewer.authenticated.query(administration.getAdminLeadOversightAccess, {})).rejects.toThrow();
  });

  it("returns only the oversight allowlist for rows, current and legacy status activity", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reviewer = await createAccount(t, "oversight", "admin.leads.review");
    const requester = await createAccount(t, "claimant");
    const { professionalId, cityId, professionalLeadId, companyLeadId } = await seedLeadFixtures(t, requester.countryUser._id);

    const detail = await reviewer.authenticated.query(administration.getAdminLeadOversightDetail, { leadId: professionalLeadId, locale: "en" });
    expect(detail).toEqual({
      lead: {
        id: professionalLeadId, targetType: "professional",
        provider: { provider: { kind: "professional", id: professionalId }, slug: "care-doctor", displayName: "Care Doctor" },
        city: { id: cityId, slug: "ville-cotiere", name: "Coastal City" },
        status: "won", source: "professional_profile", assignment: null, createdAt: 10, updatedAt: 30,
      },
      statusHistory: [
        { previousStatus: "contacted", status: "won", createdAt: 30 },
        { previousStatus: "new", status: "contacted", createdAt: 12 },
      ],
    });
    const { page } = await reviewer.authenticated.query(administration.listAdminLeadOversight, { ...listArgs, locale: "ar" });
    expect(page.find(({ id }) => id === companyLeadId)).toMatchObject({ targetType: "company", city: { name: "مدينة ساحلية" }, assignment: "unassigned" });
    const sensitive = JSON.stringify({ detail, page });
    for (const forbidden of [
      "contactName", "contactEmail", "contactPhone", "message", "sourcePath", "requesterCountryUserId",
      "actorDisplayName", "actorCountryUserId", "Private", "staff", "private", requester.countryUser._id,
    ]) {
      expect(sensitive).not.toContain(forbidden);
    }
  });

  it("matches combinations of provider, type, city, status and inclusive-start date across list pages and statistics", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reviewer = await createAccount(t, "oversight", "admin.leads.review");
    const { professionalId, cityId, professionalLeadId, companyLeadId } = await seedLeadFixtures(t, reviewer.countryUser._id);

    const dateAndCity = { fromAt: 10, toAt: 25, cityId };
    const firstPage = await reviewer.authenticated.query(administration.listAdminLeadOversight, {
      ...listArgs, filters: dateAndCity, paginationOpts: { cursor: null, numItems: 1 },
    });
    const secondPage = await reviewer.authenticated.query(administration.listAdminLeadOversight, {
      ...listArgs, filters: dateAndCity, paginationOpts: { cursor: firstPage.continueCursor, numItems: 1 },
    });
    expect(firstPage.page.map(({ id }) => id)).toEqual([companyLeadId]);
    expect(secondPage.page.map(({ id }) => id)).toEqual([professionalLeadId]);

    const specific = {
      ...dateAndCity, targetType: "professional", provider: { kind: "professional", id: professionalId }, status: "won",
    } as const;
    const { page } = await reviewer.authenticated.query(administration.listAdminLeadOversight, { ...listArgs, filters: specific });
    expect(page.map(({ id }) => id)).toEqual([professionalLeadId]);
    await expect(reviewer.authenticated.query(administration.getAdminLeadOversightStats, { filters: specific, observedAt: 3 * day }))
      .resolves.toMatchObject({ total: 1, unattended: 0, capped: false });
    await expect(reviewer.authenticated.query(administration.getAdminLeadOversightStats, { filters, observedAt: 3 * day }))
      .resolves.toMatchObject({
        total: 4, unattended: 1, capped: false,
        statuses: expect.arrayContaining([{ status: "new", count: 2 }, { status: "won", count: 1 }, { status: "lost", count: 1 }]),
        volumes: [{ month: 0, count: 4 }],
      });
    await expect(reviewer.authenticated.query(administration.getAdminLeadOversightStats, { filters: { ...specific, targetType: "company" }, observedAt: 3 * day })).rejects.toThrow();

    await expect(reviewer.authenticated.query(administration.searchAdminLeadProviders, { term: "Care", targetType: "professional" }))
      .resolves.toMatchObject([{ displayName: "Care Doctor", slug: "care-doctor" }]);
    await expect(reviewer.authenticated.query(administration.searchAdminLeadCities, { term: "Coastal", locale: "en" }))
      .resolves.toMatchObject([{ name: "Coastal City", id: cityId }]);
  });

  it("marks incomplete statistics and keeps older enquiries independently pageable", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reviewer = await createAccount(t, "oversight", "admin.leads.review");
    const { professionalId } = await seedLeadFixtures(t, reviewer.countryUser._id);
    await t.run(async (ctx) => {
      for (let index = 0; index < 2_001; index++) {
        await ctx.db.insert("leads", {
          targetType: "professional", professionalId, contactName: "Person", message: "Request",
          source: "professional_profile", status: "new",
          createdAt: 100 + index, updatedAt: 100 + index,
        });
      }
    });
    const result = await reviewer.authenticated.query(administration.getAdminLeadOversightStats, { filters, observedAt: 3 * day });
    expect(result).toMatchObject({ total: 2_000, capped: true, examined: 2_000 });
    const list = await reviewer.authenticated.query(administration.listAdminLeadOversight, {
      ...listArgs, filters: { ...filters, toAt: 25 },
    });
    expect(list.page.map(({ createdAt }) => createdAt)).toEqual([20, 10]);
  });
});
