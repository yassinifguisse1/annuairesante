/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { PermissionKey, RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { loadProfessionalPublicationRevision } from "../professionals/present";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type TestUser = Awaited<ReturnType<typeof createUser>>;

const page = { numItems: 12, cursor: null };
const sitemapPage = { numItems: 24, cursor: null };
const noCapabilities = { sale: false, rental: false, delivery: false, installation: false, maintenance: false };

async function professionalRevision(t: TestBackend, professionalId: Id<"professionals">) {
  return await t.run(async (ctx) => {
    const professional = await ctx.db.get("professionals", professionalId);
    if (professional === null) throw new Error("Missing Professional");
    return await loadProfessionalPublicationRevision(ctx, professional);
  });
}

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email, name: email.split("@")[0] }));
  const issuer = "https://test.convex.local";
  const authenticated = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
  });
  const countryUser = await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  return { authenticated, countryUser };
}

async function assignRole(t: TestBackend, countryUserId: Id<"countryUsers">, roleKey: RoleKey) {
  await t.run(async (ctx) => {
    const role = await ctx.db.query("roles").withIndex("by_key", (index) => index.eq("key", roleKey)).unique();
    if (role === null) throw new Error(`Missing role ${roleKey}`);
    await ctx.db.insert("roleAssignments", { countryUserId, roleId: role._id, createdAt: Date.now() });
  });
}

async function grantPermissions(t: TestBackend, countryUserId: Id<"countryUsers">, keys: PermissionKey[]) {
  await t.run(async (ctx) => {
    for (const key of keys) {
      const permission = await ctx.db.query("permissions").withIndex("by_key", (index) => index.eq("key", key)).unique();
      if (permission === null) throw new Error(`Missing permission ${key}`);
      await ctx.db.insert("permissionAssignments", { countryUserId, permissionId: permission._id, grantedBy: countryUserId, createdAt: Date.now() });
    }
  });
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
  const admin = await createUser(t, "listing-admin@example.ma");
  await assignRole(t, admin.countryUser._id, "country_admin");
  const visitor = await createUser(t, "visitor@example.ma");
  const provider = await createUser(t, "provider@example.ma");
  return { t, admin, visitor, provider };
}

async function compatibleProfessionAndSpecialty(t: TestBackend) {
  return await t.run(async (ctx) => {
    const link = await ctx.db
      .query("professionSpecialties")
      .filter((query) => query.eq(query.field("status"), "active"))
      .first();
    if (link === null) throw new Error("The taxonomy seed has no active profession specialty.");
    return { professionId: link.professionId, specialtyId: link.specialtyId };
  });
}

async function activeCompanyCategory(t: TestBackend) {
  return await t.run(async (ctx) => {
    const category = await ctx.db
      .query("companyCategories")
      .filter((query) => query.eq(query.field("status"), "active"))
      .first();
    if (category === null) throw new Error("The taxonomy seed has no active Company Category.");
    return category._id;
  });
}

async function createProfessional(admin: TestUser, slug: string) {
  return await admin.authenticated.mutation(api.professionals.mutations.createProfessional, {
    displayName: `Dr ${slug}`,
    slug,
  });
}

async function createCompany(admin: TestUser, slug: string) {
  return await admin.authenticated.mutation(api.companies.mutations.createCompany, {
    displayName: `Clinic ${slug}`,
    slug,
  });
}

async function publicProfessionalSurfaces(t: TestBackend, slug: string) {
  const [profile, cards, sitemap] = await Promise.all([
    t.query(api.professionals.queries.getPublishedProfessionalBySlug, { slug, locale: "fr" }),
    t.query(api.publicDirectory.queries.listPublishedProfessionalCards, { locale: "fr", paginationOpts: page }),
    t.query(api.publicDirectory.queries.listPublishedProfessionalSitemapEntries, { paginationOpts: sitemapPage }),
  ]);
  return {
    profile: profile !== null,
    directory: cards.page.some((card) => card.slug === slug),
    sitemap: sitemap.page.some((entry) => entry.slug === slug),
  };
}

