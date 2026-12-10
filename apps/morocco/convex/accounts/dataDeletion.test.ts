/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const deletion = internal.accounts.dataDeletion;

async function createAccount(t: TestBackend, email: string) {
  const [userId, sessionId] = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { email, name: email.split("@")[0] });
    const sessionId = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 60_000 });
    await ctx.db.insert("authRefreshTokens", { sessionId, expirationTime: Date.now() + 60_000 });
    const accountId = await ctx.db.insert("authAccounts", { userId, provider: "password", providerAccountId: email });
    await ctx.db.insert("authVerificationCodes", {
      accountId, provider: "password", code: "digest", expirationTime: Date.now() + 60_000,
    });
    return [userId, sessionId] as const;
  });
  const client = t.withIdentity({ issuer: "https://morocco.example.test", subject: `${userId}|${sessionId}` });
  const profile = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { client, id: profile._id, userId, email };
}

async function suspend(t: TestBackend, countryUserId: Id<"countryUsers">) {
  await t.run((ctx) => ctx.db.patch("countryUsers", countryUserId, { status: "suspended", updatedAt: Date.now() }));
}

function insertProfessional(t: TestBackend, slug: string, profileStatus: "draft" | "published") {
  return t.run((ctx) => ctx.db.insert("professionals", {
    slug,
    displayName: `Listing ${slug}`,
    profileStatus,
    verificationStatus: "unverified",
    updatedAt: Date.now(),
    ...(profileStatus === "published" ? { publishedAt: Date.now() } : {}),
  }));
}

function insertCompany(t: TestBackend, slug: string, profileStatus: "draft" | "published") {
  return t.run((ctx) => ctx.db.insert("companies", {
    slug,
    displayName: `Listing ${slug}`,
    profileStatus,
    verificationStatus: "unverified",
    updatedAt: Date.now(),
    ...(profileStatus === "published" ? { publishedAt: Date.now() } : {}),
  }));
}

function addProfessionalMember(t: TestBackend, professionalId: Id<"professionals">, countryUserId: Id<"countryUsers">) {
  return t.run((ctx) => ctx.db.insert("professionalMembers", {
    professionalId, countryUserId, role: "owner", status: "active", updatedAt: Date.now(),
  }));
}

function addCompanyMember(t: TestBackend, companyId: Id<"companies">, countryUserId: Id<"countryUsers">) {
  return t.run((ctx) => ctx.db.insert("companyMembers", {
    companyId, countryUserId, role: "owner", status: "active", updatedAt: Date.now(),
  }));
}

/** A Lead with one note, one follow-up and one status event. */
function insertProfessionalLead(
  t: TestBackend,
  professionalId: Id<"professionals">,
  actor: Id<"countryUsers">,
  requesterCountryUserId?: Id<"countryUsers">,
) {
  return t.run(async (ctx) => {
    const now = Date.now();
    const leadId = await ctx.db.insert("leads", {
      targetType: "professional",
      professionalId,
      contactName: "Visitor",
      contactEmail: "visitor@example.test",
      message: "Hello, I would like an appointment.",
      source: "professional_profile",
      status: "new",
      createdAt: now,
      updatedAt: now,
      ...(requesterCountryUserId ? { requesterCountryUserId } : {}),
    });
    await ctx.db.insert("leadNotes", {
      leadId, body: "Call back", authorCountryUserId: actor, authorDisplayName: "Owner",
      createdAt: now, updatedAt: now, revision: 1,
    });
    await ctx.db.insert("leadFollowUps", { leadId, dueDate: "2026-12-31", completedAt: null, revision: 1 });
    await ctx.db.insert("leadStatusEvents", {
      leadId, previousStatus: "new", status: "contacted", actorDisplayName: "Owner",
      actorCountryUserId: actor, createdAt: now,
    });
    return leadId;
  });
}

async function runUntilDone(t: TestBackend, countryUserId: Id<"countryUsers">, email: string) {
  const runs = [];
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const result = await t.mutation(deletion.deleteAccountData, { countryUserId, confirmEmail: email });
    runs.push(result);
    if (result.done) return runs;
  }
  throw new Error("deleteAccountData never finished");
}

