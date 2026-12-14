/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import { loadProfessionalPublicationRevision } from "../professionals/present";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type TestUser = Awaited<ReturnType<typeof createUser>>;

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

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
  const admin = await createUser(t, "control-admin@example.ma");
  await assignRole(t, admin.countryUser._id, "country_admin");
  const owner = await createUser(t, "control-owner@example.ma");
  const manager = await createUser(t, "control-manager@example.ma");
  const stranger = await createUser(t, "control-stranger@example.ma");
  return { t, admin, owner, manager, stranger };
}

async function activeProfessions(t: TestBackend) {
  return await t.run(async (ctx) => {
    const rows = await ctx.db.query("professions").withIndex("by_status", (index) => index.eq("status", "active")).take(2);
    if (rows.length < 2) throw new Error("The taxonomy seed needs two active professions.");
    return rows.map((row) => row._id);
  });
}

async function activeCompanyCategories(t: TestBackend) {
  return await t.run(async (ctx) => {
    const rows = await ctx.db.query("companyCategories").withIndex("by_status", (index) => index.eq("status", "active")).take(2);
    if (rows.length < 2) throw new Error("The taxonomy seed needs two active Company Categories.");
    return rows.map((row) => row._id);
  });
}

async function ownedProfessional(t: TestBackend, owner: TestUser, manager: TestUser | null, slug: string) {
  const created = await owner.authenticated.mutation(api.professionals.selfService.createMyProfessionalProfile, {
    displayName: `Dr ${slug}`,
    slug,
  });
  if (manager) {
    await t.run((ctx) => ctx.db.insert("professionalMembers", {
      professionalId: created.professionalId,
      countryUserId: manager.countryUser._id,
      role: "manager",
      status: "active",
      updatedAt: Date.now(),
    }));
  }
  return created.professionalId;
}

async function ownedCompany(t: TestBackend, owner: TestUser, manager: TestUser | null, slug: string) {
  const created = await owner.authenticated.mutation(api.companies.selfService.createMyCompanyProfile, {
    displayName: `Clinic ${slug}`,
    slug,
  });
  if (manager) {
    await t.run((ctx) => ctx.db.insert("companyMembers", {
      companyId: created.companyId,
      countryUserId: manager.countryUser._id,
      role: "manager",
      status: "active",
      updatedAt: Date.now(),
    }));
  }
  return created.companyId;
}

async function setProfessional(t: TestBackend, id: Id<"professionals">, patch: Record<string, unknown>) {
  await t.run((ctx) => ctx.db.patch("professionals", id, patch));
}

async function setCompany(t: TestBackend, id: Id<"companies">, patch: Record<string, unknown>) {
  await t.run((ctx) => ctx.db.patch("companies", id, patch));
}

async function getProfessional(t: TestBackend, id: Id<"professionals">) {
  return await t.run((ctx) => ctx.db.get("professionals", id));
}

async function getCompany(t: TestBackend, id: Id<"companies">) {
  return await t.run((ctx) => ctx.db.get("companies", id));
}

async function professionalVerificationEvents(t: TestBackend, professionalId: Id<"professionals">) {
  return await t.run((ctx) => ctx.db.query("professionalVerificationEvents")
    .withIndex("by_professional", (index) => index.eq("professionalId", professionalId)).collect());
}

async function companyVerificationEvents(t: TestBackend, companyId: Id<"companies">) {
  return await t.run((ctx) => ctx.db.query("companyVerificationEvents")
    .withIndex("by_company", (index) => index.eq("companyId", companyId)).collect());
}

async function professionalRevision(t: TestBackend, professionalId: Id<"professionals">) {
  return await t.run(async (ctx) => {
    const professional = await ctx.db.get("professionals", professionalId);
    if (professional === null) throw new Error("Missing Professional");
    return await loadProfessionalPublicationRevision(ctx, professional);
  });
}

