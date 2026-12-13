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
  it("finds existing published listings to claim without exposing drafts or member information", async () => {
    const t = createConvexTest(schema);
    const claimant = await createAuthenticatedCountryUser(
      t,
      "claim-search@example.ma",
    );
    const manager = await createAuthenticatedCountryUser(
      t,
      "claim-search-manager@example.ma",
    );
    const now = Date.now();

    await t.run(async (ctx) => {
      const published = {
        profileStatus: "published" as const,
        verificationStatus: "unverified" as const,
        publishedAt: now,
        updatedAt: now,
      };
      await ctx.db.insert("professionals", {
        ...published,
        slug: "dr-123",
        displayName: "Dr Salma Atlas",
      });
      const companyId = await ctx.db.insert("companies", {
        ...published,
        slug: "company-123",
        displayName: "Atlas Santé",
      });
      await ctx.db.insert("companies", {
        slug: "private-company",
        displayName: "Atlas Santé Private",
        profileStatus: "draft",
        verificationStatus: "unverified",
        updatedAt: now,
      });
      await ctx.db.insert("companyMembers", {
        companyId,
        countryUserId: manager.countryUser._id,
        role: "manager",
        status: "active",
        updatedAt: now,
      });
    });

    const search = api.claims.queries.searchClaimCandidates;
    const companySearch = { type: "company" as const, search: "Atlas" };
    await expect(
      t.query(search, companySearch),
    ).rejects.toThrow("Authentication is required");
    await expect(
      claimant.authenticated.query(search, {
        type: "professional",
        search: " Salma ",
      }),
    ).resolves.toEqual([
      {
        type: "professional",
        slug: "dr-123",
        displayName: "Dr Salma Atlas",
        claimable: true,
      },
    ]);
    const company = {
      type: "company",
      slug: "company-123",
      displayName: "Atlas Santé",
      claimable: false,
    };
    await expect(
      claimant.authenticated.query(search, companySearch),
    ).resolves.toEqual([company]);
    await expect(
      claimant.authenticated.query(search, {
        ...companySearch,
        search: "company-123",
      }),
    ).resolves.toEqual([company]);
  });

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

  it("clears an explicitly removed profile translation and preserves the other languages", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createAuthenticatedCountryUser(
      t,
      "profile-edit@example.ma",
    );
    const { professionalId } = await authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { slug: "profile-edit", displayName: "Professional edit" },
    );
    const { companyId } = await authenticated.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { slug: "company-edit", displayName: "Company edit" },
    );
    const updateProfessional = api.professionals.mutations.updateProfessionalProfile;
    const updateCompany = api.companies.mutations.updateCompanyProfile;
    await authenticated.mutation(updateProfessional, {
      professionalId, headlineEn: "English headline", headlineFr: "Titre",
    });
    await authenticated.mutation(updateCompany, {
      companyId, descriptionEn: "English description", descriptionFr: "Description française",
    });

    await authenticated.mutation(updateProfessional, { professionalId, headlineFr: null });
    await authenticated.mutation(updateCompany, { companyId, descriptionFr: null });
    const [professional, company] = await t.run((ctx) => Promise.all([
      ctx.db.get("professionals", professionalId),
      ctx.db.get("companies", companyId),
    ]));
    expect(professional).toMatchObject({ headlineEn: "English headline" });
    expect(company).toMatchObject({ descriptionEn: "English description" });
    expect(professional).not.toHaveProperty("headlineFr");
    expect(company).not.toHaveProperty("descriptionFr");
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

  it("preserves a contact after a failed edit and archives it after removal", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createAuthenticatedCountryUser(
      t,
      "contact-edit@example.ma",
    );
    const { professionalId } = await authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { slug: "contact-edit", displayName: "Contact edit" },
    );
    const contactMethodId = await authenticated.mutation(
      api.professionals.contacts.addContactMethod,
      { professionalId, type: "phone", value: "+212612345678", isPublic: false },
    );
    const edit = api.professionals.contacts.updateContactMethod;
    await authenticated.mutation(edit, {
      contactMethodId,
      value: "+212612345679",
      isPrimary: true,
    });
    await expect(
      authenticated.mutation(edit, { contactMethodId, value: "06123" }),
    ).rejects.toThrow("INVALID_PHONE");
    expect(await t.run((ctx) => ctx.db.get("professionalContactMethods", contactMethodId))).toMatchObject({
      value: "+212612345679",
      isPrimary: true,
      isPublic: false,
      status: "active",
    });

    await authenticated.mutation(api.professionals.contacts.archiveContactMethod, { contactMethodId });
    expect(await t.run((ctx) => ctx.db.get("professionalContactMethods", contactMethodId))).toMatchObject({
      status: "archived",
    });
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
        { professionalId: created.professionalId, expectedRevision: "any" },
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

describe("Professional listing overview", () => {
  it("scopes the admin overview and paginates only activity the admin may review", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "professional-detail");
    const reviewer = await createAuthenticatedCountryUser(t, "reviewer-detail@example.ma");
    const claimsOnly = await createAuthenticatedCountryUser(t, "claims-detail@example.ma");
    await t.run(async (ctx) => {
      const grants = [
        { countryUserId: reviewer.countryUser._id, key: "professionals.manage" },
        { countryUserId: claimsOnly.countryUser._id, key: "claims.manage" },
      ];
      for (const { countryUserId, key } of grants) {
        const permission = await ctx.db.query("permissions").withIndex("by_key", (index) => index.eq("key", key)).unique();
        if (!permission) throw new Error("Missing permission " + key);
        await ctx.db.insert("permissionAssignments", { countryUserId, permissionId: permission._id, grantedBy: admin.countryUser._id, createdAt: Date.now() });
      }
    });
    const professionalId = await admin.authenticated.mutation(api.professionals.mutations.createProfessional, {
      slug: "overview-professional", displayName: "Overview Professional", headlineEn: "Headline EN",
    });
    const otherId = await admin.authenticated.mutation(api.professionals.mutations.createProfessional, {
      slug: "other-overview-professional", displayName: "Other Professional",
    });
    const now = Date.now();
    const [firstClaim, secondClaim, submittedVerification] = await t.run(async (ctx) => {
      await ctx.db.patch("professionals", professionalId, { profileStatus: "published", publishedAt: now });
      const claim = {
        claimantCountryUserId: claimsOnly.countryUser._id,
        claimantSelfAttestation: true as const,
        claimantStatement: "Applicant statement available in Claims",
        contactEmail: "claimant@example.ma",
        submittedAt: now,
        updatedAt: now,
      };
      const first = await ctx.db.insert("professionalClaims", { ...claim, professionalId, status: "rejected" });
      const second = await ctx.db.insert("professionalClaims", { ...claim, professionalId, status: "pending_review" });
      await ctx.db.insert("professionalClaims", { ...claim, professionalId: otherId, status: "pending_review" });
      const request = {
        professionalId,
        submittedByCountryUserId: reviewer.countryUser._id,
        requestedLevel: "identity" as const,
        applicantStatement: "Applicant statement available in Verification",
        createdAt: now,
        updatedAt: now,
      };
      await ctx.db.insert("professionalVerificationRequests", { ...request, status: "draft" });
      const submitted = await ctx.db.insert("professionalVerificationRequests", { ...request, status: "pending_review", submittedAt: now });
      return [first, second, submitted];
    });

    const overview = api.professionals.queries.getProfessionalOverviewAdmin;
    const history = api.professionals.queries.listProfessionalHistoryAdmin;
    const overviewArgs = { slug: "overview-professional", locale: "en" as const };
    const historyArgs = { professionalId, kind: "claims" as const, paginationOpts: { numItems: 1, cursor: null } };
    await expect(claimsOnly.authenticated.query(overview, overviewArgs)).rejects.toThrow("permission");
    await expect(claimsOnly.authenticated.query(history, historyArgs)).rejects.toThrow("permission");
    await expect(reviewer.authenticated.query(overview, overviewArgs)).resolves.toMatchObject({
      professionalId, profileStatus: "published", headline: "Headline EN",
      verificationStatus: "unverified", canBrowsePublished: false, historyKinds: ["status", "media"],
    });
    await expect(reviewer.authenticated.query(history, historyArgs)).rejects.toThrow("permission");

    const claimsPage = await admin.authenticated.query(history, historyArgs);
    expect(claimsPage.page).toEqual([{ _id: secondClaim, kind: "claims", status: "pending_review", updatedAt: now }]);
    const nextClaimsPage = await admin.authenticated.query(history, {
      ...historyArgs,
      paginationOpts: { ...historyArgs.paginationOpts, cursor: claimsPage.continueCursor },
    });
    expect(nextClaimsPage.page).toEqual([{ _id: firstClaim, kind: "claims", status: "rejected", updatedAt: now, eventId: firstClaim }]);
    await expect(admin.authenticated.query(history, {
      professionalId, kind: "verification", paginationOpts: { numItems: 10, cursor: null },
    })).resolves.toMatchObject({ page: [{ _id: submittedVerification, status: "pending_review", level: "identity" }] });
  });
});

