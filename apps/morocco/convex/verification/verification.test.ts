/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const STATEMENT =
  "I request verification of this listing and confirm the uploaded documents belong to it.";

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
    if (role === null) throw new Error("Missing role " + roleKey);
    await ctx.db.insert("roleAssignments", {
      countryUserId,
      roleId: role._id,
      createdAt: Date.now(),
    });
  });
}

async function createReviewer(t: TestBackend, email = "verify@example.ma") {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const admin = await createUser(t, email);
  await assignRole(t, admin.countryUser._id, "country_admin");
  return admin;
}

async function createProfessionalOwner(t: TestBackend, slug = "dr-verify") {
  const owner = await createUser(t, `${slug}@example.ma`);
  const professionalId = await t.run(async (ctx) => {
    const id = await ctx.db.insert("professionals", {
      slug,
      displayName: "Dr " + slug,
      profileStatus: "published",
      verificationStatus: "unverified",
      publishedAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("professionalMembers", {
      professionalId: id,
      countryUserId: owner.countryUser._id,
      role: "owner",
      status: "active",
      updatedAt: Date.now(),
    });
    return id;
  });
  return { owner, professionalId };
}

async function createCompanyOwner(t: TestBackend, slug = "company-verify") {
  const owner = await createUser(t, `${slug}@example.ma`);
  const companyId = await t.run(async (ctx) => {
    const id = await ctx.db.insert("companies", {
      slug,
      displayName: "Company " + slug,
      profileStatus: "published",
      verificationStatus: "unverified",
      publishedAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("companyMembers", {
      companyId: id,
      countryUserId: owner.countryUser._id,
      role: "owner",
      status: "active",
      updatedAt: Date.now(),
    });
    return id;
  });
  return { owner, companyId };
}

type UploadTarget =
  | { kind: "professional"; requestId: Id<"professionalVerificationRequests"> }
  | { kind: "company"; requestId: Id<"companyVerificationRequests"> };

async function storeFile(
  t: TestBackend,
  user: Awaited<ReturnType<typeof createUser>>,
  target: UploadTarget,
  type = "application/pdf",
  body = "%PDF-1.4 verification",
) {
  await user.authenticated.mutation(
    api.verification.mutations.generateVerificationUploadUrl,
    { target },
  );
  return await t.run((ctx) => ctx.storage.store(new Blob([body], { type })));
}

async function submitProfessional(
  t: TestBackend,
  owner: Awaited<ReturnType<typeof createUser>>,
  professionalId: Id<"professionals">,
  level: "identity" | "professional" = "professional",
) {
  const started = await owner.authenticated.mutation(
    api.verification.mutations.startProfessionalVerification,
    {
      professionalId,
      requestedLevel: level,
      applicantStatement: STATEMENT,
    },
  );
  const storageId = await storeFile(t, owner, { kind: "professional", requestId: started.requestId });
  await owner.authenticated.mutation(
    api.verification.mutations.attachProfessionalVerificationEvidence,
    {
      requestId: started.requestId,
      storageId,
      kind:
        level === "professional" ? "professional_license" : "identity_document",
      fileName: "license.pdf",
      contentType: "application/pdf",
    },
  );
  await owner.authenticated.mutation(
    api.verification.mutations.submitProfessionalVerification,
    { requestId: started.requestId },
  );
  return started.requestId;
}

async function submitCompany(
  t: TestBackend,
  owner: Awaited<ReturnType<typeof createUser>>,
  companyId: Id<"companies">,
  level: "identity" | "company" = "company",
) {
  const started = await owner.authenticated.mutation(
    api.verification.mutations.startCompanyVerification,
    {
      companyId,
      requestedLevel: level,
      applicantStatement: STATEMENT,
    },
  );
  const storageId = await storeFile(t, owner, { kind: "company", requestId: started.requestId });
  await owner.authenticated.mutation(
    api.verification.mutations.attachCompanyVerificationEvidence,
    {
      requestId: started.requestId,
      storageId,
      kind: level === "company" ? "company_registration" : "identity_document",
      fileName: "rc.pdf",
      contentType: "application/pdf",
    },
  );
  await owner.authenticated.mutation(
    api.verification.mutations.submitCompanyVerification,
    { requestId: started.requestId },
  );
  return started.requestId;
}

describe("Professional and Company verification", () => {
  it("requires authentication to start or review verification", async () => {
    const t = createConvexTest(schema);
    const { professionalId } = await createProfessionalOwner(t);
    await expect(
      t.mutation(api.verification.mutations.startProfessionalVerification, {
        professionalId,
        requestedLevel: "identity",
        applicantStatement: STATEMENT,
      }),
    ).rejects.toThrow("Authentication is required");
    await expect(
      t.query(api.verification.queries.listProfessionalVerificationsAdmin, {
        paginationOpts: { numItems: 10, cursor: null },
      }),
    ).rejects.toThrow("Authentication is required");
  });

  it("lets an owner submit evidence and keeps drafts hidden from admin review", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(t);
    const started = await owner.authenticated.mutation(
      api.verification.mutations.startProfessionalVerification,
      {
        professionalId,
        requestedLevel: "identity",
        applicantStatement: STATEMENT,
      },
    );
    expect(started).toMatchObject({ created: true, status: "draft" });

    const storageId = await storeFile(t, owner, { kind: "professional", requestId: started.requestId });
    await owner.authenticated.mutation(
      api.verification.mutations.attachProfessionalVerificationEvidence,
      {
        requestId: started.requestId,
        storageId,
        kind: "identity_document",
        fileName: "cin.pdf",
        contentType: "application/pdf",
      },
    );

    const adminDrafts = await reviewer.authenticated.query(
      api.verification.queries.listProfessionalVerificationsAdmin,
      { paginationOpts: { numItems: 10, cursor: null } },
    );
    expect(adminDrafts.page).toEqual([]);

    await owner.authenticated.mutation(
      api.verification.mutations.submitProfessionalVerification,
      { requestId: started.requestId },
    );

    const pending = await reviewer.authenticated.query(
      api.verification.queries.listProfessionalVerificationsAdmin,
      {
        status: "pending_review",
        paginationOpts: { numItems: 10, cursor: null },
      },
    );
    expect(pending.page).toHaveLength(1);
    expect(pending.page[0]).toMatchObject({
      type: "professional",
      requestedLevel: "identity",
      slug: "dr-verify",
    });
    expect(pending.page[0]).not.toHaveProperty("storageId");
    expect(pending.page[0]?.evidence[0]).not.toHaveProperty("storageId");
  });

  it("lets a normal-onboarding Professional owner manage a request and draft evidence", async () => {
    const t = createConvexTest(schema);
    const owner = await createUser(t, "onboarding-owner@example.ma");
    const professional = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      {
        displayName: "Onboarding Verification Owner",
        slug: "onboarding-verification-owner",
      },
    );

    const workspace = await owner.authenticated.query(
      api.verification.queries.getMyProfessionalVerification,
      { professionalId: professional.professionalId },
    );
    expect(workspace).toMatchObject({ isOwner: true, requests: [] });

    const started = await owner.authenticated.mutation(
      api.verification.mutations.startProfessionalVerification,
      {
        professionalId: professional.professionalId,
        requestedLevel: "identity",
        applicantStatement: STATEMENT,
      },
    );
    const storageId = await storeFile(t, owner, { kind: "professional", requestId: started.requestId });
    const evidenceId = await owner.authenticated.mutation(
      api.verification.mutations.attachProfessionalVerificationEvidence,
      {
        requestId: started.requestId,
        storageId,
        kind: "identity_document",
        fileName: "onboarding-owner.pdf",
        contentType: "application/pdf",
      },
    );
    await expect(
      owner.authenticated.mutation(
        api.verification.mutations.removeProfessionalVerificationEvidence,
        { evidenceId },
      ),
    ).resolves.toBeNull();
  });

  it("denies owner capability while owner and admin access coexist", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "qa-nurse-step-9",
    );
    await assignRole(t, owner.countryUser._id, "country_admin");

    const providerWorkspace = await owner.authenticated.query(
      api.professionals.selfService.getProfessionalWorkspaceBySlug,
      { slug: "qa-nurse-step-9" },
    );
    expect(providerWorkspace?.membershipRole ?? null).toBeNull();

    await expect(
      owner.authenticated.query(
        api.verification.queries.getMyProfessionalVerification,
        { professionalId },
      ),
    ).rejects.toThrow();
    await expect(
      owner.authenticated.query(
        api.verification.queries.getMyVerificationAdminAccess,
        {},
      ),
    ).resolves.toMatchObject({ displayName: "qa-nurse-step-9" });
  });

  it("does not turn admin access into Provider ownership for managed or unclaimed Professionals", async () => {
    const t = createConvexTest(schema);
    const admin = await createReviewer(t, "admin-without-ownership@example.ma");
    const { professionalId } = await createProfessionalOwner(
      t,
      "professional-owned-by-someone-else",
    );
    const unclaimedProfessionalId = await t.run((ctx) =>
      ctx.db.insert("professionals", {
        slug: "dr-unclaimed-claims-test",
        displayName: "Dr Unclaimed Claims Test",
        profileStatus: "published",
        verificationStatus: "unverified",
        publishedAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );

    for (const target of [
      {
        professionalId,
        slug: "professional-owned-by-someone-else",
      },
      {
        professionalId: unclaimedProfessionalId,
        slug: "dr-unclaimed-claims-test",
      },
    ]) {
      const providerWorkspace = await admin.authenticated.query(
        api.professionals.selfService.getProfessionalWorkspaceBySlug,
        { slug: target.slug },
      );
      expect(providerWorkspace?.membershipRole).toBeNull();
      await expect(
        admin.authenticated.query(
          api.verification.queries.getMyProfessionalVerification,
          { professionalId: target.professionalId },
        ),
      ).rejects.toThrow("active Professional membership is required");
    }
  });

  it("denies verification management after an owner membership is archived", async () => {
    const t = createConvexTest(schema);
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "archived-verification-owner",
    );
    await t.run(async (ctx) => {
      const membership = await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional_and_user", (index) =>
          index
            .eq("professionalId", professionalId)
            .eq("countryUserId", owner.countryUser._id),
        )
        .unique();
      if (membership === null) throw new Error("Missing owner membership");
      await ctx.db.patch("professionalMembers", membership._id, {
        status: "archived",
        updatedAt: Date.now(),
      });
    });

    await expect(
      owner.authenticated.query(
        api.verification.queries.getMyProfessionalVerification,
        { professionalId },
      ),
    ).rejects.toThrow("active Professional membership is required");
    await expect(
      owner.authenticated.mutation(
        api.verification.mutations.startProfessionalVerification,
        {
          professionalId,
          requestedLevel: "identity",
          applicantStatement: STATEMENT,
        },
      ),
    ).rejects.toThrow("active Professional membership is required");
  });

  it("approves professional verification atomically without changing claim, affiliation, or membership", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(t);
    const requestId = await submitProfessional(
      t,
      owner,
      professionalId,
      "professional",
    );

    const before = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      members: await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      claims: await ctx.db
        .query("professionalClaims")
        .withIndex("by_target_and_status", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      affiliations: await ctx.db
        .query("professionalCompanyAffiliations")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
    }));

    const approved = await reviewer.authenticated.mutation(
      api.verification.mutations.approveProfessionalVerification,
      { requestId },
    );
    expect(approved).toEqual({ verificationStatus: "professional_verified" });

    const after = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      members: await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      request: await ctx.db.get("professionalVerificationRequests", requestId),
    }));
    expect(after.professional).toMatchObject({
      profileStatus: "published",
      verificationStatus: "professional_verified",
      displayName: before.professional?.displayName,
    });
    expect(after.members).toEqual(before.members);
    expect(before.claims).toEqual([]);
    expect(before.affiliations).toEqual([]);
    expect(after.request?.status).toBe("approved");
  });

  it("approves company verification and never treats identity as a public badge", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, companyId } = await createCompanyOwner(t);
    const requestId = await submitCompany(t, owner, companyId, "identity");

    await reviewer.authenticated.mutation(
      api.verification.mutations.approveCompanyVerification,
      { requestId },
    );
    const company = await t.run((ctx) => ctx.db.get("companies", companyId));
    expect(company?.verificationStatus).toBe("identity_verified");

    const published = await t.query(
      api.companies.queries.getPublishedCompanyBySlug,
      { slug: "company-verify", locale: "fr" },
    );
    expect(published?.verified).toBe(false);
    expect(published).not.toHaveProperty("verificationStatus");
  });

  it("walks information-request and withdrawal transitions, and rejects invalid ones", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "dr-cycle",
    );
    const requestId = await submitProfessional(t, owner, professionalId);

    await reviewer.authenticated.mutation(
      api.verification.mutations.requestProfessionalVerificationInformation,
      { requestId, message: "Please upload a clearer license scan." },
    );
    const afterRequest = await t.run((ctx) =>
      ctx.db.get("professionalVerificationRequests", requestId),
    );
    expect(afterRequest?.status).toBe("needs_more_information");
    expect(afterRequest?.applicantResponse).toBeUndefined();

    const extra = await storeFile(t, owner, { kind: "professional", requestId: requestId }, "image/jpeg", "jpeg-bytes");
    await owner.authenticated.mutation(
      api.verification.mutations.attachProfessionalVerificationEvidence,
      {
        requestId,
        storageId: extra,
        kind: "supporting_document",
        fileName: "license-back.jpg",
        contentType: "image/jpeg",
      },
    );
    await owner.authenticated.mutation(
      api.verification.mutations.respondToProfessionalVerification,
      { requestId, response: "I uploaded a clearer scan of the license." },
    );

    await expect(
      reviewer.authenticated.mutation(
        api.verification.mutations.requestProfessionalVerificationInformation,
        { requestId, message: "Need another document please." },
      ),
    ).resolves.toBeNull();

    await owner.authenticated.mutation(
      api.verification.mutations.withdrawProfessionalVerification,
      { requestId },
    );
    await expect(
      reviewer.authenticated.mutation(
        api.verification.mutations.approveProfessionalVerification,
        { requestId },
      ),
    ).rejects.toThrow();
    const withdrawn = await t.run((ctx) =>
      ctx.db.get("professionalVerificationRequests", requestId),
    );
    expect(withdrawn?.status).toBe("withdrawn");
    const professional = await t.run((ctx) =>
      ctx.db.get("professionals", professionalId),
    );
    expect(professional?.verificationStatus).toBe("unverified");
  });

  it("rejects unauthorized review and prevents providers from changing verificationStatus", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "dr-forbid",
    );
    const requestId = await submitProfessional(t, owner, professionalId);
    const staff = await createUser(t, "staff@example.ma");
    await assignRole(t, staff.countryUser._id, "platform_admin");
    const other = await createUser(t, "other@example.ma");

    await expect(
      owner.authenticated.mutation(
        api.verification.mutations.approveProfessionalVerification,
        { requestId },
      ),
    ).rejects.toThrow();
    await expect(
      staff.authenticated.mutation(
        api.verification.mutations.approveProfessionalVerification,
        { requestId },
      ),
    ).rejects.toThrow();
    await expect(
      other.authenticated.mutation(
        api.verification.mutations.approveProfessionalVerification,
        { requestId },
      ),
    ).rejects.toThrow();

    const professional = await t.run((ctx) =>
      ctx.db.get("professionals", professionalId),
    );
    expect(professional?.verificationStatus).toBe("unverified");
  });

  it("keeps evidence private to the owner and authorized reviewers", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "dr-private",
    );
    const manager = await createUser(t, "manager@example.ma");
    await t.run(async (ctx) => {
      await ctx.db.insert("professionalMembers", {
        professionalId,
        countryUserId: manager.countryUser._id,
        role: "manager",
        status: "active",
        updatedAt: Date.now(),
      });
    });
    const requestId = await submitProfessional(t, owner, professionalId);
    const workspace = await owner.authenticated.query(
      api.verification.queries.getMyProfessionalVerification,
      { professionalId },
    );
    const evidenceId = workspace.requests[0]?.evidence?.[0]?.evidenceId;
    expect(evidenceId).toBeTruthy();

    const managerView = await manager.authenticated.query(
      api.verification.queries.getMyProfessionalVerification,
      { professionalId },
    );
    expect(managerView.isOwner).toBe(false);
    expect(managerView.requests[0]?.evidence).toBeUndefined();

    await expect(
      manager.authenticated.mutation(
        api.verification.mutations.startProfessionalVerification,
        {
          professionalId,
          requestedLevel: "identity",
          applicantStatement: STATEMENT,
        },
      ),
    ).rejects.toThrow();

    const stranger = await createUser(t, "stranger@example.ma");
    await expect(
      stranger.authenticated.action(
        api.verification.actions.downloadProfessionalVerificationEvidence,
        { evidenceId: evidenceId! },
      ),
    ).rejects.toThrow();
    await expect(
      t.action(api.verification.actions.downloadProfessionalVerificationEvidence, {
        evidenceId: evidenceId!,
      }),
    ).rejects.toThrow();

    const downloaded = await owner.authenticated.action(
      api.verification.actions.downloadProfessionalVerificationEvidence,
      { evidenceId: evidenceId! },
    );
    expect(downloaded.contentType).toBe("application/pdf");
    expect(downloaded.fileName).toBe("license.pdf");
    expect(downloaded.dataBase64.length).toBeGreaterThan(8);

    const reviewed = await reviewer.authenticated.action(
      api.verification.actions.downloadProfessionalVerificationEvidence,
      { evidenceId: evidenceId! },
    );
    expect(reviewed.fileName).toBe("license.pdf");
    void requestId;
  });

  it("rejects unsupported files, duplicate open requests, and already-verified levels", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "dr-rules",
    );
    const started = await owner.authenticated.mutation(
      api.verification.mutations.startProfessionalVerification,
      {
        professionalId,
        requestedLevel: "identity",
        applicantStatement: STATEMENT,
      },
    );
    const plain = await storeFile(t, owner, { kind: "professional", requestId: started.requestId }, "text/plain", "not-a-document");
    await expect(
      owner.authenticated.mutation(
        api.verification.mutations.attachProfessionalVerificationEvidence,
        {
          requestId: started.requestId,
          storageId: plain,
          kind: "identity_document",
          fileName: "notes.txt",
          contentType: "text/plain",
        },
      ),
    ).rejects.toThrow();

    const pdf = await storeFile(t, owner, { kind: "professional", requestId: started.requestId });
    await owner.authenticated.mutation(
      api.verification.mutations.attachProfessionalVerificationEvidence,
      {
        requestId: started.requestId,
        storageId: pdf,
        kind: "identity_document",
        fileName: "cin.pdf",
        contentType: "application/pdf",
      },
    );
    await owner.authenticated.mutation(
      api.verification.mutations.submitProfessionalVerification,
      { requestId: started.requestId },
    );
    const duplicate = await owner.authenticated.mutation(
      api.verification.mutations.startProfessionalVerification,
      {
        professionalId,
        requestedLevel: "professional",
        applicantStatement: STATEMENT,
      },
    );
    expect(duplicate).toMatchObject({
      created: false,
      requestId: started.requestId,
      status: "pending_review",
    });

    await reviewer.authenticated.mutation(
      api.verification.mutations.approveProfessionalVerification,
      { requestId: started.requestId },
    );
    await expect(
      owner.authenticated.mutation(
        api.verification.mutations.startProfessionalVerification,
        {
          professionalId,
          requestedLevel: "identity",
          applicantStatement: STATEMENT,
        },
      ),
    ).rejects.toThrow();
  });

  it("does not let company managers or claim approval change verification", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, companyId } = await createCompanyOwner(t, "claim-safe");
    const manager = await createUser(t, "sales-lead@example.ma");
    await t.run(async (ctx) => {
      await ctx.db.insert("companyMembers", {
        companyId,
        countryUserId: manager.countryUser._id,
        role: "manager",
        status: "active",
        updatedAt: Date.now(),
      });
    });
    await expect(
      manager.authenticated.mutation(
        api.verification.mutations.startCompanyVerification,
        {
          companyId,
          requestedLevel: "company",
          applicantStatement: STATEMENT,
        },
      ),
    ).rejects.toThrow();

    const requestId = await submitCompany(t, owner, companyId, "company");
    const companyBefore = await t.run((ctx) => ctx.db.get("companies", companyId));
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveCompanyVerification,
      { requestId },
    );
    const companyAfter = await t.run((ctx) => ctx.db.get("companies", companyId));
    expect(companyBefore?.profileStatus).toBe("published");
    expect(companyAfter).toMatchObject({
      profileStatus: "published",
      verificationStatus: "company_verified",
      displayName: companyBefore?.displayName,
    });
  });

  it("clears a previous applicant response when more information is requested again", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, companyId } = await createCompanyOwner(t, "info-loop");
    const requestId = await submitCompany(t, owner, companyId, "identity");
    await reviewer.authenticated.mutation(
      api.verification.mutations.requestCompanyVerificationInformation,
      { requestId, message: "Add the company registration extract." },
    );
    await owner.authenticated.mutation(
      api.verification.mutations.respondToCompanyVerification,
      { requestId, response: "The extract is now attached." },
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.requestCompanyVerificationInformation,
      { requestId, message: "The extract is still unreadable." },
    );
    const request = await t.run((ctx) =>
      ctx.db.get("companyVerificationRequests", requestId),
    );
    expect(request?.status).toBe("needs_more_information");
    expect(request?.applicantResponse).toBeUndefined();
    expect(request?.applicantRespondedAt).toBeUndefined();
    expect(request?.requestedInfoMessage).toMatch(/unreadable/);
  });
});

