/// <reference types="vite/client" />

import { afterEach, describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest, setTestRequestIp } from "../test.setup";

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
    if (role === null) throw new Error("Missing role " + roleKey);
    await ctx.db.insert("roleAssignments", {
      countryUserId,
      roleId: role._id,
      createdAt: Date.now(),
    });
  });
}

async function createClaimsAdmin(t: TestBackend, email = "claims@example.ma") {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const admin = await createUser(t, email);
  await assignRole(t, admin.countryUser._id, "country_admin");
  return admin;
}

async function createProfessional(
  t: TestBackend,
  slug: string,
  profileStatus:
    | "draft"
    | "published"
    | "suspended"
    | "archived" = "published",
) {
  return await t.run((ctx) =>
    ctx.db.insert("professionals", {
      slug,
      displayName: "Dr " + slug,
      profileStatus,
      verificationStatus: "unverified",
      ...(profileStatus === "published" ? { publishedAt: Date.now() } : {}),
      updatedAt: Date.now(),
    }),
  );
}

async function createCompany(
  t: TestBackend,
  slug: string,
  profileStatus:
    | "draft"
    | "published"
    | "suspended"
    | "archived" = "published",
) {
  return await t.run((ctx) =>
    ctx.db.insert("companies", {
      slug,
      displayName: "Company " + slug,
      profileStatus,
      verificationStatus: "unverified",
      ...(profileStatus === "published" ? { publishedAt: Date.now() } : {}),
      updatedAt: Date.now(),
    }),
  );
}

const professionalEvidence = {
  slug: "claim-professional",
  claimantSelfAttestation: true,
  claimantStatement:
    "I am the healthcare professional represented by this published listing.",
};

const companyEvidence = {
  slug: "claim-company",
  claimantRelationship: "authorized_representative" as const,
  claimantStatement:
    "I am authorized by this company to request access to its published listing.",
};