async function publicCompanySurfaces(t: TestBackend, slug: string) {
  const [profile, cards, sitemap] = await Promise.all([
    t.query(api.companies.queries.getPublishedCompanyBySlug, { slug, locale: "fr" }),
    t.query(api.publicDirectory.queries.listPublishedCompanyCards, {
      locale: "fr",
      capabilities: noCapabilities,
      paginationOpts: page,
    }),
    t.query(api.publicDirectory.queries.listPublishedCompanySitemapEntries, { paginationOpts: sitemapPage }),
  ]);
  return {
    profile: profile !== null,
    directory: cards.page.some((card) => card.slug === slug),
    sitemap: sitemap.page.some((entry) => entry.slug === slug),
  };
}

const visible = { profile: true, directory: true, sitemap: true };
const hidden = { profile: false, directory: false, sitemap: false };

describe("administrator listing creation", () => {
  it("creates a draft Professional with zero members and a primary profession and specialty", async () => {
    const { t, admin } = await setup();
    const { professionId, specialtyId } = await compatibleProfessionAndSpecialty(t);
    const professionalId = await admin.authenticated.mutation(api.professionals.mutations.createProfessional, {
      displayName: "Dr Amina Admin",
      slug: "dr-amina-admin",
      primaryProfessionId: professionId,
      primarySpecialtyId: specialtyId,
    });

    const state = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      members: await ctx.db.query("professionalMembers")
        .withIndex("by_professional", (index) => index.eq("professionalId", professionalId)).collect(),
      professions: await ctx.db.query("professionalProfessions")
        .withIndex("by_professional", (index) => index.eq("professionalId", professionalId)).collect(),
      specialties: await ctx.db.query("professionalSpecialties")
        .withIndex("by_professional", (index) => index.eq("professionalId", professionalId)).collect(),
    }));
    expect(state.professional).toMatchObject({ profileStatus: "draft", verificationStatus: "unverified" });
    expect(state.members).toHaveLength(0);
    expect(state.professions).toMatchObject([{ professionId, isPrimary: true, status: "active" }]);
    expect(state.specialties).toMatchObject([{ professionId, specialtyId, isPrimary: true, status: "active" }]);
  });

  it("rejects a specialty without a profession, an incompatible pair, and callers without professionals.manage", async () => {
    const { t, admin, visitor } = await setup();
    const { professionId, specialtyId } = await compatibleProfessionAndSpecialty(t);
    await expect(admin.authenticated.mutation(api.professionals.mutations.createProfessional, {
      displayName: "Dr Orphan", slug: "dr-orphan", primarySpecialtyId: specialtyId,
    })).rejects.toThrow(/primary specialty requires a primary profession/);
    const incompatible = await t.run(async (ctx) => {
      const linked = new Set((await ctx.db.query("professionSpecialties")
        .withIndex("by_profession_and_specialty", (index) => index.eq("professionId", professionId)).collect())
        .map((row) => row.specialtyId));
      return (await ctx.db.query("specialties").collect()).find((row) => !linked.has(row._id))?._id;
    });
    if (incompatible) {
      await expect(admin.authenticated.mutation(api.professionals.mutations.createProfessional, {
        displayName: "Dr Mismatch", slug: "dr-mismatch", primaryProfessionId: professionId, primarySpecialtyId: incompatible,
      })).rejects.toThrow(/not compatible/);
    }
    await expect(visitor.authenticated.mutation(api.professionals.mutations.createProfessional, {
      displayName: "Dr Visitor", slug: "dr-visitor",
    })).rejects.toThrow(/permission/);
    expect(await t.run((ctx) => ctx.db.query("professionals").collect())).toHaveLength(0);
  });

  it("creates a draft Company with zero members and a primary category, and refuses non-admins", async () => {
    const { t, admin, visitor } = await setup();
    const companyCategoryId = await activeCompanyCategory(t);
    const companyId = await admin.authenticated.mutation(api.companies.mutations.createCompany, {
      displayName: "Clinique Admin", slug: "clinique-admin", primaryCompanyCategoryId: companyCategoryId,
    });
    const state = await t.run(async (ctx) => ({
      company: await ctx.db.get("companies", companyId),
      members: await ctx.db.query("companyMembers").withIndex("by_company", (index) => index.eq("companyId", companyId)).collect(),
      categories: await ctx.db.query("companyCategoryLinks").withIndex("by_company", (index) => index.eq("companyId", companyId)).collect(),
    }));
    expect(state.company).toMatchObject({ profileStatus: "draft", verificationStatus: "unverified" });
    expect(state.members).toHaveLength(0);
    expect(state.categories).toMatchObject([{ companyCategoryId, isPrimary: true, status: "active" }]);

    await expect(visitor.authenticated.mutation(api.companies.mutations.createCompany, {
      displayName: "Visitor Clinic", slug: "visitor-clinic", primaryCompanyCategoryId: companyCategoryId,
    })).rejects.toThrow(/permission/);
  });
});