describe("Verification revocation", () => {
  const REASON = "Development QA revocation test.";

  it("lets an authorized admin revoke professional_verified without changing the approved request", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "dr-revoke",
    );
    const requestId = await submitProfessional(
      t,
      owner,
      professionalId,
      "professional",
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveProfessionalVerification,
      { requestId },
    );
    const before = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      members: await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      claims: await ctx.db
        .query("professionalClaims")
        .withIndex("by_target_and_status", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      affiliations: await ctx.db
        .query("professionalCompanyAffiliations")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
    }));
    expect(before.professional?.verificationStatus).toBe("professional_verified");

    const revoked = await reviewer.authenticated.mutation(
      api.verification.mutations.revokeProfessionalVerification,
      { professionalId, reason: REASON },
    );
    expect(revoked).toEqual({
      previousStatus: "professional_verified",
      verificationStatus: "unverified",
    });

    const after = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      request: await ctx.db.get("professionalVerificationRequests", requestId),
      members: await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      claims: await ctx.db
        .query("professionalClaims")
        .withIndex("by_target_and_status", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      affiliations: await ctx.db
        .query("professionalCompanyAffiliations")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professionalId),
        )
        .take(8),
      evidence: await ctx.db
        .query("professionalVerificationEvidence")
        .withIndex("by_request", (index) => index.eq("requestId", requestId))
        .take(8),
      events: await ctx.db
        .query("professionalVerificationEvents")
        .withIndex("by_professional_and_eventType", (q) =>
          q.eq("professionalId", professionalId).eq("eventType", "revocation"),
        )
        .take(8),
    }));

    expect(after.professional).toMatchObject({
      profileStatus: "published",
      verificationStatus: "unverified",
      slug: "dr-revoke",
      displayName: before.professional?.displayName,
    });
    expect(after.request?.status).toBe("approved");
    expect(after.members).toEqual(before.members);
    expect(after.claims).toEqual(before.claims);
    expect(after.affiliations).toEqual(before.affiliations);
    expect(after.evidence).toHaveLength(1);
    expect(after.events).toHaveLength(1);
    expect(after.events[0]).toMatchObject({
      eventType: "revocation",
      previousStatus: "professional_verified",
      newStatus: "unverified",
      actorCountryUserId: reviewer.countryUser._id,
      reason: REASON,
    });

    const published = await t.query(
      api.professionals.queries.getPublishedProfessionalBySlug,
      { slug: "dr-revoke", locale: "fr" },
    );
    expect(published?.slug).toBe("dr-revoke");
    expect(published).not.toHaveProperty("verificationStatus");

    await expect(
      reviewer.authenticated.mutation(
        api.verification.mutations.revokeProfessionalVerification,
        { professionalId, reason: REASON },
      ),
    ).rejects.toThrow();

    const restarted = await owner.authenticated.mutation(
      api.verification.mutations.startProfessionalVerification,
      {
        professionalId,
        requestedLevel: "professional",
        applicantStatement: STATEMENT,
      },
    );
    expect(restarted.created).toBe(true);
    expect(restarted.status).toBe("draft");
  });

  it("lets an authorized admin revoke identity_verified professionals and companies", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { professionalId, owner: professionalOwner } =
      await createProfessionalOwner(t, "dr-identity-revoke");
    const { companyId, owner: companyOwner } = await createCompanyOwner(
      t,
      "co-identity-revoke",
    );
    const professionalRequestId = await submitProfessional(
      t,
      professionalOwner,
      professionalId,
      "identity",
    );
    const companyRequestId = await submitCompany(
      t,
      companyOwner,
      companyId,
      "identity",
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveProfessionalVerification,
      { requestId: professionalRequestId },
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveCompanyVerification,
      { requestId: companyRequestId },
    );

    await reviewer.authenticated.mutation(
      api.verification.mutations.revokeProfessionalVerification,
      { professionalId, reason: REASON },
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.revokeCompanyVerification,
      { companyId, reason: REASON },
    );

    const after = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      company: await ctx.db.get("companies", companyId),
      professionalRequest: await ctx.db.get(
        "professionalVerificationRequests",
        professionalRequestId,
      ),
      companyRequest: await ctx.db.get(
        "companyVerificationRequests",
        companyRequestId,
      ),
    }));
    expect(after.professional?.verificationStatus).toBe("unverified");
    expect(after.company?.verificationStatus).toBe("unverified");
    expect(after.professionalRequest?.status).toBe("approved");
    expect(after.companyRequest?.status).toBe("approved");
  });

  it("lets an authorized admin revoke company_verified and clears the public badge", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, companyId } = await createCompanyOwner(t, "co-revoke");
    const requestId = await submitCompany(t, owner, companyId, "company");
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveCompanyVerification,
      { requestId },
    );
    const before = await t.run(async (ctx) => ({
      company: await ctx.db.get("companies", companyId),
      members: await ctx.db
        .query("companyMembers")
        .withIndex("by_company", (index) => index.eq("companyId", companyId))
        .take(8),
      claims: await ctx.db
        .query("companyClaims")
        .withIndex("by_target_and_status", (index) =>
          index.eq("companyId", companyId),
        )
        .take(8),
      affiliations: await ctx.db
        .query("professionalCompanyAffiliations")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", companyId),
        )
        .take(8),
    }));

    const revoked = await reviewer.authenticated.mutation(
      api.verification.mutations.revokeCompanyVerification,
      { companyId, reason: REASON },
    );
    expect(revoked).toEqual({
      previousStatus: "company_verified",
      verificationStatus: "unverified",
    });

    const after = await t.run(async (ctx) => ({
      company: await ctx.db.get("companies", companyId),
      request: await ctx.db.get("companyVerificationRequests", requestId),
      members: await ctx.db
        .query("companyMembers")
        .withIndex("by_company", (index) => index.eq("companyId", companyId))
        .take(8),
      claims: await ctx.db
        .query("companyClaims")
        .withIndex("by_target_and_status", (index) =>
          index.eq("companyId", companyId),
        )
        .take(8),
      affiliations: await ctx.db
        .query("professionalCompanyAffiliations")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", companyId),
        )
        .take(8),
      evidence: await ctx.db
        .query("companyVerificationEvidence")
        .withIndex("by_request", (index) => index.eq("requestId", requestId))
        .take(8),
      events: await ctx.db
        .query("companyVerificationEvents")
        .withIndex("by_company_and_eventType", (q) =>
          q.eq("companyId", companyId).eq("eventType", "revocation"),
        )
        .take(8),
    }));
    expect(after.company).toMatchObject({
      profileStatus: "published",
      verificationStatus: "unverified",
      slug: "co-revoke",
    });
    expect(after.request?.status).toBe("approved");
    expect(after.members).toEqual(before.members);
    expect(after.claims).toEqual(before.claims);
    expect(after.affiliations).toEqual(before.affiliations);
    expect(after.evidence).toHaveLength(1);
    expect(after.events[0]).toMatchObject({
      previousStatus: "company_verified",
      newStatus: "unverified",
      actorCountryUserId: reviewer.countryUser._id,
      reason: REASON,
    });

    const published = await t.query(
      api.companies.queries.getPublishedCompanyBySlug,
      { slug: "co-revoke", locale: "fr" },
    );
    expect(published?.verified).toBe(false);
  });

  it("rejects empty reasons, unverified listings, owners, managers, and unauthorized admins", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const reviewer = await createReviewer(t, "revoke-admin@example.ma");
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "dr-revoke-deny",
    );
    const manager = await createUser(t, "revoke-manager@example.ma");
    await t.run(async (ctx) => {
      await ctx.db.insert("professionalMembers", {
        professionalId,
        countryUserId: manager.countryUser._id,
        role: "manager",
        status: "active",
        updatedAt: Date.now(),
      });
    });
    const staff = await createUser(t, "revoke-staff@example.ma");
    await assignRole(t, staff.countryUser._id, "platform_admin");

    await expect(
      reviewer.authenticated.mutation(
        api.verification.mutations.revokeProfessionalVerification,
        { professionalId, reason: REASON },
      ),
    ).rejects.toThrow();

    const requestId = await submitProfessional(t, owner, professionalId);
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveProfessionalVerification,
      { requestId },
    );

    await expect(
      reviewer.authenticated.mutation(
        api.verification.mutations.revokeProfessionalVerification,
        { professionalId, reason: "" },
      ),
    ).rejects.toThrow();
    await expect(
      reviewer.authenticated.mutation(
        api.verification.mutations.revokeProfessionalVerification,
        { professionalId, reason: "   " },
      ),
    ).rejects.toThrow();
    await expect(
      owner.authenticated.mutation(
        api.verification.mutations.revokeProfessionalVerification,
        { professionalId, reason: REASON },
      ),
    ).rejects.toThrow();
    await expect(
      manager.authenticated.mutation(
        api.verification.mutations.revokeProfessionalVerification,
        { professionalId, reason: REASON },
      ),
    ).rejects.toThrow();
    await expect(
      staff.authenticated.mutation(
        api.verification.mutations.revokeProfessionalVerification,
        { professionalId, reason: REASON },
      ),
    ).rejects.toThrow();

    const stillVerified = await t.run((ctx) =>
      ctx.db.get("professionals", professionalId),
    );
    expect(stillVerified?.verificationStatus).toBe("professional_verified");
  });

  it("keeps two approved requests historical while current listing status drives revocation", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(
      t,
      "dr-history",
    );
    const professionalRequestId = await submitProfessional(
      t,
      owner,
      professionalId,
      "professional",
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveProfessionalVerification,
      { requestId: professionalRequestId },
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.revokeProfessionalVerification,
      { professionalId, reason: REASON },
    );
    const identityRequestId = await submitProfessional(
      t,
      owner,
      professionalId,
      "identity",
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveProfessionalVerification,
      { requestId: identityRequestId },
    );

    const approved = await reviewer.authenticated.query(
      api.verification.queries.listProfessionalVerificationsAdmin,
      {
        status: "approved",
        paginationOpts: { numItems: 10, cursor: null },
      },
    );
    expect(approved.page).toHaveLength(2);
    expect(
      approved.page.every(
        (row) =>
          row.professionalId === professionalId &&
          row.status === "approved" &&
          row.listingVerificationStatus === "identity_verified",
      ),
    ).toBe(true);
    expect(approved.page.some((row) => row.requestedLevel === "professional")).toBe(
      true,
    );
    expect(approved.page.some((row) => row.requestedLevel === "identity")).toBe(
      true,
    );
    expect(approved.page[0]?.listingRevocationEvents).toHaveLength(1);
    expect(approved.page[0]?.listingRevocationEvents[0]).toMatchObject({
      previousStatus: "professional_verified",
      newStatus: "unverified",
      reason: REASON,
    });

    await reviewer.authenticated.mutation(
      api.verification.mutations.revokeProfessionalVerification,
      {
        professionalId,
        reason: "Development QA identity revocation test.",
      },
    );
    const after = await reviewer.authenticated.query(
      api.verification.queries.listProfessionalVerificationsAdmin,
      {
        status: "approved",
        paginationOpts: { numItems: 10, cursor: null },
      },
    );
    expect(
      after.page.every(
        (row) =>
          row.status === "approved" &&
          row.listingVerificationStatus === "unverified",
      ),
    ).toBe(true);
    expect(after.page[0]?.listingRevocationEvents).toHaveLength(2);

    const { companyId, owner: companyOwner } = await createCompanyOwner(
      t,
      "co-history",
    );
    const companyRequestId = await submitCompany(
      t,
      companyOwner,
      companyId,
      "company",
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveCompanyVerification,
      { requestId: companyRequestId },
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.revokeCompanyVerification,
      { companyId, reason: REASON },
    );
    const companyIdentityId = await submitCompany(
      t,
      companyOwner,
      companyId,
      "identity",
    );
    await reviewer.authenticated.mutation(
      api.verification.mutations.approveCompanyVerification,
      { requestId: companyIdentityId },
    );
    const companyApproved = await reviewer.authenticated.query(
      api.verification.queries.listCompanyVerificationsAdmin,
      {
        status: "approved",
        paginationOpts: { numItems: 10, cursor: null },
      },
    );
    expect(companyApproved.page).toHaveLength(2);
    expect(
      companyApproved.page.every(
        (row) =>
          row.companyId === companyId &&
          row.status === "approved" &&
          row.listingVerificationStatus === "identity_verified",
      ),
    ).toBe(true);
  });
});