describe("Professional and Company claims", () => {
  it("requires authentication for candidate lookup and submission", async () => {
    const t = createConvexTest(schema);
    await expect(
      t.query(api.claims.queries.lookupProfessionalClaimCandidate, {
        slug: "claim-professional",
      }),
    ).rejects.toThrow("Authentication is required");
    await expect(
      t.mutation(api.claims.mutations.submitCompanyClaim, companyEvidence),
    ).rejects.toThrow("Authentication is required");
  });

  it("only resolves exact published candidates and exposes a minimal projection", async () => {
    const t = createConvexTest(schema);
    const claimant = await createUser(t, "candidate@example.ma");
    await createProfessional(t, "claim-professional");
    await createProfessional(t, "private-professional", "draft");

    await expect(
      claimant.authenticated.query(
        api.claims.queries.lookupProfessionalClaimCandidate,
        { slug: "claim-professional" },
      ),
    ).resolves.toEqual({
      type: "professional",
      slug: "claim-professional",
      displayName: "Dr claim-professional",
      claimable: true,
    });
    await expect(
      claimant.authenticated.query(
        api.claims.queries.lookupProfessionalClaimCandidate,
        { slug: "private-professional" },
      ),
    ).resolves.toBeNull();
    await expect(
      claimant.authenticated.query(
        api.claims.queries.lookupProfessionalClaimCandidate,
        { slug: "not-a-real-slug" },
      ),
    ).resolves.toBeNull();
  });

  it("rejects managed targets and detects any active membership role", async () => {
    const t = createConvexTest(schema);
    const claimant = await createUser(t, "managed-claimant@example.ma");
    const manager = await createUser(t, "managed-manager@example.ma");
    const professionalId = await createProfessional(t, "claim-professional");
    await t.run((ctx) =>
      ctx.db.insert("professionalMembers", {
        professionalId,
        countryUserId: manager.countryUser._id,
        role: "manager",
        status: "active",
        updatedAt: Date.now(),
      }),
    );

    await expect(
      claimant.authenticated.query(
        api.claims.queries.lookupProfessionalClaimCandidate,
        { slug: "claim-professional" },
      ),
    ).resolves.toMatchObject({ claimable: false });
    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.submitProfessionalClaim,
        professionalEvidence,
      ),
    ).rejects.toThrow("already managed");
  });

  it("requires Professional self-attestation and validates private evidence", async () => {
    const t = createConvexTest(schema);
    const claimant = await createUser(t, "attestation@example.ma");
    await createProfessional(t, "claim-professional");
    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.submitProfessionalClaim,
        { ...professionalEvidence, claimantSelfAttestation: false },
      ),
    ).rejects.toThrow("Confirm that you are the person");
    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.submitProfessionalClaim,
        {
          ...professionalEvidence,
          contactEmail: "not-an-email",
        },
      ),
    ).rejects.toThrow("valid contact email");
  });

  it("returns an existing same-claimant open claim but permits competitors", async () => {
    const t = createConvexTest(schema);
    const first = await createUser(t, "first@example.ma");
    const second = await createUser(t, "second@example.ma");
    await createProfessional(t, "claim-professional");
    const created = await first.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    const duplicate = await first.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    const competing = await second.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );

    expect(duplicate).toEqual({ ...created, created: false });
    expect(competing.claimId).not.toBe(created.claimId);
    expect(
      await t.run((ctx) => ctx.db.query("professionalClaims").collect()),
    ).toHaveLength(2);
  });

  it("keeps claimant reads private and blocks cross-account claim actions", async () => {
    const t = createConvexTest(schema);
    const first = await createUser(t, "private-first@example.ma");
    const second = await createUser(t, "private-second@example.ma");
    await createCompany(t, "claim-company");
    const created = await first.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      { ...companyEvidence, contactPhone: "+212 600 000 000" },
    );

    expect(
      await first.authenticated.query(api.claims.queries.getMyClaims, {}),
    ).toEqual([
      expect.objectContaining({
        claimId: created.claimId,
        contactPhone: "+212 600 000 000",
      }),
    ]);
    expect(
      await second.authenticated.query(api.claims.queries.getMyClaims, {}),
    ).toEqual([]);
    await expect(
      second.authenticated.mutation(
        api.claims.mutations.withdrawCompanyClaim,
        { claimId: created.claimId },
      ),
    ).rejects.toThrow("cannot be withdrawn");
  });

  it("supports request-information, claimant response, and rejection transitions", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "response@example.ma");
    await createCompany(t, "claim-company");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );

    await admin.authenticated.mutation(
      api.claims.mutations.requestCompanyClaimInformation,
      { claimId: created.claimId, message: "Please clarify your authority." },
    );
    await expect(
      admin.authenticated.mutation(api.claims.mutations.approveCompanyClaim, {
        claimId: created.claimId,
      }),
    ).rejects.toThrow("Only a pending claim");
    await claimant.authenticated.mutation(
      api.claims.mutations.respondToCompanyClaim,
      {
        claimId: created.claimId,
        response: "I am named in the company authorization letter.",
      },
    );
    await admin.authenticated.mutation(
      api.claims.mutations.rejectCompanyClaim,
      { claimId: created.claimId, reason: "Authority could not be confirmed." },
    );
    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.respondToCompanyClaim,
        { claimId: created.claimId, response: "Another response" },
      ),
    ).rejects.toThrow("cannot be updated");
    expect(
      await claimant.authenticated.query(api.claims.queries.getMyClaims, {}),
    ).toEqual([
      expect.objectContaining({
        status: "rejected",
        requestedInfoMessage: "Please clarify your authority.",
        claimantResponse: "I am named in the company authorization letter.",
        decisionReason: "Authority could not be confirmed.",
      }),
    ]);
  });

  it("allows withdrawal only while open and keeps terminal claims immutable", async () => {
    const t = createConvexTest(schema);
    const claimant = await createUser(t, "withdraw@example.ma");
    await createProfessional(t, "claim-professional");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    await claimant.authenticated.mutation(
      api.claims.mutations.withdrawProfessionalClaim,
      { claimId: created.claimId },
    );
    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.withdrawProfessionalClaim,
        { claimId: created.claimId },
      ),
    ).rejects.toThrow("cannot be withdrawn");
  });

  it("grants only the Professional owner membership on approval", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "approved-professional@example.ma");
    const professionalId = await createProfessional(t, "claim-professional");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    const result = await admin.authenticated.mutation(
      api.claims.mutations.approveProfessionalClaim,
      { claimId: created.claimId },
    );

    expect(result.outcome).toBe("approved");
    const snapshot = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      members: await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professionalId),
        )
        .collect(),
      roles: await ctx.db
        .query("roleAssignments")
        .withIndex("by_user", (index) =>
          index.eq("countryUserId", claimant.countryUser._id),
        )
        .collect(),
      permissions: await ctx.db
        .query("permissionAssignments")
        .withIndex("by_user", (index) =>
          index.eq("countryUserId", claimant.countryUser._id),
        )
        .collect(),
    }));
    expect(snapshot.members).toEqual([
      expect.objectContaining({
        countryUserId: claimant.countryUser._id,
        role: "owner",
        status: "active",
      }),
    ]);
    expect(snapshot.roles).toEqual([]);
    expect(snapshot.permissions).toEqual([]);
    expect(snapshot.professional).toMatchObject({
      profileStatus: "published",
      verificationStatus: "unverified",
    });
    await expect(
      claimant.authenticated.query(
        api.workspace.queries.getMyAccountContext,
        {},
      ),
    ).resolves.toMatchObject({
      hasAdminAccess: false,
      hasProfessionalActivities: true,
      providerActivityCount: 1,
    });
  });

  it("approves a Company claim without changing verification or claim evidence", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "approved-company@example.ma");
    const companyId = await createCompany(t, "claim-company");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );
    await admin.authenticated.mutation(api.claims.mutations.approveCompanyClaim, {
      claimId: created.claimId,
    });
    const rows = await t.run((ctx) =>
      ctx.db
        .query("companyMembers")
        .withIndex("by_company", (index) => index.eq("companyId", companyId))
        .collect(),
    );
    expect(rows).toEqual([
      expect.objectContaining({
        countryUserId: claimant.countryUser._id,
        role: "owner",
      }),
    ]);
    expect(
      await t.run((ctx) => ctx.db.get("companies", companyId)),
    ).toMatchObject({ verificationStatus: "unverified" });
    expect(
      await t.run((ctx) => ctx.db.get("companyClaims", created.claimId)),
    ).toMatchObject({
      claimantRelationship: "authorized_representative",
      claimantStatement: companyEvidence.claimantStatement,
      status: "approved",
    });
  });

  it("supersedes all competing open claims when one is approved", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const first = await createUser(t, "winner@example.ma");
    const second = await createUser(t, "competitor@example.ma");
    await createProfessional(t, "claim-professional");
    const winning = await first.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    const competing = await second.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    await admin.authenticated.mutation(
      api.claims.mutations.requestProfessionalClaimInformation,
      { claimId: competing.claimId, message: "Please add one more detail." },
    );
    await admin.authenticated.mutation(
      api.claims.mutations.approveProfessionalClaim,
      { claimId: winning.claimId },
    );

    expect(
      await t.run((ctx) =>
        ctx.db.get("professionalClaims", competing.claimId),
      ),
    ).toMatchObject({ status: "superseded" });
  });

  it("supersedes instead of granting when a target becomes managed", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "late-claimant@example.ma");
    const existingOwner = await createUser(t, "existing-owner@example.ma");
    const companyId = await createCompany(t, "claim-company");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );
    await t.run((ctx) =>
      ctx.db.insert("companyMembers", {
        companyId,
        countryUserId: existingOwner.countryUser._id,
        role: "owner",
        status: "active",
        updatedAt: Date.now(),
      }),
    );

    await expect(
      admin.authenticated.mutation(api.claims.mutations.approveCompanyClaim, {
        claimId: created.claimId,
      }),
    ).resolves.toEqual({ outcome: "superseded", membershipId: null });
    expect(
      await t.run((ctx) => ctx.db.get("companyClaims", created.claimId)),
    ).toMatchObject({ status: "superseded" });
  });

  it("reactivates a retained membership rather than inserting a duplicate", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "returning@example.ma");
    const professionalId = await createProfessional(t, "claim-professional");
    const retainedId = await t.run((ctx) =>
      ctx.db.insert("professionalMembers", {
        professionalId,
        countryUserId: claimant.countryUser._id,
        role: "manager",
        status: "archived",
        updatedAt: Date.now(),
      }),
    );
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    const approved = await admin.authenticated.mutation(
      api.claims.mutations.approveProfessionalClaim,
      { claimId: created.claimId },
    );
    expect(approved.membershipId).toBe(retainedId);
    expect(
      await t.run((ctx) => ctx.db.get("professionalMembers", retainedId)),
    ).toMatchObject({ role: "owner", status: "active" });
  });

  it("blocks inactive claimants at approval time", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "inactive@example.ma");
    await createCompany(t, "claim-company");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );
    await t.run((ctx) =>
      ctx.db.patch("countryUsers", claimant.countryUser._id, {
        status: "suspended",
      }),
    );
    await expect(
      admin.authenticated.mutation(api.claims.mutations.approveCompanyClaim, {
        claimId: created.claimId,
      }),
    ).rejects.toThrow("active Morocco Country User");
  });

  it("requires the exact claims.manage permission for review and pagination", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const claimant = await createUser(t, "queue-claimant@example.ma");
    const platformAdmin = await createUser(t, "bare-admin@example.ma");
    await assignRole(t, platformAdmin.countryUser._id, "platform_admin");
    await createProfessional(t, "claim-professional");
    await createCompany(t, "claim-company");
    await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    await claimant.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );

    await expect(
      platformAdmin.authenticated.query(
        api.claims.queries.listProfessionalClaimsAdmin,
        { paginationOpts: { cursor: null, numItems: 10 } },
      ),
    ).rejects.toThrow("permission");

    const admin = await createUser(t, "queue-admin@example.ma");
    await assignRole(t, admin.countryUser._id, "country_admin");
    const page = await admin.authenticated.query(
      api.claims.queries.listCompanyClaimsAdmin,
      {
        status: "pending_review",
        paginationOpts: { cursor: null, numItems: 1 },
      },
    );
    expect(page.page).toEqual([
      expect.objectContaining({
        type: "company",
        claimantAccountEmail: "queue-claimant@example.ma",
        status: "pending_review",
      }),
    ]);
  });

  it("does not create membership, roles, or verification on submission", async () => {
    const t = createConvexTest(schema);
    const claimant = await createUser(t, "submit-only@example.ma");
    const professionalId = await createProfessional(t, "claim-professional");
    await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );

    const snapshot = await t.run(async (ctx) => ({
      professional: await ctx.db.get("professionals", professionalId),
      members: await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional", (index) =>
          index.eq("professionalId", professionalId),
        )
        .collect(),
      roles: await ctx.db
        .query("roleAssignments")
        .withIndex("by_user", (index) =>
          index.eq("countryUserId", claimant.countryUser._id),
        )
        .collect(),
    }));
    expect(snapshot.members).toEqual([]);
    expect(snapshot.roles).toEqual([]);
    expect(snapshot.professional).toMatchObject({
      verificationStatus: "unverified",
    });
  });

  it("hides suspended and archived listings from lookup and submission", async () => {
    const t = createConvexTest(schema);
    const claimant = await createUser(t, "hidden-status@example.ma");
    await createProfessional(t, "suspended-professional", "suspended");
    await createCompany(t, "archived-company", "archived");

    await expect(
      claimant.authenticated.query(
        api.claims.queries.lookupProfessionalClaimCandidate,
        { slug: "suspended-professional" },
      ),
    ).resolves.toBeNull();
    await expect(
      claimant.authenticated.query(
        api.claims.queries.lookupCompanyClaimCandidate,
        { slug: "archived-company" },
      ),
    ).resolves.toBeNull();
    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.submitProfessionalClaim,
        { ...professionalEvidence, slug: "suspended-professional" },
      ),
    ).rejects.toThrow("Published listing not found");
    await expect(
      claimant.authenticated.mutation(api.claims.mutations.submitCompanyClaim, {
        ...companyEvidence,
        slug: "archived-company",
      }),
    ).rejects.toThrow("Published listing not found");
  });

  it("rejects a second competing approval after the first owner is granted", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const first = await createUser(t, "owner-a@example.ma");
    const second = await createUser(t, "owner-b@example.ma");
    const companyId = await createCompany(t, "claim-company");
    const winning = await first.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );
    const competing = await second.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );

    await expect(
      admin.authenticated.mutation(api.claims.mutations.approveCompanyClaim, {
        claimId: winning.claimId,
      }),
    ).resolves.toMatchObject({ outcome: "approved" });
    await expect(
      admin.authenticated.mutation(api.claims.mutations.approveCompanyClaim, {
        claimId: competing.claimId,
      }),
    ).rejects.toThrow("Only a pending claim");

    const members = await t.run((ctx) =>
      ctx.db
        .query("companyMembers")
        .withIndex("by_company", (index) => index.eq("companyId", companyId))
        .collect(),
    );
    expect(members).toEqual([
      expect.objectContaining({
        countryUserId: first.countryUser._id,
        role: "owner",
        status: "active",
      }),
    ]);
    expect(
      await t.run((ctx) => ctx.db.get("companyClaims", competing.claimId)),
    ).toMatchObject({ status: "superseded" });
  });

  it("blocks approval after withdrawal and response after rejection", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "race-claimant@example.ma");
    await createProfessional(t, "claim-professional");
    const withdrawn = await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    await claimant.authenticated.mutation(
      api.claims.mutations.withdrawProfessionalClaim,
      { claimId: withdrawn.claimId },
    );
    await expect(
      admin.authenticated.mutation(
        api.claims.mutations.approveProfessionalClaim,
        { claimId: withdrawn.claimId },
      ),
    ).rejects.toThrow("Only a pending claim");

    const rejected = await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );
    await admin.authenticated.mutation(
      api.claims.mutations.requestProfessionalClaimInformation,
      { claimId: rejected.claimId, message: "Please confirm your identity." },
    );
    await admin.authenticated.mutation(
      api.claims.mutations.rejectProfessionalClaim,
      { claimId: rejected.claimId, reason: "Identity could not be confirmed." },
    );
    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.respondToProfessionalClaim,
        { claimId: rejected.claimId, response: "Here is more information." },
      ),
    ).rejects.toThrow("cannot be updated");
  });

  it("clears a previous claimant response when more information is requested again", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "repeat-info@example.ma");
    await createCompany(t, "claim-company");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      companyEvidence,
    );
    await admin.authenticated.mutation(
      api.claims.mutations.requestCompanyClaimInformation,
      { claimId: created.claimId, message: "Please add the first detail." },
    );
    await claimant.authenticated.mutation(
      api.claims.mutations.respondToCompanyClaim,
      {
        claimId: created.claimId,
        response: "First response from the claimant.",
      },
    );
    await admin.authenticated.mutation(
      api.claims.mutations.requestCompanyClaimInformation,
      { claimId: created.claimId, message: "Please add a second detail." },
    );

    const claim = await t.run((ctx) =>
      ctx.db.get("companyClaims", created.claimId),
    );
    expect(claim).toMatchObject({
      status: "needs_more_information",
      requestedInfoMessage: "Please add a second detail.",
    });
    expect(claim?.claimantResponse).toBeUndefined();
    expect(claim?.claimantRespondedAt).toBeUndefined();
  });

  it("does not let claimants, platform admins, or country staff approve claims", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const claimant = await createUser(t, "self-approve@example.ma");
    const platformAdmin = await createUser(t, "platform-admin@example.ma");
    const staff = await createUser(t, "country-staff@example.ma");
    await assignRole(t, platformAdmin.countryUser._id, "platform_admin");
    await assignRole(t, staff.countryUser._id, "country_staff");
    await createProfessional(t, "claim-professional");
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitProfessionalClaim,
      professionalEvidence,
    );

    await expect(
      claimant.authenticated.mutation(
        api.claims.mutations.approveProfessionalClaim,
        { claimId: created.claimId },
      ),
    ).rejects.toThrow("permission");
    await expect(
      platformAdmin.authenticated.mutation(
        api.claims.mutations.approveProfessionalClaim,
        { claimId: created.claimId },
      ),
    ).rejects.toThrow("permission");
    await expect(
      staff.authenticated.mutation(
        api.claims.mutations.approveProfessionalClaim,
        { claimId: created.claimId },
      ),
    ).rejects.toThrow("permission");
  });

  it("keeps verification, listing fields, contacts, and affiliations unchanged after approval", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const claimant = await createUser(t, "unchanged@example.ma");
    const professionalId = await createProfessional(
      t,
      "affiliated-professional",
    );
    const companyId = await t.run((ctx) =>
      ctx.db.insert("companies", {
        slug: "claim-company",
        displayName: "Atlas Médical",
        profileStatus: "published",
        verificationStatus: "identity_verified",
        publishedAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );
    const affiliationId = await t.run((ctx) =>
      ctx.db.insert("professionalCompanyAffiliations", {
        professionalId,
        companyId,
        status: "active",
        initiatedBySide: "admin",
        requestedAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );
    const created = await claimant.authenticated.mutation(
      api.claims.mutations.submitCompanyClaim,
      {
        ...companyEvidence,
        contactEmail: "evidence@example.ma",
        contactPhone: "+212 600 000 001",
      },
    );
    await admin.authenticated.mutation(api.claims.mutations.approveCompanyClaim, {
      claimId: created.claimId,
    });

    const snapshot = await t.run(async (ctx) => ({
      company: await ctx.db.get("companies", companyId),
      affiliation: await ctx.db.get(
        "professionalCompanyAffiliations",
        affiliationId,
      ),
      contacts: await ctx.db
        .query("companyContactMethods")
        .withIndex("by_company", (index) => index.eq("companyId", companyId))
        .collect(),
    }));
    expect(snapshot.company).toMatchObject({
      displayName: "Atlas Médical",
      slug: "claim-company",
      profileStatus: "published",
      verificationStatus: "identity_verified",
    });
    expect(snapshot.affiliation).toMatchObject({
      professionalId,
      companyId,
      status: "active",
    });
    expect(snapshot.contacts).toEqual([]);
  });
});

describe("Claim abuse limits", () => {
  afterEach(() => setTestRequestIp(null));

  const claim = (user: Awaited<ReturnType<typeof createUser>>, kind: "professional" | "company", slug: string) =>
    kind === "professional"
      ? user.authenticated.mutation(api.claims.mutations.submitProfessionalClaim, { ...professionalEvidence, slug })
      : user.authenticated.mutation(api.claims.mutations.submitCompanyClaim, { ...companyEvidence, slug });

  it.each(["professional", "company"] as const)(
    "stops many accounts on one network from blocking the real claimant of a %s",
    async (kind) => {
      const t = createConvexTest(schema);
      const create = kind === "professional" ? createProfessional : createCompany;
      await create(t, "flooded");
      await create(t, "other");

      setTestRequestIp("203.0.113.7");
      const attackers = [];
      for (let i = 0; i < 4; i += 1) attackers.push(await createUser(t, `fake-${i}@example.ma`));
      for (const attacker of attackers.slice(0, 3)) await claim(attacker, kind, "flooded");
      await expect(claim(attackers[3]!, kind, "flooded")).rejects.toThrow("Too many claims");
      // Repeating an open claim stays a no-op, and other listings stay open.
      await expect(claim(attackers[0]!, kind, "flooded")).resolves.toMatchObject({ created: false });
      await expect(claim(attackers[3]!, kind, "other")).resolves.toMatchObject({ created: true });

      setTestRequestIp("203.0.113.8");
      const real = await createUser(t, "real@example.ma");
      await expect(claim(real, kind, "flooded")).resolves.toMatchObject({ created: true });
      const counters = await t.run((ctx) => ctx.db.query("publicRequestRateLimits").collect());
      expect(JSON.stringify(counters)).not.toContain("203.0.113");
    },
  );

  it.each(["professional", "company"] as const)("caps open %s claims per account until one is withdrawn", async (kind) => {
    const t = createConvexTest(schema);
    const create = kind === "professional" ? createProfessional : createCompany;
    const user = await createUser(t, "many@example.ma");
    for (let i = 0; i <= 10; i += 1) await create(t, `listing-${i}`);
    const first = await claim(user, kind, "listing-0");
    for (let i = 1; i < 10; i += 1) await claim(user, kind, `listing-${i}`);
    await expect(claim(user, kind, "listing-10")).rejects.toThrow("too many open claims");
    if (kind === "professional") {
      await user.authenticated.mutation(api.claims.mutations.withdrawProfessionalClaim, { claimId: first.claimId as Id<"professionalClaims"> });
    } else {
      await user.authenticated.mutation(api.claims.mutations.withdrawCompanyClaim, { claimId: first.claimId as Id<"companyClaims"> });
    }
    await expect(claim(user, kind, "listing-10")).resolves.toMatchObject({ created: true });
  });

  it("approves a claim and supersedes the rest when the listing cap is reached", async () => {
    const t = createConvexTest(schema);
    const admin = await createClaimsAdmin(t);
    const professionalId = await createProfessional(t, "full");
    const real = await createUser(t, "real@example.ma");
    const { claimId } = await claim(real, "professional", "full");
    await t.run(async (ctx) => {
      const template = (await ctx.db.get("professionalClaims", claimId as Id<"professionalClaims">))!;
      for (let i = 1; i < 200; i += 1) {
        await ctx.db.insert("professionalClaims", {
          professionalId, claimantCountryUserId: template.claimantCountryUserId, claimantSelfAttestation: true,
          status: "pending_review", claimantStatement: template.claimantStatement,
          submittedAt: template.submittedAt, updatedAt: template.updatedAt,
        });
      }
    });
    const late = await createUser(t, "late@example.ma");
    await expect(claim(late, "professional", "full")).rejects.toThrow("open-claim review limit");
    await expect(admin.authenticated.mutation(api.claims.mutations.approveProfessionalClaim, {
      claimId: claimId as Id<"professionalClaims">,
    })).resolves.toMatchObject({ outcome: "approved" });
    const open = await t.run((ctx) => ctx.db.query("professionalClaims")
      .withIndex("by_target_and_status", (q) => q.eq("professionalId", professionalId).eq("status", "pending_review"))
      .collect());
    expect(open).toEqual([]);
  });

  it("keeps claim counters for a day, then deletes them", async () => {
    const t = createConvexTest(schema);
    await createProfessional(t, "pruned");
    setTestRequestIp("203.0.113.7");
    await claim(await createUser(t, "one@example.ma"), "professional", "pruned");
    const age = (ms: number) => t.run(async (ctx) => {
      const row = (await ctx.db.query("publicRequestRateLimits").first())!;
      await ctx.db.patch("publicRequestRateLimits", row._id, { windowStart: Date.now() - ms });
    });
    const hour = 60 * 60 * 1000;
    await age(23 * hour);
    await expect(t.mutation(internal.leads.retention.pruneRateLimits, {})).resolves.toEqual({ deleted: 0 });
    await age(24 * hour);
    await expect(t.mutation(internal.leads.retention.pruneRateLimits, {})).resolves.toEqual({ deleted: 1 });
  });
});
