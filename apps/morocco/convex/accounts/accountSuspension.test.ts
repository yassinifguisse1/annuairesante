/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const suspension = api.accounts.suspension;
const accounts = api.accounts.queries;
const PAGE = { numItems: 20, cursor: null };
let tokenCounter = 0;

function nextToken() {
  tokenCounter += 1;
  return `suspension-token-${tokenCounter}-abcdef`;
}

async function createAccount(t: TestBackend, email: string) {
  const [userId, sessionId] = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { email, name: email.split("@")[0] });
    const sessionId = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 60_000 });
    return [userId, sessionId] as const;
  });
  const client = t.withIdentity({ issuer: "https://morocco.example.test", subject: `${userId}|${sessionId}` });
  const profile = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { client, id: profile._id };
}

async function assignRole(t: TestBackend, countryUserId: Id<"countryUsers">, roleKey: RoleKey) {
  await t.run(async (ctx) => {
    const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", roleKey)).unique();
    if (role === null) throw new Error(`Missing role ${roleKey}`);
    await ctx.db.insert("roleAssignments", { countryUserId, roleId: role._id, createdAt: Date.now() });
  });
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const owner = await createAccount(t, "owner@example.test");
  await assignRole(t, owner.id, "platform_owner");
  const countryAdmin = await createAccount(t, "country-admin@example.test");
  await assignRole(t, countryAdmin.id, "country_admin");
  return { t, owner, countryAdmin };
}

function publishedListing(t: TestBackend, table: "professionals" | "companies", slug: string) {
  return t.run((ctx) => ctx.db.insert(table, {
    slug,
    displayName: `Listing ${slug}`,
    profileStatus: "published",
    verificationStatus: "unverified",
    publishedAt: Date.now(),
    updatedAt: Date.now(),
  }));
}

async function createProvider(t: TestBackend) {
  const provider = await createAccount(t, "provider@example.test");
  const { companyId } = await provider.client.mutation(api.companies.selfService.createMyCompanyProfile, {
    slug: "provider-clinic", displayName: "Provider clinic",
  });
  await t.run((ctx) => ctx.db.patch("companies", companyId, { profileStatus: "published", publishedAt: Date.now() }));
  return { ...provider, companyId };
}