describe("Company publication review", () => {
  it("lets a delegated publisher review public fields and publish a pending listing", async () => {
    const t = createConvexTest(schema);
    const admin = (await createCountryAdmin(t, "company-listings")).authenticated;
    const owner = (await createAuthenticatedCountryUser(t, "company-owner@example.ma")).authenticated;
    const reviewer = await createAuthenticatedCountryUser(t, "company-reviewer@example.ma");
    await t.run(async (ctx) => {
      const permission = await ctx.db.query("permissions")
        .withIndex("by_key", (q) => q.eq("key", "companies.publish"))
        .unique();
      if (!permission) throw new Error("Missing Company publication permission");
      await ctx.db.insert("permissionAssignments", {
        countryUserId: reviewer.countryUser._id,
        permissionId: permission._id,
        grantedBy: reviewer.countryUser._id,
        createdAt: Date.now(),
      });
    });
    const publisher = reviewer.authenticated;

    const slug = "atlas-review";
    const { companyId } = await owner.mutation(api.companies.selfService.createMyCompanyProfile, {
      displayName: "Atlas Clinic",
      slug,
    });
    await owner.mutation(api.companies.selfService.createMyCompanyProfile, {
      displayName: "Atlas Draft",
      slug: "atlas-draft",
    });
    await owner.mutation(api.companies.mutations.updateCompanyProfile, {
      companyId,
      headlineEn: "Home healthcare",
      headlineFr: "Soins à domicile",
    });
    await owner.mutation(api.companies.contacts.addCompanyContactMethod, {
      companyId, type: "email", value: "private-office@example.ma", isPublic: false,
    });
    await owner.mutation(api.companies.contacts.addCompanyContactMethod, {
      companyId, type: "email", value: "public-office@example.ma", isPublic: true,
    });
    await owner.mutation(api.companies.selfService.submitMyCompanyForReview, { companyId });

    const paginationOpts = { numItems: 10, cursor: null };
    const previewArgs = { slug, locale: "en" as const };
    const list = api.companies.queries.listCompaniesPendingReviewAdmin;
    const listPublished = api.companies.queries.listCompanies;
    const publishedArgs = { paginationOpts, profileStatus: "published" as const };
    const getReview = api.companies.queries.getCompanyPublicationReviewBySlug;
    const publish = api.companies.mutations.publishCompanyFromReview;

    await expect(t.query(list, { paginationOpts })).rejects.toThrow();
    await expect(publisher.query(listPublished, { ...publishedArgs, search: "Atlas" })).rejects.toThrow();
    await expect(admin.query(listPublished, { ...publishedArgs, search: "Atlas" })).resolves.toMatchObject({ page: [] });
    await expect(owner.query(getReview, previewArgs)).rejects.toThrow();
    expect((await publisher.query(list, { paginationOpts, search: "Atlas" })).page.map((row) => row.slug)).toEqual([slug]);
    const manyTerms = ["Atlas", ...Array.from({ length: 17 }, (_, i) => `word${i}`)].join(" ");
    await expect(publisher.query(list, { paginationOpts, search: manyTerms })).resolves.toHaveProperty("page");
    await expect(publisher.query(list, { paginationOpts, search: "…" })).resolves.toMatchObject({ page: [] });
    const originalReview = await publisher.query(getReview, previewArgs);
    expect(originalReview).toMatchObject({
      companyId, slug, headline: "Home healthcare", profileStatus: "pending_review", verified: false,
      verificationStatus: "unverified", canBrowsePublished: false, historyKinds: [],
      contactMethods: [{ type: "email", value: "public-office@example.ma" }],
    });
    await expect(publisher.query(getReview, { slug, locale: "ar" })).resolves.toMatchObject({ headline: null });
    await expect(publisher.query(getReview, { ...previewArgs, slug: "missing-review" })).resolves.toBeNull();
    await expect(t.query(api.companies.queries.getPublishedCompanyBySlug, previewArgs)).resolves.toBeNull();

    const originalPublishArgs = { companyId, locale: previewArgs.locale, expectedRevision: originalReview!.revision };
    await expect(owner.mutation(publish, originalPublishArgs)).rejects.toThrow();
    await owner.mutation(api.companies.contacts.addCompanyContactMethod, {
      companyId, type: "phone", value: "+212611222333", isPublic: true,
    });
    await expect(publisher.mutation(publish, originalPublishArgs)).rejects.toThrow("COMPANY_REVIEW_CHANGED");
    await expect(t.query(api.companies.queries.getPublishedCompanyBySlug, previewArgs)).resolves.toBeNull();

    const currentReview = await publisher.query(getReview, previewArgs);
    const publishArgs = { ...originalPublishArgs, expectedRevision: currentReview!.revision };
    await expect(publisher.mutation(publish, publishArgs)).resolves.toBe("published");
    await expect(t.query(api.companies.queries.getPublishedCompanyBySlug, previewArgs)).resolves.toMatchObject({
      slug, headline: "Home healthcare", verified: false,
    });
    await expect(publisher.query(list, { paginationOpts })).resolves.toMatchObject({ page: [] });
    await expect(admin.query(listPublished, publishedArgs)).resolves.toMatchObject({
      page: [{ slug, profileStatus: "published" }],
    });
    await expect(admin.query(listPublished, { ...publishedArgs, search: "  Atlas " })).resolves.toMatchObject({
      page: [{ slug, profileStatus: "published" }],
    });
    await expect(admin.query(listPublished, { ...publishedArgs, search: "Draft" })).resolves.toMatchObject({ page: [] });
    await expect(admin.query(listPublished, { ...publishedArgs, search: manyTerms })).resolves.toHaveProperty("page");
    await expect(admin.query(listPublished, { ...publishedArgs, search: "…" })).resolves.toMatchObject({ page: [] });
    const published = await publisher.query(getReview, previewArgs);
    expect(published?.profileStatus).toBe("published");
    await expect(publisher.mutation(publish, publishArgs)).resolves.toBe("already_published");
    await expect(publisher.query(getReview, previewArgs)).resolves.toEqual(published);
  });

  it("paginates company activity by listing and enforces the matching review permissions", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "company-history");
    const owner = await createAuthenticatedCountryUser(t, "company-history-owner@example.ma");
    const reviewer = await createAuthenticatedCountryUser(t, "company-history-reviewer@example.ma");
    const create = api.companies.selfService.createMyCompanyProfile;
    const slug = "company-activity";
    const { companyId } = await owner.authenticated.mutation(create, { displayName: "Company Activity", slug });
    const { companyId: otherCompanyId } = await owner.authenticated.mutation(create, {
      displayName: "Other Company", slug: "other-company-activity",
    });

    async function grant(key: "companies.publish" | "companies.manage" | "claims.manage") {
      await t.run(async (ctx) => {
        const permission = await ctx.db.query("permissions").withIndex("by_key", (index) => index.eq("key", key)).unique();
        if (!permission) throw new Error("Missing permission " + key);
        await ctx.db.insert("permissionAssignments", {
          countryUserId: reviewer.countryUser._id, permissionId: permission._id,
          grantedBy: admin.countryUser._id, createdAt: Date.now(),
        });
      });
    }
    await grant("companies.publish");
    await grant("claims.manage");

    const now = Date.now();
    const { decided, pending, submitted } = await t.run(async (ctx) => {
      const claim = {
        claimantCountryUserId: reviewer.countryUser._id,
        claimantRelationship: "manager" as const,
        claimantStatement: "Private claim statement",
        submittedAt: now,
        updatedAt: now,
      };
      const decided = await ctx.db.insert("companyClaims", { ...claim, companyId, status: "approved" });
      const pending = await ctx.db.insert("companyClaims", { ...claim, companyId, status: "pending_review" });
      await ctx.db.insert("companyClaims", { ...claim, companyId: otherCompanyId, status: "pending_review" });
      const request = {
        companyId,
        submittedByCountryUserId: owner.countryUser._id,
        requestedLevel: "company" as const,
        applicantStatement: "Private verification statement",
        createdAt: now,
        updatedAt: now,
      };
      await ctx.db.insert("companyVerificationRequests", { ...request, status: "draft" });
      const submitted = await ctx.db.insert("companyVerificationRequests", { ...request, status: "pending_review", submittedAt: now });
      return { decided, pending, submitted };
    });

    const detail = api.companies.queries.getCompanyPublicationReviewBySlug;
    const history = api.companies.queries.listCompanyHistoryAdmin;
    const detailArgs = { slug, locale: "en" as const };
    const paginationOpts = { cursor: null, numItems: 1 };
    const claims = { companyId, kind: "claims" as const, paginationOpts };
    await expect(owner.authenticated.query(history, claims)).rejects.toThrow("permission");
    await expect(reviewer.authenticated.query(detail, detailArgs)).resolves.toMatchObject({ historyKinds: [] });
    await expect(reviewer.authenticated.query(history, claims)).rejects.toThrow("permission");
    await grant("companies.manage");
    await expect(reviewer.authenticated.query(detail, detailArgs)).resolves.toMatchObject({
      companyId, profileStatus: "draft", canBrowsePublished: true, historyKinds: ["claims", "status", "media"],
    });
    await expect(reviewer.authenticated.query(history, { ...claims, kind: "verification" })).rejects.toThrow("permission");

    const first = await reviewer.authenticated.query(history, claims);
    expect(first.page).toEqual([{ _id: pending, kind: "claims", status: "pending_review", updatedAt: now }]);
    const second = await reviewer.authenticated.query(history, {
      ...claims, paginationOpts: { ...paginationOpts, cursor: first.continueCursor },
    });
    expect(second.page).toEqual([{ _id: decided, kind: "claims", status: "approved", updatedAt: now, eventId: decided }]);
    await expect(admin.authenticated.query(history, {
      companyId, kind: "verification", paginationOpts: { cursor: null, numItems: 10 },
    })).resolves.toMatchObject({ page: [{ _id: submitted, status: "pending_review", level: "company" }] });
    await expect(admin.authenticated.query(history, { companyId, kind: "members", paginationOpts })).resolves.toMatchObject({
      page: [{ kind: "members", name: owner.countryUser.displayName, role: "owner", status: "active" }],
    });
  });

  it("rejects publication after an edit or withdrawal and resubmission", async () => {
    const t = createConvexTest(schema);
    const admin = (await createCountryAdmin(t, "withdraw-company-review")).authenticated;
    const owner = (await createAuthenticatedCountryUser(t, "withdrawing-company@example.ma")).authenticated;
    const slug = "withdrawn-company-review";
    const { companyId } = await owner.mutation(api.companies.selfService.createMyCompanyProfile, {
      displayName: "Withdrawn Company", slug,
    });
    const locale = "en" as const;
    const getReview = api.companies.queries.getCompanyPublicationReviewBySlug;
    const publish = api.companies.mutations.publishCompanyFromReview;
    const submit = api.companies.selfService.submitMyCompanyForReview;
    await owner.mutation(submit, { companyId });
    const original = await admin.query(getReview, { slug, locale });
    await owner.mutation(api.companies.mutations.updateCompanyProfile, { companyId, headlineEn: "Updated headline" });
    await expect(admin.mutation(publish, { companyId, locale, expectedRevision: original!.revision }))
      .rejects.toThrow("COMPANY_REVIEW_CHANGED");

    const edited = await admin.query(getReview, { slug, locale });
    const editedArgs = { companyId, locale, expectedRevision: edited!.revision };
    await owner.mutation(api.companies.selfService.withdrawMyCompanyFromReview, { companyId });
    await expect(admin.mutation(publish, editedArgs)).rejects.toThrow("Only a Company awaiting review");
    await owner.mutation(submit, { companyId });
    await expect(admin.mutation(publish, editedArgs)).rejects.toThrow("COMPANY_REVIEW_CHANGED");
    await expect(t.query(api.companies.queries.getPublishedCompanyBySlug, { slug, locale: "en" })).resolves.toBeNull();
  });
});

