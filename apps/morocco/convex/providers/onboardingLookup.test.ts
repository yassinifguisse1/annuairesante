/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type ProfileStatus =
  | "draft"
  | "pending_review"
  | "published"
  | "suspended"
  | "archived";

async function createUser(t: TestBackend, email: string) {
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
  return { authenticated, countryUser };
}

async function insertProfessional(
  t: TestBackend,
  slug: string,
  displayName: string,
  profileStatus: ProfileStatus,
) {
  return await t.run((ctx) =>
    ctx.db.insert("professionals", {
      slug,
      displayName,
      profileStatus,
      verificationStatus: "unverified",
      updatedAt: Date.now(),
    }),
  );
}

async function insertCompany(
  t: TestBackend,
  slug: string,
  displayName: string,
  profileStatus: ProfileStatus,
) {
  return await t.run((ctx) =>
    ctx.db.insert("companies", {
      slug,
      displayName,
      profileStatus,
      verificationStatus: "unverified",
      updatedAt: Date.now(),
    }),
  );
}

async function addProfessionalMember(
  t: TestBackend,
  professionalId: Id<"professionals">,
  countryUserId: Id<"countryUsers">,
  status: "active" | "archived" = "active",
) {
  await t.run((ctx) =>
    ctx.db.insert("professionalMembers", {
      professionalId,
      countryUserId,
      role: "manager",
      status,
      updatedAt: Date.now(),
    }),
  );
}

describe("Provider Onboarding duplicate lookup", () => {
  it("requires an active Country User", async () => {
    const t = createConvexTest(schema);
    await expect(
      t.query(api.providers.onboardingLookup.findExistingListingForOnboarding, {
        type: "professional",
        displayName: "Ahmed Benali",
      }),
    ).rejects.toThrow();
  });

  it("offers a published, unmanaged listing with the same name or slug", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createUser(t, "dup-a@example.ma");
    await insertProfessional(t, "ahmed-benali", "Dr Ahmed Benali", "published");

    // Courtesy title, case and accents are ignored.
    const byName = await authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "professional", displayName: "ahmed BENALI" },
    );
    expect(byName).toEqual({
      matches: [
        {
          slug: "ahmed-benali",
          displayName: "Dr Ahmed Benali",
          claimable: true,
          managedByYou: false,
        },
      ],
      unpublishedMatch: false,
    });

    // Different name, colliding requested slug.
    const bySlug = await authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "professional", displayName: "Cabinet X", slug: "ahmed-benali" },
    );
    expect(bySlug.matches.map((match) => match.slug)).toEqual(["ahmed-benali"]);

    // Companies are a separate namespace.
    const company = await authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "company", displayName: "Ahmed Benali" },
    );
    expect(company).toEqual({ matches: [], unpublishedMatch: false });
  });

  it("marks a managed listing as not claimable and flags the caller's own listing", async () => {
    const t = createConvexTest(schema);
    const owner = await createUser(t, "dup-owner@example.ma");
    const other = await createUser(t, "dup-other@example.ma");
    const professionalId = await insertProfessional(
      t,
      "salma-idrissi",
      "Salma Idrissi",
      "published",
    );
    await addProfessionalMember(t, professionalId, owner.countryUser._id);

    const forOther = await other.authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "professional", displayName: "Salma Idrissi" },
    );
    expect(forOther.matches).toEqual([
      {
        slug: "salma-idrissi",
        displayName: "Salma Idrissi",
        claimable: false,
        managedByYou: false,
      },
    ]);

    const forOwner = await owner.authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "professional", displayName: "Salma Idrissi" },
    );
    expect(forOwner.matches[0]?.managedByYou).toBe(true);
  });

  it("reports an unpublished collision only as a boolean", async () => {
    const t = createConvexTest(schema);
    const { authenticated, countryUser } = await createUser(
      t,
      "dup-draft@example.ma",
    );
    await insertCompany(t, "clinique-atlas", "Clinique Atlas", "draft");
    await insertCompany(t, "centre-nour", "Centre Nour", "pending_review");

    const draft = await authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "company", displayName: "Clinique Atlas" },
    );
    expect(draft).toEqual({ matches: [], unpublishedMatch: true });

    const pendingBySlug = await authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "company", displayName: "Autre", slug: "centre-nour" },
    );
    expect(pendingBySlug).toEqual({ matches: [], unpublishedMatch: true });

    // The caller's own draft is not a reason to warn them.
    const ownId = await insertProfessional(t, "mon-cabinet", "Mon Cabinet", "draft");
    await addProfessionalMember(t, ownId, countryUser._id);
    const own = await authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "professional", displayName: "Mon Cabinet" },
    );
    expect(own).toEqual({ matches: [], unpublishedMatch: false });
  });

  it("matches an Arabic-only name through its transliterated slug", async () => {
    const t = createConvexTest(schema);
    const { authenticated } = await createUser(t, "dup-ar@example.ma");
    await insertCompany(t, "msha-el-chfa", "Clinique Chifa", "published");
    const result = await authenticated.query(
      api.providers.onboardingLookup.findExistingListingForOnboarding,
      { type: "company", displayName: "مصحة الشفاء" },
    );
    expect(result.matches.map((match) => match.slug)).toEqual(["msha-el-chfa"]);
  });
});

describe("public claimability", () => {
  it("is true only for published listings with zero active memberships", async () => {
    const t = createConvexTest(schema);
    const { countryUser } = await createUser(t, "claimable@example.ma");
    await insertProfessional(t, "open-listing", "Open Listing", "published");
    const managedId = await insertProfessional(
      t,
      "managed-listing",
      "Managed Listing",
      "published",
    );
    await addProfessionalMember(t, managedId, countryUser._id);
    const formerId = await insertProfessional(
      t,
      "former-listing",
      "Former Listing",
      "published",
    );
    await addProfessionalMember(t, formerId, countryUser._id, "archived");
    await insertProfessional(t, "draft-listing", "Draft Listing", "draft");
    await insertCompany(t, "open-company", "Open Company", "published");

    const check = (type: "professional" | "company", slug: string) =>
      t.query(api.claims.publicClaimability.isPublicListingClaimable, {
        type,
        slug,
      });

    expect(await check("professional", "open-listing")).toBe(true);
    expect(await check("professional", "managed-listing")).toBe(false);
    expect(await check("professional", "former-listing")).toBe(true);
    expect(await check("professional", "draft-listing")).toBe(false);
    expect(await check("professional", "missing")).toBe(false);
    expect(await check("professional", "Not A Slug")).toBe(false);
    expect(await check("company", "open-company")).toBe(true);
    expect(await check("company", "open-listing")).toBe(false);
  });
});