describe("identity edits lower the Verification Status (B4)", () => {
  it("drops a verified Professional to unverified on rename and records the actor, but keeps it for other edits", async () => {
    const { t, owner } = await setup();
    const professionalId = await ownedProfessional(t, owner, null, "dr-rename");
    await setProfessional(t, professionalId, { verificationStatus: "professional_verified", profileStatus: "published" });
    const update = api.professionals.mutations.updateProfessionalProfile;

    await owner.authenticated.mutation(update, { professionalId, headlineFr: "Cardiologue", bioEn: "Bio" });
    await owner.authenticated.mutation(update, { professionalId, displayName: "Dr dr-rename" });
    expect((await getProfessional(t, professionalId))?.verificationStatus).toBe("professional_verified");
    expect(await professionalVerificationEvents(t, professionalId)).toHaveLength(0);

    await owner.authenticated.mutation(update, { professionalId, displayName: "Dr Someone Else" });
    const renamed = await getProfessional(t, professionalId);
    expect(renamed).toMatchObject({ displayName: "Dr Someone Else", verificationStatus: "unverified", profileStatus: "published" });
    expect(await professionalVerificationEvents(t, professionalId)).toMatchObject([{
      eventType: "identity_edit",
      changedField: "display_name",
      previousStatus: "professional_verified",
      newStatus: "unverified",
      actorCountryUserId: owner.countryUser._id,
    }]);
    // The public page no longer carries the badge.
    const page = await t.query(api.professionals.queries.getPublishedProfessionalBySlug, { slug: "dr-rename", locale: "fr" });
    expect(page).toMatchObject({ displayName: "Dr Someone Else", verified: false });
  });

  it("lowers professional_verified to identity_verified when the primary Profession changes, and leaves identity_verified alone", async () => {
    const { t, owner } = await setup();
    const [first, second] = await activeProfessions(t);
    const professionalId = await ownedProfessional(t, owner, null, "dr-profession");
    const relations = api.professionals.relations;
    await owner.authenticated.mutation(relations.assignProfession, { professionalId, professionId: first!, isPrimary: true });
    await setProfessional(t, professionalId, { verificationStatus: "professional_verified" });

    // A secondary Profession keeps the badge.
    await owner.authenticated.mutation(relations.assignProfession, { professionalId, professionId: second!, isPrimary: false });
    expect((await getProfessional(t, professionalId))?.verificationStatus).toBe("professional_verified");

    const secondary = await t.run((ctx) => ctx.db.query("professionalProfessions")
      .withIndex("by_professional_and_profession", (index) => index.eq("professionalId", professionalId).eq("professionId", second!))
      .unique());
    await owner.authenticated.mutation(relations.updateProfessionAssignment, {
      professionalId,
      assignmentId: secondary!._id,
      expectedUpdatedAt: secondary!.updatedAt,
      professionId: second!,
      isPrimary: true,
    });
    expect((await getProfessional(t, professionalId))?.verificationStatus).toBe("identity_verified");
    expect(await professionalVerificationEvents(t, professionalId)).toMatchObject([{
      eventType: "identity_edit",
      changedField: "primary_profession",
      previousStatus: "professional_verified",
      newStatus: "identity_verified",
    }]);

    await owner.authenticated.mutation(relations.removeProfession, { professionalId, professionId: second! });
    expect((await getProfessional(t, professionalId))?.verificationStatus).toBe("identity_verified");
    expect(await professionalVerificationEvents(t, professionalId)).toHaveLength(1);
  });

  it("applies the same rules to Companies: rename drops to unverified, primary category change to identity_verified", async () => {
    const { t, owner } = await setup();
    const [first, second] = await activeCompanyCategories(t);
    const companyId = await ownedCompany(t, owner, null, "clinic-identity");
    const relations = api.companies.relations;
    await owner.authenticated.mutation(relations.assignCompanyCategory, { companyId, companyCategoryId: first!, isPrimary: true });
    await setCompany(t, companyId, { verificationStatus: "company_verified" });

    await owner.authenticated.mutation(api.companies.mutations.updateCompanyProfile, { companyId, descriptionFr: "Radiologie" });
    expect((await getCompany(t, companyId))?.verificationStatus).toBe("company_verified");

    await owner.authenticated.mutation(relations.assignCompanyCategory, { companyId, companyCategoryId: second!, isPrimary: true });
    expect((await getCompany(t, companyId))?.verificationStatus).toBe("identity_verified");

    await owner.authenticated.mutation(api.companies.mutations.updateCompanyProfile, { companyId, displayName: "Clinique Renommée" });
    expect((await getCompany(t, companyId))?.verificationStatus).toBe("unverified");
    const events = await companyVerificationEvents(t, companyId);
    expect(events.map((event) => [event.changedField, event.previousStatus, event.newStatus])).toEqual([
      ["primary_category", "company_verified", "identity_verified"],
      ["display_name", "identity_verified", "unverified"],
    ]);
  });

  it("also lowers the status when an administrator renames the listing, with the administrator as actor", async () => {
    const { t, admin, owner } = await setup();
    const professionalId = await ownedProfessional(t, owner, null, "dr-admin-rename");
    await setProfessional(t, professionalId, { verificationStatus: "identity_verified" });
    await admin.authenticated.mutation(api.professionals.mutations.updateProfessionalProfile, {
      professionalId, displayName: "Dr Corrigé",
    });
    expect((await getProfessional(t, professionalId))?.verificationStatus).toBe("unverified");
    expect(await professionalVerificationEvents(t, professionalId)).toMatchObject([{
      actorCountryUserId: admin.countryUser._id,
      previousStatus: "identity_verified",
      newStatus: "unverified",
    }]);
  });
});