describe("Professional settings assignment edits", () => {
  it("replaces catalog selections and reuses archived assignments without creating duplicates", async () => {
    const t = createConvexTest(schema);
    const owner = (await createAuthenticatedCountryUser(t, "table-assignment@example.ma")).authenticated;
    const other = (await createAuthenticatedCountryUser(t, "table-other@example.ma")).authenticated;
    const slug = "table-assignments";
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Settings table", slug },
    );
    const { serviceCategoryId, homeCare, nursing, french, arabic } = await t.run(async (ctx) => {
      const record = (slug: string) => ({
        key: slug, slug, nameFr: slug, nameEn: slug, nameAr: slug,
        status: "active" as const, updatedAt: Date.now(),
      });
      const serviceCategoryId = await ctx.db.insert("serviceCategories", record("care"));
      const homeCare = await ctx.db.insert("services", { ...record("home-care"), serviceCategoryId });
      const nursing = await ctx.db.insert("services", { ...record("nursing"), serviceCategoryId });
      const french = await ctx.db.insert("languages", record("french"));
      const arabic = await ctx.db.insert("languages", record("arabic"));
      return { serviceCategoryId, homeCare, nursing, french, arabic };
    });
    const relations = api.professionals.relations;
    const serviceAssignment = await owner.mutation(relations.assignService, { professionalId, serviceId: homeCare });
    const nursingAssignment = await owner.mutation(relations.assignService, { professionalId, serviceId: nursing });
    const languageAssignment = await owner.mutation(relations.assignLanguage, { professionalId, languageId: french });
    const updateService = { professionalId, assignmentId: serviceAssignment, expectedServiceId: homeCare, serviceId: nursing };
    const updateLanguage = { professionalId, assignmentId: languageAssignment, expectedLanguageId: french, languageId: arabic };

    await expect(other.mutation(relations.updateServiceAssignment, updateService)).rejects.toThrow("FORBIDDEN");
    await expect(owner.mutation(relations.updateServiceAssignment, updateService)).rejects.toThrow("DUPLICATE_PROFESSIONAL_SERVICE");
    await owner.mutation(relations.removeService, { professionalId, serviceId: nursing });
    await owner.mutation(relations.updateServiceAssignment, updateService);
    await owner.mutation(relations.updateLanguageAssignment, updateLanguage);
    await expect(owner.mutation(relations.updateLanguageAssignment, updateLanguage)).rejects.toThrow("SETTINGS_ENTRY_CHANGED");

    const query = api.professionals.selfService.getProfessionalWorkspaceBySlug;
    const table = await owner.query(query, { slug });
    expect(table?.services).toMatchObject([{ assignmentId: nursingAssignment, serviceId: nursing, serviceCategoryId }]);
    expect(table?.languages).toMatchObject([{ assignmentId: languageAssignment, languageId: arabic }]);
    await owner.mutation(relations.removeLanguage, { professionalId, languageId: arabic });
    expect((await owner.query(query, { slug }))?.languages).toEqual([]);
  });

  it("edits a service area's scope and returns the saved row in the workspace", async () => {
    const t = createConvexTest(schema);
    const admin = (await createCountryAdmin(t, "coverage-table")).authenticated;
    const owner = (await createAuthenticatedCountryUser(t, "coverage-table@example.ma")).authenticated;
    const city = await createHierarchy(admin, "coverage-place");
    const slug = "coverage-table";
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Coverage table", slug },
    );
    const coverage = api.professionals.coverage;
    const areaId = await owner.mutation(coverage.addServiceArea, { professionalId, ...city, scopeLevel: "city" });
    const regionAreaId = await owner.mutation(coverage.addServiceArea, {
      professionalId, regionId: city.regionId, scopeLevel: "region",
    });
    const getWorkspace = api.professionals.selfService.getProfessionalWorkspaceBySlug;
    const initial = (await owner.query(getWorkspace, { slug }))?.serviceAreas.find(({ serviceAreaId }) => serviceAreaId === areaId);
    if (!initial) throw new Error("Missing created service area");
    const update = {
      professionalId,
      serviceAreaId: areaId,
      expectedUpdatedAt: initial.updatedAt,
      scopeLevel: "region" as const,
      regionId: city.regionId,
    };
    await expect(owner.mutation(coverage.updateServiceArea, update)).rejects.toThrow("DUPLICATE_SERVICE_AREA");
    await owner.mutation(coverage.removeServiceArea, { serviceAreaId: regionAreaId });
    await owner.mutation(coverage.updateServiceArea, update);
    await expect(owner.mutation(coverage.updateServiceArea, update)).rejects.toThrow("SETTINGS_ENTRY_CHANGED");
    const table = await owner.query(getWorkspace, { slug });
    expect(table?.serviceAreas).toMatchObject([{ serviceAreaId: regionAreaId, scopeLevel: "region", regionId: city.regionId }]);
    expect(table?.serviceAreas[0]).not.toHaveProperty("cityId");
  });
});

describe("Profession and specialty settings", () => {
  it("replaces assignments atomically while preserving a valid profession for each specialty", async () => {
    const t = createConvexTest(schema);
    const { authenticated: owner } = await createAuthenticatedCountryUser(t, "professions-table@example.ma");
    const { authenticated: other } = await createAuthenticatedCountryUser(t, "other-professions-table@example.ma");
    const slug = "professions-table";
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Profession table", slug },
    );
    const { nurse, doctor, therapist, nursing, cardiology } = await t.run(async (ctx) => {
      const catalog = (slug: string) => ({
        key: slug, slug, nameFr: slug, nameAr: slug, status: "active" as const, updatedAt: Date.now(),
      });
      const nurse = await ctx.db.insert("professions", catalog("nurse"));
      const doctor = await ctx.db.insert("professions", catalog("doctor"));
      const therapist = await ctx.db.insert("professions", catalog("therapist"));
      const nursing = await ctx.db.insert("specialties", catalog("nursing"));
      const cardiology = await ctx.db.insert("specialties", catalog("cardiology"));
      await ctx.db.insert("professionSpecialties", { professionId: nurse, specialtyId: nursing, status: "active", updatedAt: Date.now() });
      await ctx.db.insert("professionSpecialties", { professionId: doctor, specialtyId: cardiology, status: "active", updatedAt: Date.now() });
      return { nurse, doctor, therapist, nursing, cardiology };
    });
    const { relations, selfService } = api.professionals;
    const read = () => owner.query(selfService.getProfessionalWorkspaceBySlug, { slug });
    const nurseAssignment = await owner.mutation(relations.assignProfession, { professionalId, professionId: nurse, isPrimary: true });
    await owner.mutation(relations.assignProfession, { professionalId, professionId: doctor });
    const therapistAssignment = await owner.mutation(relations.assignProfession, { professionalId, professionId: therapist });
    await owner.mutation(relations.removeProfession, { professionalId, professionId: therapist });
    const specialtyAssignment = await owner.mutation(relations.assignSpecialty, { professionalId, professionId: nurse, specialtyId: nursing });
    const saved = await read();
    const currentProfession = saved?.professions.find((row) => row.assignmentId === nurseAssignment);
    const currentSpecialty = saved?.specialties.find((row) => row.assignmentId === specialtyAssignment);
    if (!currentProfession || !currentSpecialty) throw new Error("Missing settings table rows");
    const editProfession = { professionalId, assignmentId: nurseAssignment, expectedUpdatedAt: currentProfession.updatedAt, professionId: therapist, isPrimary: true };
    const editSpecialty = { professionalId, assignmentId: specialtyAssignment, expectedUpdatedAt: currentSpecialty.updatedAt, professionId: doctor, specialtyId: cardiology };

    await expect(other.mutation(relations.updateProfessionAssignment, editProfession)).rejects.toThrow("FORBIDDEN");
    await expect(owner.mutation(relations.updateProfessionAssignment, editProfession)).rejects.toThrow("ACTIVE_SPECIALTY_DEPENDENTS");
    await expect(owner.mutation(relations.updateSpecialtyAssignment, { ...editSpecialty, professionId: nurse })).rejects.toThrow("INCOMPATIBLE_SPECIALTY");
    await owner.mutation(relations.updateSpecialtyAssignment, editSpecialty);
    await expect(owner.mutation(relations.updateSpecialtyAssignment, editSpecialty)).rejects.toThrow("SETTINGS_ENTRY_CHANGED");
    await owner.mutation(relations.updateProfessionAssignment, editProfession);
    const updated = await read();
    expect(updated?.professions).toEqual(expect.arrayContaining([
      expect.objectContaining({ assignmentId: therapistAssignment, professionId: therapist, isPrimary: true }),
      expect.objectContaining({ professionId: doctor, isPrimary: false }),
    ]));
    expect(updated?.professions).toHaveLength(2);
    expect(updated?.specialties).toMatchObject([{ assignmentId: specialtyAssignment, professionId: doctor, specialtyId: cardiology }]);
    await owner.mutation(relations.removeSpecialty, { professionalId, specialtyId: cardiology });
    expect((await read())?.specialties).toEqual([]);
  });
});

