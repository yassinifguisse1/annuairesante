import { describe, expect, it } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const PAGE = { numItems: 10, cursor: null };
const window = { fromAt: 0, toAt: 8_640_000_000_000 };
let tokenCounter = 0;

async function createUser(t: TestBackend, email: string, role?: RoleKey) {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email, name: email.split("@")[0] }));
  const issuer = "https://spam.test";
  const authenticated = t.withIdentity({ issuer, subject: `${authUserId}|session`, tokenIdentifier: `${issuer}|${authUserId}|session` });
  const countryUser = await authenticated.mutation(api.users.mutations.ensureCurrentUser, {});
  if (role !== undefined) {
    await t.run(async (ctx) => {
      const found = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", role)).unique();
      if (found === null) throw new Error("Missing role " + role);
      await ctx.db.insert("roleAssignments", { countryUserId: countryUser._id, roleId: found._id, createdAt: 1 });
    });
  }
  return { authenticated, countryUser };
}

async function setup() {
  const t = createConvexTest(schema);
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const admin = await createUser(t, "admin@example.test", "country_admin");
  const owner = await createUser(t, "owner@example.test");
  const professionalId = await t.run((ctx) => ctx.db.insert("professionals", {
    slug: "spam-target", displayName: "Dr Spam Target", profileStatus: "published",
    verificationStatus: "unverified", publishedAt: 1, updatedAt: 1,
  }));
  await t.run((ctx) => ctx.db.insert("professionalMembers", {
    professionalId, countryUserId: owner.countryUser._id, role: "owner", status: "active", updatedAt: 1,
  }));
  return { t, admin, owner, professionalId };
}

function submit(t: TestBackend, overrides: Record<string, unknown> = {}) {
  tokenCounter += 1;
  return t.mutation(api.leads.mutations.submitPublicLead, {
    targetType: "professional",
    slug: "spam-target",
    contactName: "Amina",
    contactEmail: "amina@example.ma",
    message: "Bonjour, je souhaite un rendez-vous.",
    source: "professional_profile",
    submissionToken: `spam-token-${tokenCounter}`,
    ...overrides,
  });
}

async function leadIds(t: TestBackend, professionalId: Id<"professionals">) {
  return await t.run(async (ctx) => (await ctx.db.query("leads")
    .withIndex("by_professional_visibility_and_created", (q) => q.eq("professionalId", professionalId))
    .collect()).map((lead) => lead._id));
}

describe("lead spam signals on submission", () => {
  it("keeps every flagged Lead and only hides honeypot hits from the Provider", async () => {
    const { t, owner, professionalId } = await setup();
    await submit(t);
    await submit(t, { message: "Promo https://a.example et https://b.example" });
    await submit(t, { hpField: "bot" });

    const leads = await t.run((ctx) => ctx.db.query("leads")
      .withIndex("by_professional_visibility_and_created", (q) => q.eq("professionalId", professionalId)).collect());
    expect(leads).toHaveLength(3);
    expect(leads.map(({ spamState, spamSignals, spamHidden }) => ({ spamState, spamSignals, spamHidden }))).toEqual([
      { spamState: undefined, spamSignals: undefined, spamHidden: undefined },
      { spamState: "suspected", spamSignals: ["links"], spamHidden: undefined },
      { spamState: "suspected", spamSignals: ["honeypot"], spamHidden: true },
    ]);

    const provider = { kind: "professional" as const, id: professionalId };
    const list = await owner.authenticated.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", paginationOpts: PAGE,
    });
    expect(list.page).toHaveLength(2);
    const counts = await owner.authenticated.query(api.leads.queries.getLeadCounts, { provider });
    expect(counts.total.count).toBe(2);
    expect(counts.spam.count).toBe(1);
    const hidden = await owner.authenticated.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", spam: true, paginationOpts: PAGE,
    });
    expect(hidden.page.map(({ id, spam }) => ({ id, spam }))).toEqual([
      { id: leads[2]!._id, spam: { state: "suspected", signals: ["honeypot"], hidden: true } },
    ]);
    // The Provider can still open a hidden Lead to confirm it or clear it.
    await expect(owner.authenticated.query(api.leads.queries.getProfessionalLead, {
      professionalId, leadId: leads[2]!._id, locale: "fr",
    })).resolves.toMatchObject({ spam: { state: "suspected", hidden: true } });
  });

  it("flags high volume from one account before the hard rate limit", async () => {
    const { t, professionalId } = await setup();
    const visitor = await createUser(t, "visitor@example.test");
    for (let index = 0; index < 4; index += 1) {
      tokenCounter += 1;
      await visitor.authenticated.mutation(api.leads.mutations.submitPublicLead, {
        targetType: "professional", slug: "spam-target", contactName: "Visitor", contactEmail: "v@example.ma",
        message: "Bonjour", source: "professional_profile", submissionToken: `volume-${tokenCounter}`,
      });
    }
    const states = await t.run(async (ctx) => (await ctx.db.query("leads")
      .withIndex("by_professional_visibility_and_created", (q) => q.eq("professionalId", professionalId)).collect())
      .map((lead) => lead.spamSignals ?? []));
    expect(states).toEqual([[], [], [], ["high_volume"]]);
  });
});