describe("administrator editing of unclaimed listings", () => {
  it("lets professionals.manage edit a zero-member Professional through the provider mutations but not verification", async () => {
    const { t, admin, visitor } = await setup();
    const professionalId = await createProfessional(admin, "dr-unclaimed");
    const workspace = await admin.authenticated.query(api.professionals.selfService.getProfessionalWorkspaceBySlug, { slug: "dr-unclaimed" });
    expect(workspace?.membershipRole).toBeNull();

    await admin.authenticated.mutation(api.professionals.mutations.updateProfessionalProfile, {
      professionalId, headlineFr: "Médecin de famille", bioAr: "طبيب",
    });
    await admin.authenticated.mutation(api.professionals.contacts.addContactMethod, {
      professionalId, type: "phone", value: "+212600000000", isPrimary: true, isPublic: true,
    });
    const professional = await t.run((ctx) => ctx.db.get("professionals", professionalId));
    expect(professional).toMatchObject({ headlineFr: "Médecin de famille", bioAr: "طبيب", verificationStatus: "unverified" });

    await expect(visitor.authenticated.mutation(api.professionals.mutations.updateProfessionalProfile, {
      professionalId, headlineFr: "Intrus",
    })).rejects.toThrow(/permission/);
    expect(await visitor.authenticated.query(api.professionals.selfService.getProfessionalWorkspaceBySlug, { slug: "dr-unclaimed" })).toBeNull();
    // Verification Status has no administrative edit path in this workspace.
    expect(Object.keys(api.professionals.mutations)).not.toContain("setProfessionalVerificationStatus");
  });

  it("lets companies.manage edit a zero-member Company and refuses others", async () => {
    const { t, admin, visitor } = await setup();
    const companyId = await createCompany(admin, "clinic-unclaimed");
    expect((await admin.authenticated.query(api.companies.selfService.getCompanyWorkspaceBySlug, { slug: "clinic-unclaimed" }))?.membershipRole).toBeNull();
    await admin.authenticated.mutation(api.companies.mutations.updateCompanyProfile, { companyId, descriptionEn: "Imaging" });
    expect((await t.run((ctx) => ctx.db.get("companies", companyId)))?.descriptionEn).toBe("Imaging");
    await expect(visitor.authenticated.mutation(api.companies.mutations.updateCompanyProfile, { companyId, descriptionEn: "No" }))
      .rejects.toThrow(/permission/);
  });
});