describe("Affiliation settings tables", () => {
  it("returns affiliation and branch status changes in the professional workspace", async () => {
    const t = createConvexTest(schema);
    const { authenticated: admin } = await createCountryAdmin(t, "affiliations-table");
    const { authenticated: owner } = await createAuthenticatedCountryUser(t, "affiliations-table@example.ma");
    const { authenticated: companyOwner } = await createAuthenticatedCountryUser(t, "affiliations-company@example.ma");
    const { professionalId } = await owner.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Professional affiliation", slug: "affiliations-table" },
    );
    const { companyId } = await companyOwner.mutation(api.companies.selfService.createMyCompanyProfile, {
      displayName: "Organization",
      slug: "affiliations-company",
    });
    const geo = await createHierarchy(admin, "affiliations-table");
    const branchId = await companyOwner.mutation(api.companies.selfService.createMyCompanyBranch, {
      companyId,
      ...geo,
      addressLine1: "Organization address",
      branchLabel: "Main branch",
      isPublic: true,
    });
    await t.run(async (ctx) => {
      const publication = { profileStatus: "published" as const, publishedAt: Date.now() };
      await ctx.db.patch("companies", companyId, publication);
      await ctx.db.patch("professionals", professionalId, publication);
    });

    const { mutations, queries } = api.affiliations;
    const getRows = async () =>
      (await owner.query(queries.getProfessionalAffiliationWorkspace, { professionalId })).rows;
    const affiliationId = await owner.mutation(mutations.requestAffiliationFromProfessional, { professionalId, companyId });
    expect(await getRows()).toMatchObject([
      { id: affiliationId, companyName: "Organization", status: "pending_company" },
    ]);

    await companyOwner.mutation(mutations.acceptAffiliationAsCompany, { affiliationId });
    expect(await getRows()).toMatchObject([
      { id: affiliationId, status: "active", availableBranches: [{ id: branchId }] },
    ]);
    const branchLinkId = await owner.mutation(mutations.requestBranchFromProfessional, { affiliationId, branchId });
    expect(await getRows()).toMatchObject([
      { id: affiliationId, branches: [{ id: branchLinkId, status: "pending_company" }] },
    ]);
    await companyOwner.mutation(mutations.acceptBranchAsCompany, { branchLinkId });
    await owner.mutation(mutations.endBranchAsProfessional, { branchLinkId });
    expect(await getRows()).toMatchObject([
      { id: affiliationId, status: "active", branches: [{ id: branchLinkId, status: "ended" }] },
    ]);
    await owner.mutation(mutations.endAffiliationAsProfessional, { affiliationId });
    expect(await getRows()).toMatchObject([{ id: affiliationId, status: "ended" }]);
    const getCompanyRows = async () =>
      (await companyOwner.query(queries.getCompanyAffiliationWorkspace, { companyId })).rows;
    await companyOwner.mutation(mutations.rerequestAffiliationFromCompany, { professionalId, companyId });
    expect(await getCompanyRows()).toMatchObject([
      { id: affiliationId, professionalName: "Professional affiliation", status: "pending_professional" },
    ]);
    await owner.mutation(mutations.acceptAffiliationAsProfessional, { affiliationId });
    await companyOwner.mutation(mutations.rerequestBranchFromCompany, { affiliationId, branchId });
    expect(await getCompanyRows()).toMatchObject([
      { id: affiliationId, status: "active", branches: [{ id: branchLinkId, status: "pending_professional" }] },
    ]);
    await companyOwner.mutation(mutations.endAffiliationAsCompany, { affiliationId });
    expect(await getCompanyRows()).toMatchObject([{ id: affiliationId, status: "ended" }]);
  });
});