describe("admin account suspension", () => {
  it("registers accounts.suspend for country administrators and refuses callers without it", async () => {
    const { t, countryAdmin } = await setup();
    const target = await createAccount(t, "target@example.test");
    const staff = await createAccount(t, "staff@example.test");
    await assignRole(t, staff.id, "country_staff");

    await expect(countryAdmin.client.query(api.authorization.queries.getMyAdminAccess, {}))
      .resolves.toMatchObject({ permissionKeys: expect.arrayContaining(["accounts.suspend"]) });
    for (const caller of [staff, target]) {
      await expect(caller.client.mutation(suspension.suspendAccount, { countryUserId: countryAdmin.id, reason: "Spam" }))
        .rejects.toThrow("FORBIDDEN");
      await expect(caller.client.query(accounts.findAccount, { accountReference: target.id })).rejects.toThrow("FORBIDDEN");
      await expect(caller.client.query(accounts.listSuspendedAccounts, { paginationOpts: PAGE })).rejects.toThrow("FORBIDDEN");
    }
    await expect(t.mutation(suspension.suspendAccount, { countryUserId: target.id, reason: "Spam" }))
      .rejects.toThrow("UNAUTHENTICATED");

    await expect(countryAdmin.client.query(accounts.findAccount, { accountReference: "not-an-id" })).resolves.toBeNull();
    await expect(countryAdmin.client.query(accounts.findAccount, { accountReference: ` ${target.id} ` })).resolves.toMatchObject({
      account: { countryUserId: target.id, status: "active" },
      hasAdministrativeAccess: false,
      isSelf: false,
      canChangeStatus: true,
      memberships: [],
    });
  });

  it("enforces the guardrails", async () => {
    const { t, owner, countryAdmin } = await setup();
    const worker = await createAccount(t, "worker@example.test");
    await assignRole(t, worker.id, "country_staff");
    await owner.client.mutation(api.authorization.admin.updateTeamMemberAccess, {
      countryUserId: worker.id,
      expected: { roleKeys: ["country_staff"], permissionKeys: [] },
      access: { roleKeys: ["country_staff"], permissionKeys: ["claims.manage"] },
    });
    const visitor = await createAccount(t, "visitor@example.test");

    // Reason is required to suspend.
    await expect(countryAdmin.client.mutation(suspension.suspendAccount, { countryUserId: visitor.id, reason: "   " }))
      .rejects.toThrow("SUSPENSION_REASON_REQUIRED");
    // No self-suspension.
    await expect(countryAdmin.client.mutation(suspension.suspendAccount, { countryUserId: countryAdmin.id, reason: "Test" }))
      .rejects.toThrow("ACCOUNT_SELF_SUSPENSION");
    expect(await countryAdmin.client.query(accounts.findAccount, { accountReference: countryAdmin.id }))
      .toMatchObject({ isSelf: true, canChangeStatus: false });
    // A country administrator cannot suspend an administrative account.
    await expect(countryAdmin.client.mutation(suspension.suspendAccount, { countryUserId: worker.id, reason: "Abuse" }))
      .rejects.toThrow("ADMIN_ACCOUNT_SUSPENSION_FORBIDDEN");
    expect(await countryAdmin.client.query(accounts.findAccount, { accountReference: worker.id }))
      .toMatchObject({ hasAdministrativeAccess: true, canChangeStatus: false });
    // A platform owner can.
    await expect(owner.client.mutation(suspension.suspendAccount, { countryUserId: worker.id, reason: "Abuse" }))
      .resolves.toEqual({ status: "suspended" });
    await expect(owner.client.mutation(suspension.suspendAccount, { countryUserId: worker.id, reason: "Again" }))
      .rejects.toThrow("ACCOUNT_NOT_ACTIVE");
    await expect(countryAdmin.client.mutation(suspension.reinstateAccount, { countryUserId: worker.id }))
      .rejects.toThrow("ADMIN_ACCOUNT_SUSPENSION_FORBIDDEN");
    await expect(owner.client.mutation(suspension.reinstateAccount, { countryUserId: worker.id }))
      .resolves.toEqual({ status: "active" });
    await expect(owner.client.mutation(suspension.reinstateAccount, { countryUserId: worker.id }))
      .rejects.toThrow("ACCOUNT_NOT_SUSPENDED");

    // The last active country administrator cannot be suspended.
    await expect(owner.client.mutation(suspension.suspendAccount, { countryUserId: countryAdmin.id, reason: "Leaving" }))
      .rejects.toThrow("LAST_ACTIVE_COUNTRY_ADMIN");
    const secondAdmin = await createAccount(t, "second-admin@example.test");
    await assignRole(t, secondAdmin.id, "country_admin");
    await owner.client.mutation(suspension.suspendAccount, { countryUserId: countryAdmin.id, reason: "Leaving" });
    await expect(owner.client.mutation(suspension.suspendAccount, { countryUserId: secondAdmin.id, reason: "Leaving" }))
      .rejects.toThrow("LAST_ACTIVE_COUNTRY_ADMIN");

    // The last active platform owner is protected too.
    const secondOwner = await createAccount(t, "second-owner@example.test");
    await assignRole(t, secondOwner.id, "platform_owner");
    await secondOwner.client.mutation(suspension.suspendAccount, { countryUserId: owner.id, reason: "Rotation" });
    await secondOwner.client.mutation(suspension.reinstateAccount, { countryUserId: owner.id });
    await t.run((ctx) => ctx.db.patch("countryUsers", secondOwner.id, { status: "disabled" }));
    await expect(
      secondAdmin.client.mutation(suspension.suspendAccount, { countryUserId: owner.id, reason: "x" }),
    ).rejects.toThrow("ADMIN_ACCOUNT_SUSPENSION_FORBIDDEN");
  });

  it("blocks a suspended provider everywhere and restores access on reinstatement", async () => {
    const { t, countryAdmin } = await setup();
    const provider = await createProvider(t);
    const otherProfessionalId = await publishedListing(t, "professionals", "dr-other");
    await publishedListing(t, "companies", "other-clinic");

    expect(await countryAdmin.client.query(accounts.findAccount, { accountReference: provider.id })).toMatchObject({
      memberships: [{ type: "company", listingId: provider.companyId, role: "owner", status: "active" }],
    });
    await countryAdmin.client.mutation(suspension.suspendAccount, {
      countryUserId: provider.id, reason: "  Repeated spam listings  ",
    });

    const blocked: Array<[string, () => Promise<unknown>]> = [
      ["ensureCurrentUser", () => provider.client.mutation(api.users.mutations.ensureCurrentUser, {})],
      ["updateMyPreferences", () => provider.client.mutation(api.users.mutations.updateMyPreferences, { displayName: "New" })],
      ["getMyAccountContext", () => provider.client.query(api.workspace.queries.getMyAccountContext, {})],
      ["getMyProviderActivities", () => provider.client.query(api.workspace.queries.getMyProviderActivities, {})],
      ["updateCompanyProfile", () => provider.client.mutation(api.companies.mutations.updateCompanyProfile, {
        companyId: provider.companyId, headlineEn: "Edited while suspended",
      })],
      ["listCompanyLeads", () => provider.client.query(api.leads.queries.listCompanyLeads, {
        companyId: provider.companyId, locale: "en", paginationOpts: PAGE,
      })],
      ["createMyProfessionalProfile", () => provider.client.mutation(api.professionals.selfService.createMyProfessionalProfile, {
        slug: "dr-suspended", displayName: "Dr Suspended",
      })],
      ["submitPublicLead", () => provider.client.mutation(api.leads.mutations.submitPublicLead, {
        targetType: "professional", slug: "dr-other", contactName: "Suspended visitor",
        contactEmail: "suspended@example.ma", message: "Please call me back about an appointment.",
        source: "professional_profile", submissionToken: nextToken(),
      })],
      ["submitProfessionalClaim", () => provider.client.mutation(api.claims.mutations.submitProfessionalClaim, {
        slug: "dr-other", claimantStatement: "This is my professional listing.", claimantSelfAttestation: true,
      })],
      ["startCompanyVerification", () => provider.client.mutation(api.verification.mutations.startCompanyVerification, {
        companyId: provider.companyId, requestedLevel: "company", applicantStatement: "We are a registered clinic.",
      })],
      ["submitListingRequest", () => provider.client.mutation(api.listingRequests.mutations.submitListingRequest, {
        targetKind: "company", slug: "other-clinic", requestType: "correction", requesterName: "Suspended user",
        requesterEmail: "suspended@example.ma", relationship: "other", message: "Please correct the phone number.",
        submissionToken: nextToken(),
      })],
      ["generateListingRequestUploadUrl", () => provider.client.mutation(
        api.listingRequests.mutations.generateListingRequestUploadUrl, { submissionToken: nextToken() },
      )],
    ];
    for (const [name, call] of blocked) {
      await expect(call(), name).rejects.toThrow("ACCOUNT_SUSPENDED");
    }

    // The account is visible to its own session as suspended, so the frontend can explain it.
    await expect(provider.client.query(api.users.queries.getCurrentUser, {})).resolves.toMatchObject({ status: "suspended" });
    // Memberships stay recorded and the public listing is untouched.
    const [membership, company, claims] = await t.run(async (ctx) => [
      await ctx.db.query("companyMembers").withIndex("by_user", (q) => q.eq("countryUserId", provider.id)).unique(),
      await ctx.db.get("companies", provider.companyId),
      (await ctx.db.query("professionalClaims").take(10)).filter((claim) => claim.professionalId === otherProfessionalId),
    ] as const);
    expect(membership?.status).toBe("active");
    expect(company?.profileStatus).toBe("published");
    expect(claims).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("leads").take(1))).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("listingRequests").take(1))).toEqual([]);

    await countryAdmin.client.mutation(suspension.reinstateAccount, { countryUserId: provider.id });
    await expect(provider.client.query(api.workspace.queries.getMyAccountContext, {}))
      .resolves.toMatchObject({ hasCompanyActivities: true });
    await expect(provider.client.mutation(api.companies.mutations.updateCompanyProfile, {
      companyId: provider.companyId, headlineEn: "Edited after reinstatement",
    })).resolves.toBeNull();
    // Lead forms open only on managed listings: give the listing an active owner.
    await t.run(async (ctx) => {
      const now = Date.now();
      const countryUserId = await ctx.db.insert("countryUsers", {
        displayName: "Other owner", email: "other-owner@example.ma", preferredLocale: "fr",
        status: "active", createdAt: now, updatedAt: now,
      });
      await ctx.db.insert("professionalMembers", {
        professionalId: otherProfessionalId as Id<"professionals">, countryUserId, role: "owner", status: "active", updatedAt: now,
      });
    });
    await expect(provider.client.mutation(api.leads.mutations.submitPublicLead, {
      targetType: "professional", slug: "dr-other", contactName: "Reinstated visitor",
      contactEmail: "back@example.ma", message: "Please call me back about an appointment.",
      source: "professional_profile", submissionToken: nextToken(),
    })).resolves.toEqual({ status: "received" });
  });

  it("blocks a suspended administrator from the Administrative Workspace", async () => {
    const { t, owner } = await setup();
    const worker = await createAccount(t, "worker@example.test");
    await assignRole(t, worker.id, "country_admin");
    await owner.client.mutation(suspension.suspendAccount, { countryUserId: worker.id, reason: "Compromised" });
    await expect(worker.client.query(api.authorization.queries.getMyAdminAccess, {})).rejects.toThrow("ACCOUNT_SUSPENDED");
    await expect(worker.client.query(accounts.listSuspendedAccounts, { paginationOpts: PAGE })).rejects.toThrow("ACCOUNT_SUSPENDED");
  });

  it("records every change in the account history", async () => {
    const { t, owner, countryAdmin } = await setup();
    const target = await createAccount(t, "target@example.test");
    const worker = await createAccount(t, "worker@example.test");
    await assignRole(t, worker.id, "country_staff");

    await countryAdmin.client.mutation(suspension.suspendAccount, { countryUserId: target.id, reason: "  Spam leads  " });
    expect((await countryAdmin.client.query(accounts.listSuspendedAccounts, { paginationOpts: PAGE })).page)
      .toEqual([expect.objectContaining({ countryUserId: target.id, status: "suspended" })]);
    await countryAdmin.client.mutation(suspension.reinstateAccount, { countryUserId: target.id, reason: "Appeal accepted" });
    await countryAdmin.client.mutation(suspension.suspendAccount, { countryUserId: target.id, reason: "Spam again" });
    await countryAdmin.client.mutation(suspension.reinstateAccount, { countryUserId: target.id, reason: "   " });
    expect((await countryAdmin.client.query(accounts.listSuspendedAccounts, { paginationOpts: PAGE })).page).toEqual([]);

    const history = await countryAdmin.client.query(accounts.listAccountStatusEvents, {
      countryUserId: target.id, paginationOpts: PAGE,
    });
    expect(history.page.map(({ action, previousStatus, newStatus, reason, actorDisplayName }) => ({
      action, previousStatus, newStatus, reason, actorDisplayName,
    }))).toEqual([
      { action: "reinstated", previousStatus: "suspended", newStatus: "active", reason: undefined, actorDisplayName: "country-admin" },
      { action: "suspended", previousStatus: "active", newStatus: "suspended", reason: "Spam again", actorDisplayName: "country-admin" },
      { action: "reinstated", previousStatus: "suspended", newStatus: "active", reason: "Appeal accepted", actorDisplayName: "country-admin" },
      { action: "suspended", previousStatus: "active", newStatus: "suspended", reason: "Spam leads", actorDisplayName: "country-admin" },
    ]);

    // Failed attempts write nothing.
    await expect(countryAdmin.client.mutation(suspension.suspendAccount, { countryUserId: countryAdmin.id, reason: "x" }))
      .rejects.toThrow();
    expect((await owner.client.query(accounts.listAccountStatusEvents, {
      countryUserId: countryAdmin.id, paginationOpts: PAGE,
    })).page).toEqual([]);

    // The older owner-only worker controls are recorded in the same history.
    await owner.client.mutation(api.authorization.admin.suspendWorker, { countryUserId: worker.id });
    await owner.client.mutation(api.authorization.admin.reactivateWorker, { countryUserId: worker.id });
    expect((await owner.client.query(accounts.listAccountStatusEvents, {
      countryUserId: worker.id, paginationOpts: PAGE,
    })).page.map(({ action }) => action)).toEqual(["reinstated", "suspended"]);
  });
});