describe("listing status changes", () => {
  it("records reasons and keeps suspended, unpublished, and archived Professionals off public pages, search, and the sitemap", async () => {
    const { t, admin } = await setup();
    const professionalId = await createProfessional(admin, "dr-status");
    const mutations = api.professionals.mutations;

    await admin.authenticated.mutation(mutations.publishProfessional, { professionalId, expectedRevision: await professionalRevision(t, professionalId) });
    expect(await publicProfessionalSurfaces(t, "dr-status")).toEqual(visible);

    await admin.authenticated.mutation(mutations.suspendProfessional, { professionalId, reason: "Signalement en cours" });
    expect(await publicProfessionalSurfaces(t, "dr-status")).toEqual(hidden);

    await expect(admin.authenticated.mutation(mutations.publishProfessional, { professionalId, expectedRevision: await professionalRevision(t, professionalId) }))
      .rejects.toThrow(/reason is required/);
    await admin.authenticated.mutation(mutations.publishProfessional, { professionalId, expectedRevision: await professionalRevision(t, professionalId), reason: "Vérifié" });
    expect(await publicProfessionalSurfaces(t, "dr-status")).toEqual(visible);

    await admin.authenticated.mutation(mutations.unpublishProfessional, { professionalId, reason: "Mise à jour demandée" });
    expect((await t.run((ctx) => ctx.db.get("professionals", professionalId)))?.profileStatus).toBe("draft");
    expect(await publicProfessionalSurfaces(t, "dr-status")).toEqual(hidden);

    await admin.authenticated.mutation(mutations.archiveProfessional, { professionalId, reason: "Doublon" });
    expect(await publicProfessionalSurfaces(t, "dr-status")).toEqual(hidden);
    await expect(admin.authenticated.mutation(mutations.publishProfessional, { professionalId, expectedRevision: await professionalRevision(t, professionalId), reason: "Retour" }))
      .rejects.toThrow(/Archived/);

    const history = await admin.authenticated.query(api.professionals.queries.listProfessionalHistoryAdmin, {
      professionalId, kind: "status", paginationOpts: page,
    });
    expect(history.page.map((row) => row.kind === "status" && [row.action, row.previousStatus, row.status, row.reason ?? null, row.name]))
      .toEqual([
        ["archived", "draft", "archived", "Doublon", "listing-admin"],
        ["unpublished", "published", "draft", "Mise à jour demandée", "listing-admin"],
        ["published", "suspended", "published", "Vérifié", "listing-admin"],
        ["suspended", "published", "suspended", "Signalement en cours", "listing-admin"],
        ["published", "draft", "published", null, "listing-admin"],
      ]);
  });

  it("requires a non-empty reason and professionals.publish for Professional status changes", async () => {
    const { t, admin, visitor } = await setup();
    const professionalId = await createProfessional(admin, "dr-guarded");
    const mutations = api.professionals.mutations;
    await expect(admin.authenticated.mutation(mutations.suspendProfessional, { professionalId, reason: "   " }))
      .rejects.toThrow(/reason is required/);
    await expect(admin.authenticated.mutation(mutations.unpublishProfessional, { professionalId, reason: "Brouillon" }))
      .rejects.toThrow(/Only a published Professional/);

    const editor = await createUser(t, "editor@example.ma");
    await grantPermissions(t, editor.countryUser._id, ["professionals.manage"]);
    for (const [name, args] of [
      ["publishProfessional", { professionalId, expectedRevision: "stale" }],
      ["suspendProfessional", { professionalId, reason: "x" }],
      ["archiveProfessional", { professionalId, reason: "x" }],
    ] as const) {
      await expect(editor.authenticated.mutation(mutations[name], args as never)).rejects.toThrow(/permission/);
      await expect(visitor.authenticated.mutation(mutations[name], args as never)).rejects.toThrow(/permission/);
    }
    await admin.authenticated.mutation(mutations.publishProfessional, { professionalId, expectedRevision: await professionalRevision(t, professionalId) });
    await expect(editor.authenticated.mutation(mutations.unpublishProfessional, { professionalId, reason: "x" }))
      .rejects.toThrow(/permission/);
    const events = await t.run((ctx) => ctx.db.query("professionalStatusEvents").collect());
    expect(events).toHaveLength(1);
  });

  it("records Company status reasons, hides non-published Companies, and refuses callers without companies.publish", async () => {
    const { t, admin, visitor } = await setup();
    const companyId = await createCompany(admin, "clinic-status");
    const mutations = api.companies.mutations;

    await admin.authenticated.mutation(mutations.publishCompany, { companyId });
    expect(await publicCompanySurfaces(t, "clinic-status")).toEqual(visible);
    await admin.authenticated.mutation(mutations.suspendCompany, { companyId, reason: "Plainte" });
    expect(await publicCompanySurfaces(t, "clinic-status")).toEqual(hidden);
    await expect(admin.authenticated.mutation(mutations.publishCompany, { companyId })).rejects.toThrow(/reason is required/);
    await admin.authenticated.mutation(mutations.publishCompany, { companyId, reason: "Résolu" });
    await admin.authenticated.mutation(mutations.unpublishCompany, { companyId, reason: "Travaux" });
    expect(await publicCompanySurfaces(t, "clinic-status")).toEqual(hidden);
    await admin.authenticated.mutation(mutations.archiveCompany, { companyId, reason: "Fermée" });
    expect(await publicCompanySurfaces(t, "clinic-status")).toEqual(hidden);

    const history = await admin.authenticated.query(api.companies.queries.listCompanyHistoryAdmin, {
      companyId, kind: "status", paginationOpts: page,
    });
    expect(history.page.map((row) => row.kind === "status" && row.action))
      .toEqual(["archived", "unpublished", "published", "suspended", "published"]);

    const second = await createCompany(admin, "clinic-guarded");
    await expect(admin.authenticated.mutation(mutations.suspendCompany, { companyId: second, reason: "" }))
      .rejects.toThrow(/reason is required/);
    for (const [name, args] of [
      ["publishCompany", { companyId: second }],
      ["suspendCompany", { companyId: second, reason: "x" }],
      ["archiveCompany", { companyId: second, reason: "x" }],
      ["unpublishCompany", { companyId: second, reason: "x" }],
    ] as const) {
      await expect(visitor.authenticated.mutation(mutations[name], args as never)).rejects.toThrow(/permission/);
    }
    await expect(visitor.authenticated.query(api.companies.queries.listCompanyHistoryAdmin, {
      companyId, kind: "status", paginationOpts: page,
    })).rejects.toThrow(/permission/);
  });

  it("lets the listings table filter by every status", async () => {
    const { admin } = await setup();
    const draft = await createProfessional(admin, "dr-draft");
    const suspended = await createProfessional(admin, "dr-suspended");
    await admin.authenticated.mutation(api.professionals.mutations.suspendProfessional, { professionalId: suspended, reason: "x" });
    const list = (profileStatus?: "draft" | "suspended") => admin.authenticated.query(api.professionals.queries.listProfessionals, {
      ...(profileStatus ? { profileStatus } : {}), paginationOpts: page,
    });
    expect((await list("draft")).page.map((row) => row._id)).toEqual([draft]);
    expect((await list("suspended")).page.map((row) => row._id)).toEqual([suspended]);
    expect((await list()).page).toHaveLength(2);

    const company = await createCompany(admin, "clinic-archived");
    await admin.authenticated.mutation(api.companies.mutations.archiveCompany, { companyId: company, reason: "x" });
    const companies = await admin.authenticated.query(api.companies.queries.listCompanies, { profileStatus: "archived", paginationOpts: page });
    expect(companies.page.map((row) => row._id)).toEqual([company]);
  });
});