describe("Company settings table edits", () => {
  it("updates catalog assignments and shows the saved rows in the company workspace", async () => {
    const t = createConvexTest(schema);
    const { authenticated: owner } = await createAuthenticatedCountryUser(t, "company-tables@example.ma");
    const { authenticated: other } = await createAuthenticatedCountryUser(t, "company-tables-other@example.ma");
    const slug = "company-tables";
    const { companyId } = await owner.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Company tables", slug },
    );
    const { firstCategory, secondCategory, firstService, secondService, firstType, secondType } = await t.run(async (ctx) => {
      const record = (slug: string) => ({
        key: slug, slug, nameFr: slug, nameAr: slug, nameEn: slug,
        status: "active" as const, updatedAt: Date.now(),
      });
      const serviceCategoryId = await ctx.db.insert("serviceCategories", record("care"));
      const equipmentCategoryId = await ctx.db.insert("equipmentCategories", record("mobility"));
      return {
        firstCategory: await ctx.db.insert("companyCategories", record("first-category")),
        secondCategory: await ctx.db.insert("companyCategories", record("second-category")),
        firstService: await ctx.db.insert("services", { ...record("first-service"), serviceCategoryId }),
        secondService: await ctx.db.insert("services", { ...record("second-service"), serviceCategoryId }),
        firstType: await ctx.db.insert("equipmentTypes", { ...record("first-type"), equipmentCategoryId }),
        secondType: await ctx.db.insert("equipmentTypes", { ...record("second-type"), equipmentCategoryId }),
      };
    });
    const { equipment, relations, selfService } = api.companies;
    const getWorkspace = () => owner.query(selfService.getCompanyWorkspaceBySlug, { slug });
    const categoryId = await owner.mutation(relations.assignCompanyCategory, { companyId, companyCategoryId: firstCategory });
    const serviceId = await owner.mutation(relations.assignCompanyService, { companyId, serviceId: firstService });
    const capabilities = {
      offersSale: true, offersRental: false, offersDelivery: false,
      offersInstallation: false, offersMaintenance: false,
    };
    const addEquipment = { companyId, equipmentTypeId: firstType, capabilities, details: {} };
    await expect(other.mutation(equipment.createCompanyEquipment, addEquipment)).rejects.toThrow("FORBIDDEN");
    const { equipmentId } = await owner.mutation(equipment.createCompanyEquipment, addEquipment);
    const initial = await getWorkspace();
    const category = initial?.categories.find((row) => row.assignmentId === categoryId);
    const entry = initial?.equipment.find((row) => row.equipmentId === equipmentId);
    if (!category || !entry) throw new Error("Missing newly added table rows");

    const updateCategory = {
      companyId, assignmentId: categoryId, expectedUpdatedAt: category.updatedAt,
      companyCategoryId: secondCategory, isPrimary: true,
    };
    await expect(other.mutation(relations.updateCompanyCategoryAssignment, updateCategory)).rejects.toThrow("FORBIDDEN");
    await owner.mutation(relations.assignCompanyCategory, { companyId, companyCategoryId: secondCategory, isPrimary: true });
    await expect(owner.mutation(relations.updateCompanyCategoryAssignment, updateCategory)).rejects.toThrow("DUPLICATE_COMPANY_CATEGORY");
    await owner.mutation(relations.removeCompanyCategory, { companyId, companyCategoryId: secondCategory });
    await owner.mutation(relations.updateCompanyCategoryAssignment, updateCategory);
    await owner.mutation(relations.updateCompanyServiceAssignment, {
      companyId, assignmentId: serviceId, expectedServiceId: firstService, serviceId: secondService,
    });
    const updateEquipment = {
      companyId, equipmentId, expectedUpdatedAt: entry.updatedAt, equipmentTypeId: secondType,
      capabilities: { ...capabilities, offersSale: false, offersRental: true }, details: {},
    };
    await expect(owner.mutation(equipment.updateCompanyEquipment, {
      ...updateEquipment, capabilities: { ...capabilities, offersSale: false },
    })).rejects.toThrow("EMPTY_EQUIPMENT_CAPABILITIES");
    await owner.mutation(equipment.updateCompanyEquipment, updateEquipment);
    await expect(owner.mutation(equipment.updateCompanyEquipment, updateEquipment)).rejects.toThrow("SETTINGS_ENTRY_CHANGED");

    const saved = await getWorkspace();
    expect(saved?.categories).toMatchObject([{ companyCategoryId: secondCategory, isPrimary: true }]);
    expect(saved?.services).toMatchObject([{ assignmentId: serviceId, serviceId: secondService }]);
    expect(saved?.equipment).toMatchObject([{ equipmentId, equipmentTypeId: secondType, offersSale: false, offersRental: true }]);
    await owner.mutation(equipment.archiveCompanyEquipment, { companyId, equipmentId });
    expect((await getWorkspace())?.equipment).toEqual([]);
  });

  it("edits a service area and clears the old narrower scope from the table", async () => {
    const t = createConvexTest(schema);
    const { authenticated: admin } = await createCountryAdmin(t, "company-area-table");
    const { authenticated: owner } = await createAuthenticatedCountryUser(t, "company-area-table@example.ma");
    const geo = await createHierarchy(admin, "company-area");
    const slug = "company-area-table";
    const { coverage, selfService } = api.companies;
    const { companyId } = await owner.mutation(selfService.createMyCompanyProfile, { displayName: "Area table", slug });
    const serviceAreaId = await owner.mutation(coverage.addCompanyServiceArea, { companyId, ...geo, scopeLevel: "city" });
    const getWorkspace = () => owner.query(selfService.getCompanyWorkspaceBySlug, { slug });
    const area = (await getWorkspace())?.serviceAreas[0];
    if (!area) throw new Error("Missing newly added service area");
    await owner.mutation(coverage.updateCompanyServiceArea, {
      companyId, serviceAreaId, expectedUpdatedAt: area.updatedAt, scopeLevel: "region", regionId: geo.regionId,
    });
    const saved = (await getWorkspace())?.serviceAreas[0];
    expect(saved).toMatchObject({ serviceAreaId, scopeLevel: "region", regionId: geo.regionId });
    expect(saved).not.toHaveProperty("cityId");
    expect(saved).not.toHaveProperty("provincePrefectureId");
    await owner.mutation(coverage.archiveCompanyServiceArea, { companyId, serviceAreaId });
    expect((await getWorkspace())?.serviceAreas).toEqual([]);
  });

  it("updates a branch in place and preserves contacts and shared addresses", async () => {
    const t = createConvexTest(schema);
    const { authenticated: admin } = await createCountryAdmin(t, "company-branch-table");
    const { authenticated: owner } = await createAuthenticatedCountryUser(t, "company-branch-table@example.ma");
    const { authenticated: other } = await createAuthenticatedCountryUser(t, "company-other-branch@example.ma");
    const geo = await createHierarchy(admin, "company-branch");
    const slug = "company-branch-table";
    const { branches, contacts, selfService } = api.companies;
    const { companyId } = await owner.mutation(selfService.createMyCompanyProfile, { displayName: "Branch table", slug });
    const otherListing = await other.mutation(selfService.createMyCompanyProfile, { displayName: "Other company", slug: "other-branch-table" });
    const branchId = await owner.mutation(selfService.createMyCompanyBranch, {
      companyId, ...geo, addressLine1: "Shared address", branchLabel: "Main branch", isPublic: true, isPrimary: true,
    });
    const contactId = await owner.mutation(contacts.addBranchContactMethod, {
      companyId, branchId, type: "phone", value: "+212612345678", isPublic: true,
    });
    const getWorkspace = () => owner.query(selfService.getCompanyWorkspaceBySlug, { slug });
    const before = (await getWorkspace())?.branches[0];
    if (!before) throw new Error("Missing newly added branch");
    const otherBranch = await admin.mutation(branches.createCompanyBranch, {
      companyId: otherListing.companyId, locationId: before.locationId, isPublic: true,
    });
    const update = {
      companyId, branchId, expectedUpdatedAt: before.updatedAt, branchLabel: "New branch name", isPublic: false,
      address: { ...geo, expectedLocationId: before.locationId, expectedUpdatedAt: before.addressUpdatedAt, addressLine1: "New address" },
    };
    await expect(other.mutation(selfService.updateMyCompanyBranch, update)).rejects.toThrow("FORBIDDEN");
    await owner.mutation(selfService.updateMyCompanyBranch, update);
    await expect(owner.mutation(selfService.updateMyCompanyBranch, update)).rejects.toThrow("SETTINGS_ENTRY_CHANGED");
    const saved = (await getWorkspace())?.branches[0];
    expect(saved).toMatchObject({
      _id: branchId, addressLine1: "New address", branchLabel: "New branch name", isPublic: false,
      isPrimary: true, contactMethods: [{ _id: contactId }],
    });
    expect(saved?.locationId).not.toBe(before.locationId);
    expect(await t.run((ctx) => ctx.db.get("companyBranches", otherBranch))).toMatchObject({ locationId: before.locationId });
    expect(await t.run((ctx) => ctx.db.get("locations", before.locationId))).toMatchObject({ addressLine1: "Shared address" });
    await owner.mutation(selfService.archiveMyCompanyBranch, { companyId, branchId });
    expect((await getWorkspace())?.branches).toEqual([]);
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

  it("edits the workspace address while preserving the primary location and rejecting stale edits", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "edit-loc");
    const { authenticated } = await createAuthenticatedCountryUser(t, "edit-loc@example.ma");
    const currentCity = await createHierarchy(admin.authenticated, "old");
    const newCity = await createHierarchy(admin.authenticated, "new");
    const slug = "edit-address";
    const { professionalId } = await authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Edit address", slug },
    );
    const professionalLocationId = await authenticated.mutation(
      api.professionals.selfService.createMyProfessionalLocation,
      {
        professionalId,
        ...currentCity,
        addressLine1: "12 Rue des Cliniques",
        addressLine2: "Second floor",
        postalCode: "10000",
        latitude: 34,
        longitude: -6,
        isPrimary: true,
      },
    );
    const getWorkspace = api.professionals.selfService.getProfessionalWorkspaceBySlug;
    const before = (await authenticated.query(getWorkspace, { slug }))?.locations[0];
    expect(before?.professionalLocationId).toBe(professionalLocationId);
    if (!before) throw new Error("Missing created location");
    const edit = api.professionals.selfService.updateMyProfessionalLocation;
    const update = {
      professionalId,
      professionalLocationId,
      expectedLocationId: before.locationId,
      expectedUpdatedAt: before.addressUpdatedAt,
      ...newCity,
      addressLine1: " 24 Rue des Médecins ",
    };
    await expect(authenticated.mutation(edit, {
      ...update,
      cityId: currentCity.cityId,
    })).rejects.toThrow("INCONSISTENT_LOCATION_HIERARCHY");
    await authenticated.mutation(edit, update);
    await expect(authenticated.mutation(edit, {
      ...update,
      addressLine1: "Stale address",
    })).rejects.toThrow("PROFESSIONAL_LOCATION_CHANGED");

    const workspace = await authenticated.query(getWorkspace, { slug });
    expect(workspace?.locations).toHaveLength(1);
    expect(workspace?.locations[0]).toMatchObject({
      professionalLocationId,
      locationId: before.locationId,
      isPrimary: true,
      cityId: newCity.cityId,
      addressLine1: "24 Rue des Médecins",
    });
    const place = await t.run((ctx) => ctx.db.get("locations", before.locationId));
    expect(place).not.toHaveProperty("addressLine2");
    expect(place).not.toHaveProperty("postalCode");
    expect(place).not.toHaveProperty("latitude");
    expect(place).not.toHaveProperty("longitude");
  });

  it("isolates edits to a shared address and verifies the Professional assignment", async () => {
    const t = createConvexTest(schema);
    const admin = (await createCountryAdmin(t, "shared-loc")).authenticated;
    const owner = (await createAuthenticatedCountryUser(t, "shared-loc@example.ma")).authenticated;
    const other = (await createAuthenticatedCountryUser(t, "other-shared-loc@example.ma")).authenticated;
    const geo = await createHierarchy(admin, "shared");
    const createProfessional = api.professionals.selfService.createMyProfessionalProfile;
    const { professionalId } = await owner.mutation(createProfessional, { displayName: "Owner", slug: "shared-location" });
    const otherListing = await other.mutation(createProfessional, { displayName: "Other", slug: "other-shared-location" });
    const { companyId } = await other.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Shared branch", slug: "shared-branch" },
    );
    const professionalLocationId = await owner.mutation(
      api.professionals.selfService.createMyProfessionalLocation,
      { professionalId, ...geo, addressLine1: "Shared address", isPrimary: true },
    );
    const getWorkspace = api.professionals.selfService.getProfessionalWorkspaceBySlug;
    const before = (await owner.query(getWorkspace, { slug: "shared-location" }))?.locations[0];
    if (!before) throw new Error("Missing shared location");
    const branchId = await admin.mutation(api.companies.branches.createCompanyBranch, {
      companyId,
      locationId: before.locationId,
      isPublic: true,
    });

    const edit = api.professionals.selfService.updateMyProfessionalLocation;
    const update = {
      professionalId,
      professionalLocationId,
      expectedLocationId: before.locationId,
      expectedUpdatedAt: before.addressUpdatedAt,
      ...geo,
      addressLine1: "Professional address",
    };
    await expect(other.mutation(edit, { ...update, professionalId: otherListing.professionalId }))
      .rejects.toThrow("PROFESSIONAL_LOCATION_NOT_FOUND");
    await expect(other.mutation(edit, update)).rejects.toThrow("FORBIDDEN");
    await owner.mutation(edit, update);

    const after = (await owner.query(getWorkspace, { slug: "shared-location" }))?.locations[0];
    expect(after).toMatchObject({ professionalLocationId, addressLine1: "Professional address", isPrimary: true });
    if (!after) throw new Error("Missing edited location");
    expect(after.locationId).not.toBe(before.locationId);
    expect(await t.run((ctx) => ctx.db.get("companyBranches", branchId))).toMatchObject({ locationId: before.locationId });
    expect(await t.run((ctx) => ctx.db.get("locations", before.locationId))).toMatchObject({ addressLine1: "Shared address" });

    await admin.mutation(api.professionals.coverage.linkProfessionalLocation, {
      professionalId: otherListing.professionalId,
      locationId: after.locationId,
    });
    await owner.mutation(edit, {
      ...update,
      expectedLocationId: after.locationId,
      expectedUpdatedAt: after.addressUpdatedAt,
      addressLine1: "Updated again",
    });
    const otherWorkspace = await other.query(getWorkspace, { slug: "other-shared-location" });
    expect(otherWorkspace?.locations[0]).toMatchObject({ locationId: after.locationId, addressLine1: "Professional address" });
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
        branchLabel: "Maarif",
        isPublic: true,
        isPrimary: true,
      },
    );
    expect(branchId).toBeTruthy();
    expect(await permissionKeysFor(t, owner.countryUser._id)).not.toContain(
      "geography.manage",
    );

    await owner.authenticated.mutation(api.companies.selfService.updateMyCompanyBranch, {
      companyId: mine.companyId, branchId, branchLabel: null,
    });
    const savedBranch = await t.run((ctx) => ctx.db.get("companyBranches", branchId));
    expect(savedBranch).toMatchObject({ isPublic: true, isPrimary: true });
    expect(savedBranch).not.toHaveProperty("branchLabel");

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

  it("drops Provider membership rights while the member also has admin access", async () => {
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

    expect(workspace?.membershipRole ?? null).toBeNull();
  });
});