describe("administrator change requests (S6)", () => {
  it("returns a pending Professional to draft with a required reason and shows the reason to members only", async () => {
    const { t, admin, owner, manager, stranger } = await setup();
    const professionalId = await ownedProfessional(t, owner, manager, "dr-changes");
    const request = api.professionals.listingControl.requestProfessionalChanges;
    const notice = api.professionals.listingControl.getMyProfessionalStatusNotice;

    await expect(admin.authenticated.mutation(request, { professionalId, reason: "Ajoutez une adresse" }))
      .rejects.toThrow(/awaiting review/);
    await owner.authenticated.mutation(api.professionals.selfService.submitMyProfessionalForReview, { professionalId });

    await expect(owner.authenticated.mutation(request, { professionalId, reason: "Moi-même" })).rejects.toThrow(/permission/);
    await expect(admin.authenticated.mutation(request, { professionalId, reason: "   " })).rejects.toThrow(/reason is required/);

    await admin.authenticated.mutation(request, { professionalId, reason: "Ajoutez une adresse" });
    expect((await getProfessional(t, professionalId))?.profileStatus).toBe("draft");
    const events = await t.run((ctx) => ctx.db.query("professionalStatusEvents").collect());
    expect(events).toMatchObject([{
      action: "changes_requested",
      previousStatus: "pending_review",
      newStatus: "draft",
      reason: "Ajoutez une adresse",
      actorKind: "administrator",
      actorCountryUserId: admin.countryUser._id,
    }]);

    const seen = await owner.authenticated.query(notice, { professionalId });
    expect(seen).toEqual({ action: "changes_requested", reason: "Ajoutez une adresse", createdAt: expect.any(Number) });
    expect(JSON.stringify(seen)).not.toContain(admin.countryUser._id);
    expect(await manager.authenticated.query(notice, { professionalId })).toMatchObject({ action: "changes_requested" });
    expect(await stranger.authenticated.query(notice, { professionalId })).toBeNull();

    // Once resubmitted, the old reason no longer explains the status.
    await owner.authenticated.mutation(api.professionals.selfService.submitMyProfessionalForReview, { professionalId });
    expect(await owner.authenticated.query(notice, { professionalId })).toBeNull();
  });

  it("requests changes on a pending Company and shows suspensions to its members", async () => {
    const { t, admin, owner } = await setup();
    const companyId = await ownedCompany(t, owner, null, "clinic-changes");
    await owner.authenticated.mutation(api.companies.selfService.submitMyCompanyForReview, { companyId });
    await expect(owner.authenticated.mutation(api.companies.listingControl.requestCompanyChanges, { companyId, reason: "x" }))
      .rejects.toThrow(/permission/);
    await admin.authenticated.mutation(api.companies.listingControl.requestCompanyChanges, { companyId, reason: "Précisez vos services" });
    expect((await getCompany(t, companyId))?.profileStatus).toBe("draft");
    expect(await owner.authenticated.query(api.companies.listingControl.getMyCompanyStatusNotice, { companyId }))
      .toMatchObject({ action: "changes_requested", reason: "Précisez vos services" });

    await admin.authenticated.mutation(api.companies.mutations.suspendCompany, { companyId, reason: "Signalement" });
    expect(await owner.authenticated.query(api.companies.listingControl.getMyCompanyStatusNotice, { companyId }))
      .toMatchObject({ action: "suspended", reason: "Signalement" });
  });
});