describe("Provider spam moderation", () => {
  it("marks spam with a reason, drops it from default lists and counts, and keeps it under the spam filter", async () => {
    const { t, owner, professionalId } = await setup();
    await submit(t);
    await submit(t, { contactName: "Second" });
    const [first, second] = await leadIds(t, professionalId);
    const provider = { kind: "professional" as const, id: professionalId };

    await expect(owner.authenticated.mutation(api.leads.spam.setLeadSpamState, {
      provider, leadId: second!, spam: true, reason: "x".repeat(501),
    })).rejects.toThrow("under 500");
    await expect(owner.authenticated.mutation(api.leads.spam.setLeadSpamState, {
      provider, leadId: second!, spam: true, reason: " Fake booking ",
    })).resolves.toEqual({ state: "spam", hidden: true });

    const list = (spam?: boolean) => owner.authenticated.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", ...(spam ? { spam } : {}), paginationOpts: PAGE,
    });
    expect((await list()).page.map(({ id }) => id)).toEqual([first]);
    expect((await list(true)).page.map(({ id }) => id)).toEqual([second]);
    const counts = await owner.authenticated.query(api.leads.queries.getLeadCounts, { provider });
    expect({ total: counts.total.count, spam: counts.spam.count, new: counts.counts.new.count }).toEqual({ total: 1, spam: 1, new: 1 });
    const monthStart = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1);
    const overview = await owner.authenticated.query(api.leads.queries.getLeadOverview, { provider, monthStart });
    expect(overview.newLeads.count).toBe(1);
    const searched = await owner.authenticated.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", search: "Second", paginationOpts: PAGE,
    });
    expect(searched.page).toHaveLength(0);
    const searchedSpam = await owner.authenticated.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", search: "Second", spam: true, paginationOpts: PAGE,
    });
    expect(searchedSpam.page.map(({ id }) => id)).toEqual([second]);

    await owner.authenticated.mutation(api.leads.spam.setLeadSpamState, { provider, leadId: second!, spam: false });
    expect((await list()).page).toHaveLength(2);
    const history = await owner.authenticated.query(api.leads.spam.getLeadSpamHistory, { provider, leadId: second! });
    expect(history).toMatchObject([
      { action: "marked_not_spam", reason: null, actorDisplayName: expect.any(String) },
      { action: "marked_spam", reason: "Fake booking" },
    ]);
  });

  it("lets the Provider clear a honeypot hit", async () => {
    const { t, owner, professionalId } = await setup();
    await submit(t, { hpField: "bot" });
    const [leadId] = await leadIds(t, professionalId);
    const provider = { kind: "professional" as const, id: professionalId };
    await owner.authenticated.mutation(api.leads.spam.setLeadSpamState, { provider, leadId: leadId!, spam: false });
    const list = await owner.authenticated.query(api.leads.queries.listProfessionalLeads, {
      professionalId, locale: "fr", paginationOpts: PAGE,
    });
    expect(list.page).toMatchObject([{ id: leadId, spam: { state: "not_spam", hidden: false } }]);
  });

  it("is limited to the Provider's own members", async () => {
    const { t, admin, professionalId } = await setup();
    await submit(t);
    const [leadId] = await leadIds(t, professionalId);
    const provider = { kind: "professional" as const, id: professionalId };
    const outsider = await createUser(t, "outsider@example.test");
    for (const caller of [admin, outsider]) {
      await expect(caller.authenticated.mutation(api.leads.spam.setLeadSpamState, { provider, leadId: leadId!, spam: true })).rejects.toThrow();
      await expect(caller.authenticated.query(api.leads.spam.getLeadSpamHistory, { provider, leadId: leadId! })).rejects.toThrow();
    }
  });
});

describe("admin spam reporting", () => {
  it("reports spam and suspected counts without exposing Lead contents", async () => {
    const { t, admin, owner, professionalId } = await setup();
    await submit(t);
    await submit(t, { contactName: "Linky", message: "See https://a.example and https://b.example" });
    await submit(t, { contactName: "Bot", hpField: "bot" });
    const [, linky] = await leadIds(t, professionalId);
    await owner.authenticated.mutation(api.leads.spam.setLeadSpamState, {
      provider: { kind: "professional", id: professionalId }, leadId: linky!, spam: true, reason: "Private reason",
    });

    const stats = await admin.authenticated.query(api.leads.adminQueries.getAdminLeadOversightStats, { filters: window, observedAt: Date.now() });
    expect(stats.total).toBe(1);
    expect(stats.spam).toMatchObject({ total: 1, suspected: 1, capped: false });
    expect(stats.spam.volumes.reduce((sum, { count }) => sum + count, 0)).toBe(1);
    const scoped = await admin.authenticated.query(api.leads.adminQueries.getAdminLeadOversightStats, {
      filters: { ...window, targetType: "company" }, observedAt: Date.now(),
    });
    expect(scoped.spam).toMatchObject({ total: 0, suspected: 0 });

    const list = await admin.authenticated.query(api.leads.adminQueries.listAdminLeadOversight, {
      filters: window, locale: "en", paginationOpts: PAGE,
    });
    expect(list.page).toHaveLength(1);
    const exposed = JSON.stringify({ stats, list });
    for (const forbidden of ["Linky", "Bot", "Private reason", "https://", "honeypot", "spamState"]) {
      expect(exposed).not.toContain(forbidden);
    }
  });
});