describe("Professional primary actions and affiliation company search", () => {
  it("switches primary location, rejects unauthorized callers, and blocks archived listings", async () => {
    const t = createConvexTest(schema);
    const admin = await createCountryAdmin(t, "primary-loc");
    const geo = await createHierarchy(admin.authenticated, "primary-loc");
    const owner = await createAuthenticatedCountryUser(
      t,
      "primary-loc-owner@example.ma",
    );
    const other = await createAuthenticatedCountryUser(
      t,
      "primary-loc-other@example.ma",
    );

    const mine = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Primary Loc", slug: "dr-primary-loc" },
    );
    const theirs = await other.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Other Loc", slug: "dr-other-loc" },
    );

    const firstLocId = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalLocation,
      {
        professionalId: mine.professionalId,
        ...geo,
        addressLine1: "10 Rue Alpha",
        isPrimary: true,
      },
    );
    const secondLocId = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalLocation,
      {
        professionalId: mine.professionalId,
        ...geo,
        addressLine1: "20 Rue Beta",
        isPrimary: false,
      },
    );
    const otherLocId = await other.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalLocation,
      {
        professionalId: theirs.professionalId,
        ...geo,
        addressLine1: "30 Rue Gamma",
        isPrimary: true,
      },
    );

    const setPrimaryLocation =
      api.professionals.primaryActions.setMyProfessionalLocationPrimary;

    await owner.authenticated.mutation(setPrimaryLocation, {
      professionalId: mine.professionalId,
      professionalLocationId: secondLocId,
    });

    const [firstAfter, secondAfter] = await t.run((ctx) =>
      Promise.all([
        ctx.db.get("professionalLocations", firstLocId),
        ctx.db.get("professionalLocations", secondLocId),
      ]),
    );
    expect(firstAfter?.isPrimary).toBe(false);
    expect(secondAfter?.isPrimary).toBe(true);

    // Cross-user forbidden
    await expect(
      other.authenticated.mutation(setPrimaryLocation, {
        professionalId: mine.professionalId,
        professionalLocationId: firstLocId,
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Cross-professional location ID rejected
    await expect(
      owner.authenticated.mutation(setPrimaryLocation, {
        professionalId: mine.professionalId,
        professionalLocationId: otherLocId,
      }),
    ).rejects.toThrow("PROFESSIONAL_LOCATION_NOT_FOUND");

    // Archived location rejected
    await owner.authenticated.mutation(
      api.professionals.selfService.archiveMyProfessionalLocation,
      {
        professionalId: mine.professionalId,
        locationId: firstAfter!.locationId,
      },
    );
    await expect(
      owner.authenticated.mutation(setPrimaryLocation, {
        professionalId: mine.professionalId,
        professionalLocationId: firstLocId,
      }),
    ).rejects.toThrow("PROFESSIONAL_LOCATION_NOT_FOUND");

    // Archived professional rejected
    await t.run(async (ctx) => {
      await ctx.db.patch("professionals", mine.professionalId, {
        profileStatus: "archived",
      });
    });
    await expect(
      owner.authenticated.mutation(setPrimaryLocation, {
        professionalId: mine.professionalId,
        professionalLocationId: secondLocId,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
  });

  it("switches primary specialty, rejects unauthorized callers, and blocks archived listings", async () => {
    const t = createConvexTest(schema);
    const owner = await createAuthenticatedCountryUser(
      t,
      "primary-spec-owner@example.ma",
    );
    const other = await createAuthenticatedCountryUser(
      t,
      "primary-spec-other@example.ma",
    );

    const now = Date.now();
    const { professionId, specAId, specBId } = await t.run(async (ctx) => {
      const professionId = await ctx.db.insert("professions", {
        key: "doctor-test",
        nameFr: "Médecin",
        nameAr: "طبيب",
        nameEn: "Doctor",
        slug: "medecin-test",
        status: "active",
        updatedAt: now,
      });
      const specAId = await ctx.db.insert("specialties", {
        key: "cardiology-test",
        nameFr: "Cardiologie",
        nameAr: "أمراض القلب",
        nameEn: "Cardiology",
        slug: "cardiologie-test",
        status: "active",
        updatedAt: now,
      });
      const specBId = await ctx.db.insert("specialties", {
        key: "pediatrics-test",
        nameFr: "Pédiatrie",
        nameAr: "طب الأطفال",
        nameEn: "Pediatrics",
        slug: "pediatrie-test",
        status: "active",
        updatedAt: now,
      });
      await ctx.db.insert("professionSpecialties", {
        professionId,
        specialtyId: specAId,
        status: "active",
        updatedAt: now,
      });
      await ctx.db.insert("professionSpecialties", {
        professionId,
        specialtyId: specBId,
        status: "active",
        updatedAt: now,
      });
      return { professionId, specAId, specBId };
    });

    const mine = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Primary Spec", slug: "dr-primary-spec" },
    );
    const theirs = await other.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Other Spec", slug: "dr-other-spec" },
    );

    await owner.authenticated.mutation(api.professionals.relations.assignProfession, {
      professionalId: mine.professionalId,
      professionId,
      isPrimary: true,
    });
    const assignA = await owner.authenticated.mutation(
      api.professionals.relations.assignSpecialty,
      {
        professionalId: mine.professionalId,
        professionId,
        specialtyId: specAId,
        isPrimary: true,
      },
    );
    const assignB = await owner.authenticated.mutation(
      api.professionals.relations.assignSpecialty,
      {
        professionalId: mine.professionalId,
        professionId,
        specialtyId: specBId,
        isPrimary: false,
      },
    );

    await other.authenticated.mutation(api.professionals.relations.assignProfession, {
      professionalId: theirs.professionalId,
      professionId,
      isPrimary: true,
    });
    const otherAssign = await other.authenticated.mutation(
      api.professionals.relations.assignSpecialty,
      {
        professionalId: theirs.professionalId,
        professionId,
        specialtyId: specAId,
        isPrimary: true,
      },
    );

    const setPrimarySpecialty =
      api.professionals.primaryActions.setMyProfessionalSpecialtyPrimary;

    await owner.authenticated.mutation(setPrimarySpecialty, {
      professionalId: mine.professionalId,
      assignmentId: assignB,
    });

    const [afterA, afterB] = await t.run((ctx) =>
      Promise.all([
        ctx.db.get("professionalSpecialties", assignA),
        ctx.db.get("professionalSpecialties", assignB),
      ]),
    );
    expect(afterA?.isPrimary).toBe(false);
    expect(afterB?.isPrimary).toBe(true);

    // Cross-user forbidden
    await expect(
      other.authenticated.mutation(setPrimarySpecialty, {
        professionalId: mine.professionalId,
        assignmentId: assignA,
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Cross-professional assignment rejected
    await expect(
      owner.authenticated.mutation(setPrimarySpecialty, {
        professionalId: mine.professionalId,
        assignmentId: otherAssign,
      }),
    ).rejects.toThrow("PROFESSIONAL_SPECIALTY_NOT_FOUND");

    // Archived specialty rejected
    await owner.authenticated.mutation(
      api.professionals.relations.removeSpecialty,
      {
        professionalId: mine.professionalId,
        specialtyId: specAId,
      },
    );
    await expect(
      owner.authenticated.mutation(setPrimarySpecialty, {
        professionalId: mine.professionalId,
        assignmentId: assignA,
      }),
    ).rejects.toThrow("PROFESSIONAL_SPECIALTY_NOT_FOUND");

    // Archived professional rejected
    await t.run(async (ctx) => {
      await ctx.db.patch("professionals", mine.professionalId, {
        profileStatus: "archived",
      });
    });
    await expect(
      owner.authenticated.mutation(setPrimarySpecialty, {
        professionalId: mine.professionalId,
        assignmentId: assignB,
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
  });

  it("searches published companies for affiliation by name or exact slug with canRespond", async () => {
    const t = createConvexTest(schema);
    const proOwner = await createAuthenticatedCountryUser(
      t,
      "affil-pro@example.ma",
    );
    const companyOwner = await createAuthenticatedCountryUser(
      t,
      "affil-co@example.ma",
    );
    const outsider = await createAuthenticatedCountryUser(
      t,
      "affil-outsider@example.ma",
    );

    const pro = await proOwner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Search Affil", slug: "dr-search-affil" },
    );

    const now = Date.now();
    const { managedId, unmanagedId, slugOnlyId } = await t.run(async (ctx) => {
      const published = {
        profileStatus: "published" as const,
        verificationStatus: "unverified" as const,
        publishedAt: now,
        updatedAt: now,
      };
      const managedId = await ctx.db.insert("companies", {
        ...published,
        slug: "clinique-atlas-rabat",
        displayName: "Clinique Atlas Rabat",
      });
      await ctx.db.insert("companyMembers", {
        companyId: managedId,
        countryUserId: companyOwner.countryUser._id,
        role: "owner",
        status: "active",
        updatedAt: now,
      });

      const unmanagedId = await ctx.db.insert("companies", {
        ...published,
        slug: "laboratoire-atlas-casa",
        displayName: "Laboratoire Atlas Casa",
      });

      const slugOnlyId = await ctx.db.insert("companies", {
        ...published,
        slug: "exact-slug-clinic",
        displayName: "Centre Santé Nour",
      });
      await ctx.db.insert("companyMembers", {
        companyId: slugOnlyId,
        countryUserId: proOwner.countryUser._id,
        role: "manager",
        status: "active",
        updatedAt: now,
      });

      // Unpublished companies must never appear
      await ctx.db.insert("companies", {
        slug: "clinique-atlas-draft",
        displayName: "Clinique Atlas Draft",
        profileStatus: "draft",
        verificationStatus: "unverified",
        updatedAt: now,
      });
      await ctx.db.insert("companies", {
        slug: "secret-draft-clinic",
        displayName: "Secret Draft Clinic",
        profileStatus: "draft",
        verificationStatus: "unverified",
        updatedAt: now,
      });
      await ctx.db.insert("companies", {
        slug: "clinique-atlas-archived",
        displayName: "Clinique Atlas Archived",
        profileStatus: "archived",
        verificationStatus: "unverified",
        updatedAt: now,
      });

      return { managedId, unmanagedId, slugOnlyId };
    });

    const searchCompanies =
      api.affiliations.search.searchPublishedCompaniesForAffiliation;

    // Unauthorized caller rejected
    await expect(
      outsider.authenticated.query(searchCompanies, {
        professionalId: pro.professionalId,
        search: "Atlas",
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Too short query returns empty
    await expect(
      proOwner.authenticated.query(searchCompanies, {
        professionalId: pro.professionalId,
        search: "A",
      }),
    ).resolves.toEqual([]);

    // Name search returns only published companies with accurate canRespond
    const byName = await proOwner.authenticated.query(searchCompanies, {
      professionalId: pro.professionalId,
      search: "Atlas",
    });
    expect(byName).toHaveLength(2);
    expect(byName).toEqual(
      expect.arrayContaining([
        {
          id: managedId,
          slug: "clinique-atlas-rabat",
          displayName: "Clinique Atlas Rabat",
          canRespond: true,
        },
        {
          id: unmanagedId,
          slug: "laboratoire-atlas-casa",
          displayName: "Laboratoire Atlas Casa",
          canRespond: false,
        },
      ]),
    );

    // Exact slug search finds company even when slug doesn't match displayName words
    const bySlug = await proOwner.authenticated.query(searchCompanies, {
      professionalId: pro.professionalId,
      search: "exact-slug-clinic",
    });
    expect(bySlug).toEqual([
      {
        id: slugOnlyId,
        slug: "exact-slug-clinic",
        displayName: "Centre Santé Nour",
        canRespond: true,
      },
    ]);

    // Draft slug does not resolve
    await expect(
      proOwner.authenticated.query(searchCompanies, {
        professionalId: pro.professionalId,
        search: "secret-draft-clinic",
      }),
    ).resolves.toEqual([]);
    const draftSlugSearch = await proOwner.authenticated.query(searchCompanies, {
      professionalId: pro.professionalId,
      search: "clinique-atlas-draft",
    });
    expect(draftSlugSearch.some((item) => item.slug === "clinique-atlas-draft")).toBe(false);
  });

  it("manages custom services with validation, accent-insensitive dedup, limits, and access control", async () => {
    const t = createConvexTest(schema);
    const owner = await createAuthenticatedCountryUser(
      t,
      "custom-svc-owner@example.ma",
    );
    const outsider = await createAuthenticatedCountryUser(
      t,
      "custom-svc-outsider@example.ma",
    );
    const pro = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Custom Services", slug: "dr-custom-services" },
    );

    const addCustomService =
      api.professionals.customAttributes.addCustomService;
    const removeCustomService =
      api.professionals.customAttributes.removeCustomService;

    // Unauthorized caller rejected
    await expect(
      outsider.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: "Échographie Doppler",
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Validation: too short, too long, control characters
    await expect(
      owner.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: "A",
      }),
    ).rejects.toThrow("INVALID_CUSTOM_SERVICE");
    await expect(
      owner.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: "x".repeat(101),
      }),
    ).rejects.toThrow("INVALID_CUSTOM_SERVICE");
    await expect(
      owner.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: "Service\ninvalid",
      }),
    ).rejects.toThrow("INVALID_PROFILE_CONTENT");

    // Add and normalize whitespace
    const afterFirst = await owner.authenticated.mutation(addCustomService, {
      professionalId: pro.professionalId,
      label: "  Échographie   Doppler  ",
    });
    expect(afterFirst).toEqual(["Échographie Doppler"]);

    // Case and accent-insensitive deduplication
    await expect(
      owner.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: "echographie doppler",
      }),
    ).rejects.toThrow("DUPLICATE_CUSTOM_SERVICE");

    // Remove by accent/case-insensitive key clears field when empty
    const afterRemove = await owner.authenticated.mutation(removeCustomService, {
      professionalId: pro.professionalId,
      label: "ECHOGRAPHIE DOPPLER",
    });
    expect(afterRemove).toEqual([]);
    const clearedDoc = await t.run((ctx) =>
      ctx.db.get("professionals", pro.professionalId),
    );
    expect(clearedDoc).not.toHaveProperty("customServices");

    // Enforce limit of 24
    for (let index = 1; index <= 24; index += 1) {
      await owner.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: `Custom Service ${index}`,
      });
    }
    await expect(
      owner.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: "Custom Service 25",
      }),
    ).rejects.toThrow("CUSTOM_SERVICE_LIMIT");

    // Unauthorized remove rejected
    await expect(
      outsider.authenticated.mutation(removeCustomService, {
        professionalId: pro.professionalId,
        label: "Custom Service 1",
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Archived professional rejected for both add and remove
    await t.run(async (ctx) => {
      await ctx.db.patch("professionals", pro.professionalId, {
        profileStatus: "archived",
      });
    });
    await expect(
      owner.authenticated.mutation(addCustomService, {
        professionalId: pro.professionalId,
        label: "Another Service",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(removeCustomService, {
        professionalId: pro.professionalId,
        label: "Custom Service 1",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
  });

  it("manages custom languages with validation, dedup, limits, and access control", async () => {
    const t = createConvexTest(schema);
    const owner = await createAuthenticatedCountryUser(
      t,
      "custom-lang-owner@example.ma",
    );
    const outsider = await createAuthenticatedCountryUser(
      t,
      "custom-lang-outsider@example.ma",
    );
    const pro = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Custom Languages", slug: "dr-custom-languages" },
    );

    const addCustomLanguage =
      api.professionals.customAttributes.addCustomLanguage;
    const removeCustomLanguage =
      api.professionals.customAttributes.removeCustomLanguage;

    // Unauthorized caller rejected
    await expect(
      outsider.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: "Japonais",
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Validation
    await expect(
      owner.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: "J",
      }),
    ).rejects.toThrow("INVALID_CUSTOM_LANGUAGE");
    await expect(
      owner.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: "L".repeat(61),
      }),
    ).rejects.toThrow("INVALID_CUSTOM_LANGUAGE");
    await expect(
      owner.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: "Lang\tbad",
      }),
    ).rejects.toThrow("INVALID_PROFILE_CONTENT");

    // Add + normalize + accent/case-insensitive dedup
    const afterFirst = await owner.authenticated.mutation(addCustomLanguage, {
      professionalId: pro.professionalId,
      label: "  Créole   haïtien ",
    });
    expect(afterFirst).toEqual(["Créole haïtien"]);

    await expect(
      owner.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: "creole haitien",
      }),
    ).rejects.toThrow("DUPLICATE_CUSTOM_LANGUAGE");

    // Remove clears optional field when empty
    const afterRemove = await owner.authenticated.mutation(
      removeCustomLanguage,
      {
        professionalId: pro.professionalId,
        label: "CREOLE HAITIEN",
      },
    );
    expect(afterRemove).toEqual([]);
    const clearedDoc = await t.run((ctx) =>
      ctx.db.get("professionals", pro.professionalId),
    );
    expect(clearedDoc).not.toHaveProperty("customLanguages");

    // Enforce limit of 12
    for (let index = 1; index <= 12; index += 1) {
      await owner.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: `Language ${index}`,
      });
    }
    await expect(
      owner.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: "Language 13",
      }),
    ).rejects.toThrow("CUSTOM_LANGUAGE_LIMIT");

    // Archived professional rejected
    await t.run(async (ctx) => {
      await ctx.db.patch("professionals", pro.professionalId, {
        profileStatus: "archived",
      });
    });
    await expect(
      owner.authenticated.mutation(addCustomLanguage, {
        professionalId: pro.professionalId,
        label: "Wolof",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
    await expect(
      owner.authenticated.mutation(removeCustomLanguage, {
        professionalId: pro.professionalId,
        label: "Language 1",
      }),
    ).rejects.toThrow("ARCHIVED_PROFESSIONAL_IMMUTABLE");
  });

  it("lets a company add services missing from the catalogue", async () => {
    const t = createConvexTest(schema);
    const { authenticated: owner } = await createAuthenticatedCountryUser(t, "company-custom@example.ma");
    const { authenticated: other } = await createAuthenticatedCountryUser(t, "company-custom-other@example.ma");
    const slug = "company-custom";
    const { companyId } = await owner.mutation(
      api.companies.selfService.createMyCompanyProfile,
      { displayName: "Company custom", slug },
    );
    const { addCustomCompanyService: add, removeCustomCompanyService: remove } = api.companies.relations;
    const publicServices = async () =>
      (await t.query(api.companies.queries.getPublishedCompanyBySlug, { slug, locale: "fr" }))?.customServices;
    await t.run((ctx) => ctx.db.patch("companies", companyId, { profileStatus: "published", publishedAt: Date.now() }));
    expect(await publicServices()).toEqual([]);

    const label = "Désinfection de matelas";
    await expect(other.mutation(add, { companyId, label })).rejects.toThrow("FORBIDDEN");
    await expect(owner.mutation(add, { companyId, label: "a" })).rejects.toThrow("INVALID_CUSTOM_SERVICE");
    await expect(owner.mutation(add, { companyId, label: "a".repeat(101) })).rejects.toThrow("INVALID_CUSTOM_SERVICE");
    expect(await owner.mutation(add, { companyId, label: "  Désinfection   de matelas " })).toEqual([label]);
    await expect(owner.mutation(add, { companyId, label: "desinfection de MATELAS" })).rejects.toThrow("DUPLICATE_CUSTOM_SERVICE");
    expect(await publicServices()).toEqual([label]);
    const workspace = await owner.query(api.companies.selfService.getCompanyWorkspaceBySlug, { slug });
    expect(workspace?.managed.customServices).toEqual([label]);

    for (let count = 1; count < 24; count += 1) await owner.mutation(add, { companyId, label: `Service ${count}` });
    await expect(owner.mutation(add, { companyId, label: "Service 24" })).rejects.toThrow("CUSTOM_SERVICE_LIMIT");
    await expect(other.mutation(remove, { companyId, label })).rejects.toThrow("FORBIDDEN");
    expect(await owner.mutation(remove, { companyId, label: "DESINFECTION DE MATELAS" })).toHaveLength(23);

    await t.run((ctx) => ctx.db.patch("companies", companyId, { profileStatus: "archived" }));
    await expect(owner.mutation(add, { companyId, label })).rejects.toThrow("ARCHIVED_COMPANY_IMMUTABLE");
    await expect(owner.mutation(remove, { companyId, label: "Service 1" })).rejects.toThrow("ARCHIVED_COMPANY_IMMUTABLE");
  });

  it("exposes customServices and customLanguages in workspace and public professional profile", async () => {
    const t = createConvexTest(schema);
    const owner = await createAuthenticatedCountryUser(
      t,
      "custom-expose@example.ma",
    );
    const pro = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Expose Custom", slug: "dr-expose-custom" },
    );

    // Publish professional so public profile query resolves
    await t.run(async (ctx) => {
      await ctx.db.patch("professionals", pro.professionalId, {
        profileStatus: "published",
        publishedAt: Date.now(),
      });
    });

    const emptyPublic = await t.query(
      api.professionals.queries.getPublishedProfessionalBySlug,
      { slug: pro.slug, locale: "fr" },
    );
    expect(emptyPublic?.customProfessions).toEqual([]);
    expect(emptyPublic?.customSpecialties).toEqual([]);
    expect(emptyPublic?.customServices).toEqual([]);
    expect(emptyPublic?.customLanguages).toEqual([]);

    await owner.authenticated.mutation(
      api.professionals.customAttributes.addCustomProfession,
      {
        professionalId: pro.professionalId,
        label: "  Naturopathe   clinique ",
      },
    );
    await expect(
      owner.authenticated.mutation(
        api.professionals.customAttributes.addCustomProfession,
        {
          professionalId: pro.professionalId,
          label: "naturopathe clinique",
        },
      ),
    ).rejects.toThrow("DUPLICATE_CUSTOM_PROFESSION");
    await owner.authenticated.mutation(
      api.professionals.customAttributes.addCustomSpecialty,
      {
        professionalId: pro.professionalId,
        label: "Échographie cardiaque pédiatrique",
      },
    );
    await expect(
      owner.authenticated.mutation(
        api.professionals.customAttributes.addCustomSpecialty,
        {
          professionalId: pro.professionalId,
          label: "echographie cardiaque pediatrique",
        },
      ),
    ).rejects.toThrow("DUPLICATE_CUSTOM_SPECIALTY");
    await owner.authenticated.mutation(
      api.professionals.customAttributes.addCustomService,
      {
        professionalId: pro.professionalId,
        label: "Téléconsultation de suivi",
      },
    );
    await owner.authenticated.mutation(
      api.professionals.customAttributes.addCustomLanguage,
      {
        professionalId: pro.professionalId,
        label: "Wolof",
      },
    );

    const workspace = await owner.authenticated.query(
      api.professionals.selfService.getProfessionalWorkspaceBySlug,
      { slug: pro.slug },
    );
    expect(workspace?.managed.customProfessions).toEqual([
      "Naturopathe clinique",
    ]);
    expect(workspace?.managed.customSpecialties).toEqual([
      "Échographie cardiaque pédiatrique",
    ]);
    expect(workspace?.managed.customServices).toEqual([
      "Téléconsultation de suivi",
    ]);
    expect(workspace?.managed.customLanguages).toEqual(["Wolof"]);

    const populatedPublic = await t.query(
      api.professionals.queries.getPublishedProfessionalBySlug,
      { slug: pro.slug, locale: "en" },
    );
    expect(populatedPublic?.customProfessions).toEqual([
      "Naturopathe clinique",
    ]);
    expect(populatedPublic?.customSpecialties).toEqual([
      "Échographie cardiaque pédiatrique",
    ]);
    expect(populatedPublic?.customServices).toEqual([
      "Téléconsultation de suivi",
    ]);
    expect(populatedPublic?.customLanguages).toEqual(["Wolof"]);

    await owner.authenticated.mutation(
      api.professionals.customAttributes.removeCustomProfession,
      {
        professionalId: pro.professionalId,
        label: "naturopathe clinique",
      },
    );
    await owner.authenticated.mutation(
      api.professionals.customAttributes.removeCustomSpecialty,
      {
        professionalId: pro.professionalId,
        label: "echographie cardiaque pediatrique",
      },
    );

    const clearedWorkspace = await owner.authenticated.query(
      api.professionals.selfService.getProfessionalWorkspaceBySlug,
      { slug: pro.slug },
    );
    expect(clearedWorkspace?.managed.customProfessions).toBeUndefined();
    expect(clearedWorkspace?.managed.customSpecialties).toBeUndefined();
  });

  it("seeds all expanded Morocco spoken languages idempotently", async () => {
    const t = createConvexTest(schema);

    const first = await t.mutation(
      internal.professionals.seed.seedLanguages,
      {},
    );
    expect(first).toEqual({ created: 13, updated: 0, skipped: 0 });

    const second = await t.mutation(
      internal.professionals.seed.seedLanguages,
      {},
    );
    expect(second).toEqual({ created: 0, updated: 0, skipped: 13 });

    const languages = await t.query(
      api.professionals.queries.listSpokenLanguages,
      {},
    );
    expect(languages.map((language) => language.key)).toEqual([
      "arabic",
      "french",
      "english",
      "amazigh",
      "darija",
      "spanish",
      "german",
      "italian",
      "dutch",
      "portuguese",
      "russian",
      "turkish",
      "chinese",
    ]);
  });

  it("assigns multiple professions and multiple specialties atomically in one action", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.taxonomies.seed.seedTaxonomies, {});
    const owner = await createAuthenticatedCountryUser(
      t,
      "batch-prof-spec@example.ma",
    );
    const pro = await owner.authenticated.mutation(
      api.professionals.selfService.createMyProfessionalProfile,
      { displayName: "Dr Batch Select", slug: "dr-batch-select" },
    );

    const professions = await t.query(
      api.taxonomies.queries.listActiveProfessions,
      {},
    );
    const doctor = professions.find((entry) => entry.key === "doctor");
    const physio = professions.find((entry) => entry.key === "physiotherapist");
    const osteopath = professions.find((entry) => entry.key === "osteopath");
    if (!doctor || !physio || !osteopath) {
      throw new Error("Expected seeded professions");
    }

    const assignedProfIds = await owner.authenticated.mutation(
      api.professionals.relations.assignProfessions,
      {
        professionalId: pro.professionalId,
        professionIds: [doctor._id, physio._id, osteopath._id, doctor._id],
        primaryProfessionId: physio._id,
      },
    );
    expect(assignedProfIds).toHaveLength(3);

    const doctorSpecialties = await t.query(
      api.taxonomies.queries.listSpecialtiesForProfession,
      { professionId: doctor._id, paginationOpts: { numItems: 20, cursor: null } },
    );
    const selectedSpecs = doctorSpecialties.page.slice(0, 3);
    expect(selectedSpecs).toHaveLength(3);

    const assignedSpecIds = await owner.authenticated.mutation(
      api.professionals.relations.assignSpecialties,
      {
        professionalId: pro.professionalId,
        professionId: doctor._id,
        specialtyIds: selectedSpecs.map((spec) => spec._id),
      },
    );
    expect(assignedSpecIds).toHaveLength(3);

    const workspace = await owner.authenticated.query(
      api.professionals.selfService.getProfessionalWorkspaceBySlug,
      { slug: pro.slug },
    );
    expect(workspace?.professions).toHaveLength(3);
    expect(
      workspace?.professions.find((row) => row.professionId === physio._id)
        ?.isPrimary,
    ).toBe(true);
    expect(workspace?.specialties).toHaveLength(3);

    // Rejects atomically if any item in the batch is already assigned
    await expect(
      owner.authenticated.mutation(
        api.professionals.relations.assignSpecialties,
        {
          professionalId: pro.professionalId,
          professionId: doctor._id,
          specialtyIds: [
            selectedSpecs[0]!._id,
            doctorSpecialties.page[3]!._id,
          ],
        },
      ),
    ).rejects.toThrow("DUPLICATE_PROFESSIONAL_SPECIALTY");

    const afterRejected = await owner.authenticated.query(
      api.professionals.selfService.getProfessionalWorkspaceBySlug,
      { slug: pro.slug },
    );
    expect(afterRejected?.specialties).toHaveLength(3);
  });
});