describe("owner listing control (S7)", () => {
  it("lets only the owner unpublish and archive a Professional, with provider status events", async () => {
    const { t, owner, manager } = await setup();
    const professionalId = await ownedProfessional(t, owner, manager, "dr-control");
    const control = api.professionals.listingControl;
    await setProfessional(t, professionalId, { profileStatus: "published", publishedAt: Date.now() });

    await expect(manager.authenticated.mutation(control.unpublishMyProfessional, { professionalId })).rejects.toThrow(/owner/);
    await expect(manager.authenticated.mutation(control.archiveMyProfessional, { professionalId })).rejects.toThrow(/owner/);
    await expect(manager.authenticated.mutation(control.deleteMyDraftProfessional, { professionalId })).rejects.toThrow(/owner/);

    await owner.authenticated.mutation(control.unpublishMyProfessional, { professionalId });
    expect((await getProfessional(t, professionalId))?.profileStatus).toBe("draft");
    await expect(owner.authenticated.mutation(control.unpublishMyProfessional, { professionalId }))
      .rejects.toThrow(/Only a published Professional/);
    // It was published once, so it cannot be deleted; it can be archived.
    await expect(owner.authenticated.mutation(control.deleteMyDraftProfessional, { professionalId }))
      .rejects.toThrow(/Archive it instead/);

    await owner.authenticated.mutation(control.archiveMyProfessional, { professionalId, reason: "Cabinet fermé" });
    expect((await getProfessional(t, professionalId))?.profileStatus).toBe("archived");
    await expect(owner.authenticated.mutation(api.professionals.mutations.updateProfessionalProfile, {
      professionalId, headlineFr: "Après archivage",
    })).rejects.toThrow(/Archived/);
    await expect(owner.authenticated.mutation(api.professionals.selfService.submitMyProfessionalForReview, { professionalId }))
      .rejects.toThrow();

    const events = await t.run((ctx) => ctx.db.query("professionalStatusEvents").collect());
    expect(events.map((event) => [event.action, event.newStatus, event.actorKind, event.reason ?? null])).toEqual([
      ["unpublished", "draft", "provider", null],
      ["archived", "archived", "provider", "Cabinet fermé"],
    ]);
    // Provider decisions are not shown back as administrator notices.
    expect(await owner.authenticated.query(control.getMyProfessionalStatusNotice, { professionalId })).toBeNull();
  });

  it("refuses to delete a listing that is not a draft", async () => {
    const { t, owner } = await setup();
    const professionalId = await ownedProfessional(t, owner, null, "dr-pending");
    await owner.authenticated.mutation(api.professionals.selfService.submitMyProfessionalForReview, { professionalId });
    await expect(owner.authenticated.mutation(api.professionals.listingControl.deleteMyDraftProfessional, { professionalId }))
      .rejects.toThrow(/Only a draft/);
    expect(await getProfessional(t, professionalId)).not.toBeNull();
  });

  it("deletes a draft Professional with its memberships, relations, invitations, and verification files", async () => {
    const { t, owner, manager } = await setup();
    const [professionId] = await activeProfessions(t);
    const professionalId = await ownedProfessional(t, owner, manager, "dr-mistake");
    await owner.authenticated.mutation(api.professionals.relations.assignProfession, { professionalId, professionId: professionId!, isPrimary: true });
    await owner.authenticated.mutation(api.professionals.contacts.addContactMethod, {
      professionalId, type: "phone", value: "+212600000001", isPublic: true,
    });
    const storageId = await t.run(async (ctx) => {
      const blob = await ctx.storage.store(new Blob(["identity"], { type: "application/pdf" }));
      const now = Date.now();
      const requestId = await ctx.db.insert("professionalVerificationRequests", {
        professionalId,
        requestedLevel: "identity",
        submittedByCountryUserId: owner.countryUser._id,
        status: "draft",
        applicantStatement: "Je suis le titulaire.",
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("professionalVerificationEvidence", {
        requestId,
        kind: "identity_document",
        storageId: blob,
        fileName: "cin.pdf",
        contentType: "application/pdf",
        byteSize: 8,
        uploadedByCountryUserId: owner.countryUser._id,
        uploadedAt: now,
      });
      await ctx.db.insert("professionalInvitations", {
        professionalId,
        email: "secretary@example.ma",
        role: "manager",
        invitedBy: owner.countryUser._id,
        tokenDigest: "digest",
        sentAt: now,
        expiresAt: now + 1_000_000,
        status: "pending",
        delivery: "sent",
      });
      return blob;
    });

    await owner.authenticated.mutation(api.professionals.listingControl.deleteMyDraftProfessional, { professionalId });

    const leftovers = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      members: await ctx.db.query("professionalMembers").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).collect(),
      professions: await ctx.db.query("professionalProfessions").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).collect(),
      contacts: await ctx.db.query("professionalContactMethods").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).collect(),
      requests: await ctx.db.query("professionalVerificationRequests").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).collect(),
      evidence: await ctx.db.query("professionalVerificationEvidence").collect(),
      invitations: await ctx.db.query("professionalInvitations").collect(),
      blob: await ctx.storage.getUrl(storageId),
    }));
    expect(leftovers).toEqual({
      professional: null, members: [], professions: [], contacts: [], requests: [], evidence: [], invitations: [], blob: null,
    });
    expect(await owner.authenticated.query(api.professionals.selfService.getProfessionalWorkspaceBySlug, { slug: "dr-mistake" })).toBeNull();
  });

  it("lets only the owner delete a draft Company and cascades members, invitations, and relations", async () => {
    const { t, owner, manager } = await setup();
    const [categoryId] = await activeCompanyCategories(t);
    const companyId = await ownedCompany(t, owner, manager, "clinic-mistake");
    await owner.authenticated.mutation(api.companies.relations.assignCompanyCategory, { companyId, companyCategoryId: categoryId!, isPrimary: true });
    await t.run(async (ctx) => {
      await ctx.db.insert("companyInvitations", {
        companyId,
        email: "staff@example.ma",
        role: "manager",
        invitedBy: owner.countryUser._id,
        tokenDigest: "company-digest",
        sentAt: Date.now(),
        expiresAt: Date.now() + 1_000_000,
        status: "pending",
        delivery: "sent",
      });
    });
    const control = api.companies.listingControl;
    await expect(manager.authenticated.mutation(control.deleteMyDraftCompany, { companyId })).rejects.toThrow(/owner/);
    await expect(manager.authenticated.mutation(control.archiveMyCompany, { companyId })).rejects.toThrow(/owner/);

    await owner.authenticated.mutation(control.deleteMyDraftCompany, { companyId });
    const leftovers = await t.run(async (ctx) => ({
      company: await ctx.db.get("companies", companyId),
      members: await ctx.db.query("companyMembers").withIndex("by_company", (q) => q.eq("companyId", companyId)).collect(),
      categories: await ctx.db.query("companyCategoryLinks").withIndex("by_company", (q) => q.eq("companyId", companyId)).collect(),
      invitations: await ctx.db.query("companyInvitations").collect(),
    }));
    expect(leftovers).toEqual({ company: null, members: [], categories: [], invitations: [] });
  });

  it("lets only the owner unpublish a Company and keeps it resubmittable", async () => {
    const { t, owner, manager } = await setup();
    const companyId = await ownedCompany(t, owner, manager, "clinic-unpublish");
    await setCompany(t, companyId, { profileStatus: "published", publishedAt: Date.now() });
    const control = api.companies.listingControl;
    await expect(manager.authenticated.mutation(control.unpublishMyCompany, { companyId })).rejects.toThrow(/owner/);
    await owner.authenticated.mutation(control.unpublishMyCompany, { companyId });
    expect((await getCompany(t, companyId))?.profileStatus).toBe("draft");
    await owner.authenticated.mutation(api.companies.selfService.submitMyCompanyForReview, { companyId });
    expect((await getCompany(t, companyId))?.profileStatus).toBe("pending_review");
  });
});