function totals(runs: { deleted: Record<string, number> }[]) {
  const sum: Record<string, number> = {};
  for (const run of runs) {
    for (const [table, count] of Object.entries(run.deleted)) sum[table] = (sum[table] ?? 0) + count;
  }
  return sum;
}

describe("account data deletion (internal, operator-run)", () => {
  it("refuses an active account, a mismatched e-mail and an account with administrative access", async () => {
    const t = createConvexTest(schema);
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const account = await createAccount(t, "person@example.test");

    await expect(t.mutation(deletion.deleteAccountData, { countryUserId: account.id, confirmEmail: account.email }))
      .rejects.toThrow(/ACCOUNT_STILL_ACTIVE/);

    await suspend(t, account.id);
    await expect(t.mutation(deletion.deleteAccountData, { countryUserId: account.id, confirmEmail: "other@example.test" }))
      .rejects.toThrow(/CONFIRM_EMAIL_MISMATCH/);

    await t.run(async (ctx) => {
      const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", "country_staff")).unique();
      if (role === null) throw new Error("missing role");
      await ctx.db.insert("roleAssignments", { countryUserId: account.id, roleId: role._id, createdAt: Date.now() });
    });
    await expect(t.mutation(deletion.deleteAccountData, { countryUserId: account.id, confirmEmail: account.email }))
      .rejects.toThrow(/ACCOUNT_HAS_ADMIN_ACCESS/);
    const preview = await t.query(deletion.previewAccountDeletion, { countryUserId: account.id });
    expect(preview?.blockers).toContain("role_assignment");
    await expect(t.run((ctx) => ctx.db.get("countryUsers", account.id))).resolves.not.toBeNull();
  });

  it("deletes the account, its sole-owned draft listings and its Lead data, and keeps published and shared listings", async () => {
    const t = createConvexTest(schema);
    const account = await createAccount(t, "Owner@Example.test");
    const colleague = await createAccount(t, "colleague@example.test");

    // Draft only this account manages: deleted with everything under it.
    const draft = await insertProfessional(t, "solo-draft", "draft");
    await addProfessionalMember(t, draft, account.id);
    const draftLead = await insertProfessionalLead(t, draft, account.id);
    const evidenceStorage = await t.run(async (ctx) => {
      const storageId = await ctx.storage.store(new Blob(["id card"], { type: "application/pdf" }));
      const requestId = await ctx.db.insert("professionalVerificationRequests", {
        professionalId: draft, requestedLevel: "identity", submittedByCountryUserId: account.id,
        status: "draft", applicantStatement: "Mine", createdAt: Date.now(), updatedAt: Date.now(),
      });
      await ctx.db.insert("professionalVerificationEvidence", {
        requestId, kind: "identity_document", storageId, fileName: "id.pdf", contentType: "application/pdf",
        byteSize: 7, uploadedByCountryUserId: account.id, uploadedAt: Date.now(),
      });
      return storageId;
    });

    // Draft shared with a colleague: kept, only the membership goes.
    const sharedDraft = await insertProfessional(t, "shared-draft", "draft");
    await addProfessionalMember(t, sharedDraft, account.id);
    await addProfessionalMember(t, sharedDraft, colleague.id);

    // Published company: kept with its Leads, only the membership goes.
    const company = await insertCompany(t, "published-clinic", "published");
    await addCompanyMember(t, company, account.id);
    const companyLead = await t.run((ctx) => ctx.db.insert("leads", {
      targetType: "company", companyId: company, contactName: "Visitor", message: "Retained lead",
      source: "company_profile", status: "new", createdAt: Date.now(), updatedAt: Date.now(),
    }));

    // A Lead this account sent as a visitor to someone else's published listing.
    const otherListing = await insertProfessional(t, "other-published", "published");
    await addProfessionalMember(t, otherListing, colleague.id);
    const sentLead = await insertProfessionalLead(t, otherListing, colleague.id, account.id);

    await t.run((ctx) => ctx.db.insert("countryUserStatusEvents", {
      countryUserId: account.id, action: "suspended", previousStatus: "active", newStatus: "suspended",
      reason: "Deletion requested", actorCountryUserId: colleague.id, createdAt: Date.now(),
    }));
    await suspend(t, account.id);

    const preview = await t.query(deletion.previewAccountDeletion, { countryUserId: account.id });
    expect(preview?.blockers).toEqual([]);
    expect(preview?.requestedLeads).toBe(1);
    expect(preview?.listings).toEqual(expect.arrayContaining([
      expect.objectContaining({ slug: "solo-draft", action: "delete_draft_listing" }),
      expect.objectContaining({ slug: "shared-draft", action: "remove_membership", otherMembers: true }),
      expect.objectContaining({ slug: "published-clinic", action: "remove_membership" }),
    ]));

    const runs = await runUntilDone(t, account.id, "owner@example.test");
    const last = runs.at(-1)!;
    expect(last).toMatchObject({ done: true, accountDeleted: true });
    expect(runs.flatMap((run) => run.deletedListings)).toEqual([
      { kind: "professional", id: draft, slug: "solo-draft" },
    ]);
    expect(runs.flatMap((run) => run.removedMemberships).map((row) => row.slug).sort())
      .toEqual(["published-clinic", "shared-draft"]);
    expect(totals(runs)).toMatchObject({
      countryUsers: 1, users: 1, authSessions: 1, authRefreshTokens: 1, authAccounts: 1, authVerificationCodes: 1,
      professionals: 1, leads: 2, leadNotes: 2, leadFollowUps: 2, leadStatusEvents: 2,
      professionalVerificationRequests: 1, professionalVerificationEvidence: 1, _storage: 1,
      countryUserStatusEvents: 1, professionalMembers: 2, companyMembers: 1,
    });

    await t.run(async (ctx) => {
      expect(await ctx.db.get("countryUsers", account.id)).toBeNull();
      expect(await ctx.db.get("users", account.userId)).toBeNull();
      expect(await ctx.db.get("professionals", draft)).toBeNull();
      expect(await ctx.db.get("leads", draftLead)).toBeNull();
      expect(await ctx.db.get("leads", sentLead)).toBeNull();
      expect(await ctx.db.system.get("_storage", evidenceStorage)).toBeNull();
      // Retained: published and shared listings, their other members and Leads.
      expect(await ctx.db.get("professionals", sharedDraft)).not.toBeNull();
      expect(await ctx.db.get("companies", company)).not.toBeNull();
      expect(await ctx.db.get("leads", companyLead)).not.toBeNull();
      expect(await ctx.db.get("countryUsers", colleague.id)).not.toBeNull();
      expect(await ctx.db.get("users", colleague.userId)).not.toBeNull();
      const sharedMembers = await ctx.db.query("professionalMembers")
        .withIndex("by_professional", (q) => q.eq("professionalId", sharedDraft)).take(5);
      expect(sharedMembers.map((member) => member.countryUserId)).toEqual([colleague.id]);
      const companyMembers = await ctx.db.query("companyMembers")
        .withIndex("by_company", (q) => q.eq("companyId", company)).take(5);
      expect(companyMembers).toEqual([]);
    });

    // Re-running after completion is a no-op.
    await expect(t.mutation(deletion.deleteAccountData, { countryUserId: account.id, confirmEmail: account.email }))
      .resolves.toMatchObject({ done: true, accountDeleted: true, deleted: {} });
  });

  it("works in bounded batches and reports done: false until finished", async () => {
    const t = createConvexTest(schema);
    const account = await createAccount(t, "busy@example.test");
    const draft = await insertProfessional(t, "busy-draft", "draft");
    await addProfessionalMember(t, draft, account.id);
    for (let index = 0; index < 60; index += 1) {
      await insertProfessionalLead(t, draft, account.id);
    }
    await suspend(t, account.id);

    const runs = await runUntilDone(t, account.id, account.email);
    expect(runs.length).toBeGreaterThan(1);
    expect(runs[0]!.done).toBe(false);
    expect(runs.every((run) => Object.values(run.deleted).reduce((sum, count) => sum + count, 0) <= 200)).toBe(true);
    expect(totals(runs)).toMatchObject({ leads: 60, leadNotes: 60, leadFollowUps: 60, leadStatusEvents: 60, professionals: 1 });
  });
});