describe("Verification limits and draft privacy", () => {
  it("revokes a verification however long the listing's history is", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { professionalId } = await createProfessionalOwner(t);
    const { companyId } = await createCompanyOwner(t);
    await t.run(async (ctx) => {
      const event = {
        eventType: "revocation" as const, previousStatus: "identity_verified" as const, newStatus: "unverified" as const,
        actorCountryUserId: reviewer.countryUser._id, reason: "Earlier revocation", createdAt: Date.now(),
      };
      for (let i = 0; i < 85; i += 1) {
        await ctx.db.insert("professionalVerificationEvents", { professionalId, ...event });
        await ctx.db.insert("companyVerificationEvents", { companyId, ...event });
      }
      await ctx.db.patch("professionals", professionalId, { verificationStatus: "professional_verified" });
      await ctx.db.patch("companies", companyId, { verificationStatus: "company_verified" });
    });
    await expect(reviewer.authenticated.mutation(api.verification.mutations.revokeProfessionalVerification, {
      professionalId, reason: "Licence withdrawn",
    })).resolves.toMatchObject({ verificationStatus: "unverified" });
    await expect(reviewer.authenticated.mutation(api.verification.mutations.revokeCompanyVerification, {
      companyId, reason: "Registration withdrawn",
    })).resolves.toMatchObject({ verificationStatus: "unverified" });
  });

  it("lists the newest requests, with the open one, after more than 40", async () => {
    const t = createConvexTest(schema);
    const { owner, professionalId } = await createProfessionalOwner(t);
    const { owner: companyOwner, companyId } = await createCompanyOwner(t);
    await t.run(async (ctx) => {
      const now = Date.now();
      const closed = { status: "withdrawn" as const, requestedLevel: "identity" as const, applicantStatement: STATEMENT, withdrawnAt: now, createdAt: now, updatedAt: now };
      for (let i = 0; i < 45; i += 1) {
        await ctx.db.insert("professionalVerificationRequests", { professionalId, submittedByCountryUserId: owner.countryUser._id, ...closed });
        await ctx.db.insert("companyVerificationRequests", { companyId, submittedByCountryUserId: companyOwner.countryUser._id, ...closed });
      }
    });
    const professionalRequest = await submitProfessional(t, owner, professionalId);
    const companyRequest = await submitCompany(t, companyOwner, companyId);
    const professional = await owner.authenticated.query(api.verification.queries.getMyProfessionalVerification, { professionalId });
    const company = await companyOwner.authenticated.query(api.verification.queries.getMyCompanyVerification, { companyId });
    expect(professional.requests).toHaveLength(40);
    expect(professional.requests.map(({ requestId }) => requestId)).toContain(professionalRequest);
    expect(company.requests).toHaveLength(40);
    expect(company.requests.map(({ requestId }) => requestId)).toContain(companyRequest);
  });

  it("refuses reviewers draft evidence until the owner submits it", async () => {
    const t = createConvexTest(schema);
    const reviewer = await createReviewer(t);
    const { owner, professionalId } = await createProfessionalOwner(t);
    const { owner: companyOwner, companyId } = await createCompanyOwner(t);
    const professionalRequest = await submitProfessional(t, owner, professionalId);
    const companyRequest = await submitCompany(t, companyOwner, companyId);
    const setStatus = (status: "draft" | "pending_review") => t.run(async (ctx) => {
      await ctx.db.patch("professionalVerificationRequests", professionalRequest, { status });
      await ctx.db.patch("companyVerificationRequests", companyRequest, { status });
    });
    const [professionalEvidence, companyEvidence] = await t.run(async (ctx) => [
      (await ctx.db.query("professionalVerificationEvidence").withIndex("by_request", (q) => q.eq("requestId", professionalRequest)).first())!,
      (await ctx.db.query("companyVerificationEvidence").withIndex("by_request", (q) => q.eq("requestId", companyRequest)).first())!,
    ] as const);
    const professional = (user: typeof reviewer) => user.authenticated.query(
      internal.verification.internal.authorizeProfessionalEvidenceDownload, { evidenceId: professionalEvidence._id },
    );
    const company = (user: typeof reviewer) => user.authenticated.query(
      internal.verification.internal.authorizeCompanyEvidenceDownload, { evidenceId: companyEvidence._id },
    );

    await setStatus("draft");
    await expect(professional(reviewer)).rejects.toThrow("membership is required");
    await expect(company(reviewer)).rejects.toThrow("membership is required");
    await expect(professional(owner)).resolves.toMatchObject({ fileName: "license.pdf" });
    await expect(company(companyOwner)).resolves.toMatchObject({ fileName: "rc.pdf" });

    await setStatus("pending_review");
    await expect(professional(reviewer)).resolves.toMatchObject({ fileName: "license.pdf" });
    await expect(company(reviewer)).resolves.toMatchObject({ fileName: "rc.pdf" });
  });
});