describe("Professional publication revision (S19)", () => {
  it("refuses to publish a Professional edited after the review was opened", async () => {
    const { t, admin, owner } = await setup();
    const professionalId = await ownedProfessional(t, owner, null, "dr-revision");
    await owner.authenticated.mutation(api.professionals.selfService.submitMyProfessionalForReview, { professionalId });
    const queue = await admin.authenticated.query(api.professionals.queries.listProfessionalsPendingReviewAdmin, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    const reviewed = queue.page.find((item) => item.professionalId === professionalId);
    expect(reviewed?.revision).toBe(await professionalRevision(t, professionalId));

    await owner.authenticated.mutation(api.professionals.mutations.updateProfessionalProfile, {
      professionalId, bioFr: "Contenu ajouté après l’ouverture de la revue",
    });
    await expect(admin.authenticated.mutation(api.professionals.mutations.publishProfessional, {
      professionalId, expectedRevision: reviewed!.revision,
    })).rejects.toThrow(/changed after the review/);
    expect((await getProfessional(t, professionalId))?.profileStatus).toBe("pending_review");

    await admin.authenticated.mutation(api.professionals.mutations.publishProfessional, {
      professionalId, expectedRevision: await professionalRevision(t, professionalId),
    });
    expect((await getProfessional(t, professionalId))?.profileStatus).toBe("published");
  });
});

describe("archived Professional immutability across relations, contacts, coverage, locations, and affiliations", () => {
  async function seedCatalogAndGeography(t: TestBackend) {
    const now = Date.now();
    return await t.run(async (ctx) => {
      const base = (slug: string) => ({
        key: slug,
        slug,
        nameFr: slug,
        nameAr: slug,
        nameEn: slug,
        status: "active" as const,
        updatedAt: now,
      });
      const professionA = await ctx.db.insert("professions", base("arch-prof-a"));
      const professionB = await ctx.db.insert("professions", base("arch-prof-b"));
      const specialtyA = await ctx.db.insert("specialties", base("arch-spec-a"));
      const specialtyB = await ctx.db.insert("specialties", base("arch-spec-b"));
      await ctx.db.insert("professionSpecialties", {
        professionId: professionA,
        specialtyId: specialtyA,
        status: "active",
        updatedAt: now,
      });
      await ctx.db.insert("professionSpecialties", {
        professionId: professionB,
        specialtyId: specialtyB,
        status: "active",
        updatedAt: now,
      });
      const serviceCategoryId = await ctx.db.insert("serviceCategories", base("arch-cat"));
      const serviceA = await ctx.db.insert("services", { ...base("arch-svc-a"), serviceCategoryId });
      const serviceB = await ctx.db.insert("services", { ...base("arch-svc-b"), serviceCategoryId });
      const languageA = await ctx.db.insert("languages", base("arch-lang-a"));
      const languageB = await ctx.db.insert("languages", base("arch-lang-b"));

      const regionId = await ctx.db.insert("regions", {
        slug: "arch-region",
        nameFr: "Région Archive",
        nameAr: "جهة الأرشيف",
        nameEn: "Archive Region",
        status: "active",
        updatedAt: now,
      });
      const provincePrefectureId = await ctx.db.insert("provincesPrefectures", {
        regionId,
        type: "prefecture",
        slug: "arch-pref",
        nameFr: "Préfecture Archive",
        nameAr: "عمالة الأرشيف",
        nameEn: "Archive Prefecture",
        status: "active",
        updatedAt: now,
      });
      const cityId = await ctx.db.insert("cities", {
        regionId,
        provincePrefectureId,
        slug: "arch-city",
        nameFr: "Ville Archive",
        nameAr: "مدينة الأرشيف",
        nameEn: "Archive City",
        status: "active",
        updatedAt: now,
      });
      const existingLocationId = await ctx.db.insert("locations", {
        regionId,
        provincePrefectureId,
        cityId,
        addressLine1: "10 Rue Existante",
        status: "active",
        updatedAt: now,
      });

      return {
        professionA,
        professionB,
        specialtyA,
        specialtyB,
        serviceA,
        serviceB,
        languageA,
        languageB,
        regionId,
        provincePrefectureId,
        cityId,
        existingLocationId,
      };
    });
  }

  it("blocks all relations, contacts, coverage, and self-service location writes on an archived Professional", async () => {
    const { t, admin, owner } = await setup();
    const fixture = await seedCatalogAndGeography(t);
    const professionalId = await ownedProfessional(t, owner, null, "dr-archived-immutable");

    const { relations, contacts, coverage, selfService } = api.professionals;

    const profAssignmentId = await owner.authenticated.mutation(relations.assignProfession, {
      professionalId,
      professionId: fixture.professionA,
      isPrimary: true,
    });
    const specAssignmentId = await owner.authenticated.mutation(relations.assignSpecialty, {
      professionalId,
      professionId: fixture.professionA,
      specialtyId: fixture.specialtyA,
    });
    const svcAssignmentId = await owner.authenticated.mutation(relations.assignService, {
      professionalId,
      serviceId: fixture.serviceA,
    });
    const langAssignmentId = await owner.authenticated.mutation(relations.assignLanguage, {
      professionalId,
      languageId: fixture.languageA,
    });
    const contactMethodId = await owner.authenticated.mutation(contacts.addContactMethod, {
      professionalId,
      type: "phone",
      value: "+212612345678",
      isPublic: true,
    });
    const serviceAreaId = await owner.authenticated.mutation(coverage.addServiceArea, {
      professionalId,
      scopeLevel: "city",
      regionId: fixture.regionId,
      provincePrefectureId: fixture.provincePrefectureId,
      cityId: fixture.cityId,
    });
    const professionalLocationId = await owner.authenticated.mutation(selfService.createMyProfessionalLocation, {
      professionalId,
      regionId: fixture.regionId,
      provincePrefectureId: fixture.provincePrefectureId,
      cityId: fixture.cityId,
      addressLine1: "12 Rue du Cabinet",
      isPrimary: true,
    });

    const workspaceBefore = await owner.authenticated.query(selfService.getProfessionalWorkspaceBySlug, {
      slug: "dr-archived-immutable",
    });
    const profRow = workspaceBefore?.professions[0];
    const specRow = workspaceBefore?.specialties[0];
    const areaRow = workspaceBefore?.serviceAreas[0];
    const locRow = workspaceBefore?.locations[0];
    if (!profRow || !specRow || !areaRow || !locRow) {
      throw new Error("Expected initial Professional relations before archiving.");
    }

    // Verification query reflects non-archived before archiving.
    expect(
      await owner.authenticated.query(api.verification.queries.getMyProfessionalVerification, {
        professionalId,
      }),
    ).toMatchObject({ isOwner: true, isArchived: false });

    await owner.authenticated.mutation(api.professionals.listingControl.archiveMyProfessional, {
      professionalId,
      reason: "Cabinet fermé",
    });

    // Verification query reflects archived state after archiving.
    expect(
      await owner.authenticated.query(api.verification.queries.getMyProfessionalVerification, {
        professionalId,
      }),
    ).toMatchObject({ isOwner: true, isArchived: true });

    // Relations (all 12)
    await expect(
      owner.authenticated.mutation(relations.assignProfession, {
        professionalId,
        professionId: fixture.professionB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.updateProfessionAssignment, {
        professionalId,
        assignmentId: profAssignmentId,
        expectedUpdatedAt: profRow.updatedAt,
        professionId: fixture.professionB,
        isPrimary: true,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.removeProfession, {
        professionalId,
        professionId: fixture.professionA,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.assignSpecialty, {
        professionalId,
        professionId: fixture.professionA,
        specialtyId: fixture.specialtyB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.updateSpecialtyAssignment, {
        professionalId,
        assignmentId: specAssignmentId,
        expectedUpdatedAt: specRow.updatedAt,
        professionId: fixture.professionB,
        specialtyId: fixture.specialtyB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.removeSpecialty, {
        professionalId,
        specialtyId: fixture.specialtyA,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.assignService, {
        professionalId,
        serviceId: fixture.serviceB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.updateServiceAssignment, {
        professionalId,
        assignmentId: svcAssignmentId,
        expectedServiceId: fixture.serviceA,
        serviceId: fixture.serviceB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.removeService, {
        professionalId,
        serviceId: fixture.serviceA,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.assignLanguage, {
        professionalId,
        languageId: fixture.languageB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.updateLanguageAssignment, {
        professionalId,
        assignmentId: langAssignmentId,
        expectedLanguageId: fixture.languageA,
        languageId: fixture.languageB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(relations.removeLanguage, {
        professionalId,
        languageId: fixture.languageA,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");

    // Contacts (all 3)
    await expect(
      owner.authenticated.mutation(contacts.addContactMethod, {
        professionalId,
        type: "email",
        value: "contact@example.ma",
        isPublic: true,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(contacts.updateContactMethod, {
        contactMethodId,
        value: "+212612345679",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(contacts.archiveContactMethod, {
        contactMethodId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");

    // Coverage (all 6: admin locations + service areas)
    await expect(
      admin.authenticated.mutation(coverage.linkProfessionalLocation, {
        professionalId,
        locationId: fixture.existingLocationId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      admin.authenticated.mutation(coverage.addProfessionalLocation, {
        professionalId,
        regionId: fixture.regionId,
        provincePrefectureId: fixture.provincePrefectureId,
        cityId: fixture.cityId,
        addressLine1: "99 Rue Admin",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      admin.authenticated.mutation(coverage.removeProfessionalLocation, {
        professionalId,
        locationId: locRow.locationId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(coverage.addServiceArea, {
        professionalId,
        scopeLevel: "region",
        regionId: fixture.regionId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(coverage.updateServiceArea, {
        professionalId,
        serviceAreaId,
        expectedUpdatedAt: areaRow.updatedAt,
        scopeLevel: "region",
        regionId: fixture.regionId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(coverage.removeServiceArea, {
        serviceAreaId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");

    // Self-service locations
    await expect(
      owner.authenticated.mutation(selfService.createMyProfessionalLocation, {
        professionalId,
        regionId: fixture.regionId,
        provincePrefectureId: fixture.provincePrefectureId,
        cityId: fixture.cityId,
        addressLine1: "Nouvelle adresse",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(selfService.updateMyProfessionalLocation, {
        professionalId,
        professionalLocationId,
        expectedLocationId: locRow.locationId,
        expectedUpdatedAt: locRow.addressUpdatedAt,
        regionId: fixture.regionId,
        provincePrefectureId: fixture.provincePrefectureId,
        cityId: fixture.cityId,
        addressLine1: "Adresse modifiée",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(selfService.archiveMyProfessionalLocation, {
        professionalId,
        locationId: locRow.locationId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
  });

  it("blocks affiliation and branch link mutations when either Professional or Company is archived, and updates Company verification isArchived", async () => {
    const { t, owner, stranger } = await setup();
    const fixture = await seedCatalogAndGeography(t);
    const profOwner = owner;
    const compOwner = stranger;
    const profA = await ownedProfessional(t, profOwner, null, "dr-aff-arch-a");
    const profB = await ownedProfessional(t, profOwner, null, "dr-aff-arch-b");
    const compA = await ownedCompany(t, compOwner, null, "clinic-aff-arch-a");
    const compB = await ownedCompany(t, compOwner, null, "clinic-aff-arch-b");

    const branchA = await compOwner.authenticated.mutation(api.companies.selfService.createMyCompanyBranch, {
      companyId: compA,
      regionId: fixture.regionId,
      provincePrefectureId: fixture.provincePrefectureId,
      cityId: fixture.cityId,
      addressLine1: "1 Avenue Principale",
      branchLabel: "Centre",
      isPublic: true,
    });
    const now = Date.now();
    await setProfessional(t, profA, { profileStatus: "published", publishedAt: now });
    await setProfessional(t, profB, { profileStatus: "published", publishedAt: now });
    await setCompany(t, compA, { profileStatus: "published", publishedAt: now });
    await setCompany(t, compB, { profileStatus: "published", publishedAt: now });

    const aff = api.affiliations.mutations;

    // 1. Active affiliation + pending branch link between profA and compA, then archive profA.
    const activeAffId = await profOwner.authenticated.mutation(aff.requestAffiliationFromProfessional, {
      professionalId: profA,
      companyId: compA,
    });
    await compOwner.authenticated.mutation(aff.acceptAffiliationAsCompany, { affiliationId: activeAffId });
    const pendingBranchId = await profOwner.authenticated.mutation(aff.requestBranchFromProfessional, {
      affiliationId: activeAffId,
      branchId: branchA,
    });
    // Also a pending affiliation between profA and compB (initiated by compB -> pending_professional).
    const pendingAffId = await compOwner.authenticated.mutation(aff.requestAffiliationFromCompany, {
      professionalId: profA,
      companyId: compB,
    });

    await profOwner.authenticated.mutation(api.professionals.listingControl.archiveMyProfessional, {
      professionalId: profA,
      reason: "Fin d'activité",
    });

    // Acting side archived (profA)
    await expect(
      profOwner.authenticated.mutation(aff.acceptAffiliationAsProfessional, { affiliationId: pendingAffId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      profOwner.authenticated.mutation(aff.declineAffiliationAsProfessional, { affiliationId: pendingAffId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      profOwner.authenticated.mutation(aff.endAffiliationAsProfessional, { affiliationId: activeAffId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      profOwner.authenticated.mutation(aff.cancelBranchAsProfessional, { branchLinkId: pendingBranchId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      profOwner.authenticated.mutation(aff.requestAffiliationFromProfessional, {
        professionalId: profA,
        companyId: compB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");

    // Target side archived (compOwner acting against archived profA)
    await expect(
      compOwner.authenticated.mutation(aff.cancelAffiliationAsCompany, { affiliationId: pendingAffId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      compOwner.authenticated.mutation(aff.endAffiliationAsCompany, { affiliationId: activeAffId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      compOwner.authenticated.mutation(aff.acceptBranchAsCompany, { branchLinkId: pendingBranchId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      compOwner.authenticated.mutation(aff.declineBranchAsCompany, { branchLinkId: pendingBranchId }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");

    // 2. Company side archived (compB): blocks Company verification & affiliation actions.
    expect(
      await compOwner.authenticated.query(api.verification.queries.getMyCompanyVerification, {
        companyId: compB,
      }),
    ).toMatchObject({ isOwner: true, isArchived: false });

    const profBCompBAff = await profOwner.authenticated.mutation(aff.requestAffiliationFromProfessional, {
      professionalId: profB,
      companyId: compB,
    });
    await compOwner.authenticated.mutation(api.companies.listingControl.archiveMyCompany, {
      companyId: compB,
      reason: "Fermeture",
    });

    expect(
      await compOwner.authenticated.query(api.verification.queries.getMyCompanyVerification, {
        companyId: compB,
      }),
    ).toMatchObject({ isOwner: true, isArchived: true });

    await expect(
      compOwner.authenticated.mutation(aff.acceptAffiliationAsCompany, { affiliationId: profBCompBAff }),
    ).rejects.toThrow("ARCHIVED_COMPANY_IMMUTABLE");
    await expect(
      profOwner.authenticated.mutation(aff.cancelAffiliationAsProfessional, { affiliationId: profBCompBAff }),
    ).rejects.toThrow("ARCHIVED_COMPANY_IMMUTABLE");
    await expect(
      compOwner.authenticated.mutation(aff.requestAffiliationFromCompany, {
        professionalId: profB,
        companyId: compB,
      }),
    ).rejects.toThrow("ARCHIVED_COMPANY_IMMUTABLE");
    await expect(
      profOwner.authenticated.mutation(aff.requestAffiliationFromProfessional, {
        professionalId: profB,
        companyId: compB,
      }),
    ).rejects.toThrow("AFFILIATION_TARGET_UNAVAILABLE");

    // Shared owner managing both cannot create/re-request against an archived listing either.
    const selfComp = await ownedCompany(t, profOwner, null, "clinic-self-arch");
    await profOwner.authenticated.mutation(api.companies.listingControl.archiveMyCompany, {
      companyId: selfComp,
      reason: "Fermée",
    });
    await expect(
      profOwner.authenticated.mutation(aff.requestAffiliationFromProfessional, {
        professionalId: profB,
        companyId: selfComp,
      }),
    ).rejects.toThrow("ARCHIVED_COMPANY_IMMUTABLE");
  });
});

describe("PendingItemsNotice incoming affiliations", () => {
  it("returns incoming affiliation requests for active Owners/Managers and excludes archived listings and non-managing roles", async () => {
    const { t, owner, manager, stranger } = await setup();
    const salesUser = await createUser(t, "pending-sales@example.ma");
    const profId = await ownedProfessional(t, owner, manager, "dr-pending-aff");
    const archivedProfId = await ownedProfessional(t, owner, null, "dr-pending-archived");
    const compId = await ownedCompany(t, stranger, null, "clinic-pending-aff");
    const archivedCompId = await ownedCompany(t, stranger, null, "clinic-pending-archived");

    await t.run((ctx) =>
      ctx.db.insert("companyMembers", {
        companyId: compId,
        countryUserId: salesUser.countryUser._id,
        role: "sales",
        status: "active",
        updatedAt: Date.now(),
      }),
    );

    const now = Date.now();
    await setProfessional(t, profId, { profileStatus: "published", publishedAt: now });
    await setProfessional(t, archivedProfId, { profileStatus: "published", publishedAt: now });
    await setCompany(t, compId, { profileStatus: "published", publishedAt: now });
    await setCompany(t, archivedCompId, { profileStatus: "published", publishedAt: now });

    // Company requests affiliation with profId -> incoming for profId's owner & manager.
    await stranger.authenticated.mutation(api.affiliations.mutations.requestAffiliationFromCompany, {
      professionalId: profId,
      companyId: compId,
    });
    // Company requests affiliation with archivedProfId -> should vanish once archivedProfId is archived.
    await stranger.authenticated.mutation(api.affiliations.mutations.requestAffiliationFromCompany, {
      professionalId: archivedProfId,
      companyId: compId,
    });
    // Professional requests affiliation with archivedCompId -> incoming for archivedCompId until archived.
    await owner.authenticated.mutation(api.affiliations.mutations.requestAffiliationFromProfessional, {
      professionalId: profId,
      companyId: archivedCompId,
    });

    // Archive archivedProfId and archivedCompId.
    await owner.authenticated.mutation(api.professionals.listingControl.archiveMyProfessional, {
      professionalId: archivedProfId,
      reason: "Archivé",
    });
    await stranger.authenticated.mutation(api.companies.listingControl.archiveMyCompany, {
      companyId: archivedCompId,
      reason: "Archivée",
    });

    // Owner and Manager of profId both see the incoming pending_professional request (and NOT archivedProfId).
    const ownerPending = await owner.authenticated.query(api.workspace.pending.getMyPendingItems, {});
    expect(ownerPending.affiliations).toEqual([
      {
        kind: "professional",
        name: "Dr dr-pending-aff",
        slug: "dr-pending-aff",
        counterpartName: "Clinic clinic-pending-aff",
      },
    ]);
    const managerPending = await manager.authenticated.query(api.workspace.pending.getMyPendingItems, {});
    expect(managerPending.affiliations).toEqual(ownerPending.affiliations);

    // Company owner does NOT see outgoing request (pending_professional) nor incoming on archivedCompId.
    expect(
      (await stranger.authenticated.query(api.workspace.pending.getMyPendingItems, {})).affiliations,
    ).toEqual([]);

    // Now a fresh Professional requests affiliation with compId -> incoming for compId's owner, NOT for Sales.
    const secondProf = await ownedProfessional(t, owner, null, "dr-pending-two");
    await setProfessional(t, secondProf, { profileStatus: "published", publishedAt: now });
    await owner.authenticated.mutation(api.affiliations.mutations.requestAffiliationFromProfessional, {
      professionalId: secondProf,
      companyId: compId,
    });

    expect(
      (await stranger.authenticated.query(api.workspace.pending.getMyPendingItems, {})).affiliations,
    ).toEqual([
      {
        kind: "company",
        name: "Clinic clinic-pending-aff",
        slug: "clinic-pending-aff",
        counterpartName: "Dr dr-pending-two",
      },
    ]);
    expect(
      (await salesUser.authenticated.query(api.workspace.pending.getMyPendingItems, {})).affiliations,
    ).toEqual([]);
  });
});
