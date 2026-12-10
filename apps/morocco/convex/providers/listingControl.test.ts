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