describe("administrator member management", () => {
  it("finds a candidate only by account reference and flags administrative accounts", async () => {
    const { admin, visitor } = await setup();
    const lookup = (accountReference: string, listingType: "professional" | "company" = "professional") =>
      admin.authenticated.query(api.providers.memberCandidates.findMemberCandidate, { accountReference, listingType });

    expect(await lookup(visitor.countryUser._id)).toMatchObject({
      countryUserId: visitor.countryUser._id, displayName: "visitor", canHoldMembership: true, hasAdministrativeAccess: false,
    });
    expect(await lookup(admin.countryUser._id, "company")).toMatchObject({ canHoldMembership: false, hasAdministrativeAccess: true });
    expect(await lookup("visitor@example.ma")).toBeNull();
    expect(await lookup("")).toBeNull();
    await expect(visitor.authenticated.query(api.providers.memberCandidates.findMemberCandidate, {
      accountReference: admin.countryUser._id, listingType: "professional",
    })).rejects.toThrow(/permission/);
  });

  it("adds, changes, and removes Professional members while protecting the last owner unless removed explicitly", async () => {
    const { t, admin, visitor, provider } = await setup();
    const professionalId = await createProfessional(admin, "dr-members");
    const mutations = api.professionals.mutations;

    const ownerId = await admin.authenticated.mutation(mutations.assignProfessionalMember, {
      professionalId, countryUserId: provider.countryUser._id, role: "owner",
    });
    const managerId = await admin.authenticated.mutation(mutations.assignProfessionalMember, {
      professionalId, countryUserId: visitor.countryUser._id, role: "manager",
    });
    await expect(admin.authenticated.mutation(mutations.assignProfessionalMember, {
      professionalId, countryUserId: admin.countryUser._id, role: "owner",
    })).rejects.toThrow(/administrative account cannot manage/);

    const roster = await admin.authenticated.query(api.professionals.queries.listProfessionalMembers, { professionalId });
    expect(roster.map(({ displayName, role, status }) => [displayName, role, status]).sort())
      .toEqual([["provider", "owner", "active"], ["visitor", "manager", "active"]]);

    await expect(admin.authenticated.mutation(mutations.updateProfessionalMemberRole, { membershipId: ownerId, role: "manager" }))
      .rejects.toThrow(/final active Professional owner/);
    await admin.authenticated.mutation(mutations.updateProfessionalMemberRole, { membershipId: managerId, role: "owner" });
    await admin.authenticated.mutation(mutations.archiveProfessionalMember, { membershipId: managerId });

    await expect(admin.authenticated.mutation(mutations.archiveProfessionalMember, { membershipId: ownerId }))
      .rejects.toThrow(/final active Professional owner/);
    await admin.authenticated.mutation(mutations.archiveProfessionalMember, { membershipId: ownerId, allowLastOwnerRemoval: true });
    const statuses = await t.run(async (ctx) => (await ctx.db.query("professionalMembers").collect()).map((row) => row.status));
    expect(statuses).toEqual(["archived", "archived"]);

    for (const [name, args] of [
      ["assignProfessionalMember", { professionalId, countryUserId: visitor.countryUser._id, role: "owner" }],
      ["updateProfessionalMemberRole", { membershipId: ownerId, role: "owner" }],
      ["archiveProfessionalMember", { membershipId: ownerId, allowLastOwnerRemoval: true }],
    ] as const) {
      await expect(provider.authenticated.mutation(mutations[name], args as never)).rejects.toThrow(/permission/);
    }
    await expect(provider.authenticated.query(api.professionals.queries.listProfessionalMembers, { professionalId }))
      .rejects.toThrow(/permission/);
  });

  it("adds sales and staff Company members and lets an administrator explicitly remove the last owner", async () => {
    const { t, admin, visitor, provider } = await setup();
    const companyId = await createCompany(admin, "clinic-members");
    const mutations = api.companies.mutations;
    const ownerId = await admin.authenticated.mutation(mutations.assignCompanyMember, {
      companyId, countryUserId: provider.countryUser._id, role: "owner",
    });
    const salesId = await admin.authenticated.mutation(mutations.assignCompanyMember, {
      companyId, countryUserId: visitor.countryUser._id, role: "sales",
    });
    await t.run(async (ctx) => {
      const customRoleId = await ctx.db.insert("companyCustomRoles", {
        companyId, name: "Receptionist", permissions: ["leads.manage"], createdBy: provider.countryUser._id, updatedAt: 1,
      });
      await ctx.db.patch("companyMembers", salesId, { role: "staff", customRoleId, permissions: ["leads.manage"] });
    });
    const customRoster = await admin.authenticated.query(api.companies.queries.listCompanyMembers, { companyId });
    expect(customRoster.find(({ membershipId }) => membershipId === salesId)?.customRoleName).toBe("Receptionist");
    // Replacing a custom role with plain Staff is a real change, not a duplicate membership.
    await admin.authenticated.mutation(mutations.assignCompanyMember, {
      companyId, countryUserId: visitor.countryUser._id, role: "staff",
    });
    const plainStaff = await t.run((ctx) => ctx.db.get("companyMembers", salesId));
    expect(plainStaff?.customRoleId).toBeUndefined();
    expect(plainStaff?.permissions).toBeUndefined();
    await admin.authenticated.mutation(mutations.updateCompanyMember, { membershipId: salesId, role: "staff" });
    await expect(admin.authenticated.mutation(mutations.assignCompanyMember, {
      companyId, countryUserId: admin.countryUser._id, role: "manager",
    })).rejects.toThrow(/COMPANY_MEMBER_REQUIRED/);
    await expect(admin.authenticated.mutation(mutations.archiveCompanyMember, { membershipId: ownerId }))
      .rejects.toThrow(/last active Company owner/);
    await admin.authenticated.mutation(mutations.archiveCompanyMember, { membershipId: ownerId, allowLastOwnerRemoval: true });

    const roster = await admin.authenticated.query(api.companies.queries.listCompanyMembers, { companyId });
    expect(roster.map(({ displayName, role, status }) => [displayName, role, status]).sort())
      .toEqual([["provider", "owner", "archived"], ["visitor", "staff", "active"]]);

    await expect(visitor.authenticated.mutation(mutations.archiveCompanyMember, { membershipId: salesId, allowLastOwnerRemoval: true }))
      .rejects.toThrow(/permission/);
    expect((await t.run((ctx) => ctx.db.get("companyMembers", salesId)))?.status).toBe("active");
  });
});
