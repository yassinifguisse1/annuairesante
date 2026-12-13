/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { RoleKey } from "../authorization/catalog";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

/**
 * Provider communications (B1, B2/S22, S2, S11b, S12, S21): notification
 * scheduling and recipients, Lead form gating, pending items, follow-up
 * digests and Lead retention. Email goes to the development outbox.
 */

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const SITE = "https://morocco.example.test";
let counter = 0;
const nextToken = () => `token-${++counter}-${Date.now()}`;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("EMAIL_DEV_OUTBOX", "enabled");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("SITE_URL", SITE);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function createUser(t: TestBackend, email: string, preferredLocale?: "fr" | "ar" | "en") {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email, name: email.split("@")[0] }));
  const issuer = "https://test.convex.local";
  const client = t.withIdentity({ issuer, subject: `${authUserId}|s`, tokenIdentifier: `${issuer}|${authUserId}|s` });
  const countryUser = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  if (preferredLocale) await t.run((ctx) => ctx.db.patch("countryUsers", countryUser._id, { preferredLocale }));
  return { client, id: countryUser._id, email };
}

async function assignRole(t: TestBackend, countryUserId: Id<"countryUsers">, key: RoleKey) {
  await t.run(async (ctx) => {
    const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (role === null) throw new Error(`Missing role ${key}`);
    await ctx.db.insert("roleAssignments", { countryUserId, roleId: role._id, createdAt: Date.now() });
  });
}

async function admin(t: TestBackend, email = "admin@example.ma") {
  await t.mutation(internal.authorization.seed.seedAuthorization, {});
  const user = await createUser(t, email);
  await assignRole(t, user.id, "country_admin");
  return user;
}

function professional(t: TestBackend, slug: string, profileStatus: "published" | "pending_review" | "draft" = "published") {
  return t.run((ctx) => ctx.db.insert("professionals", {
    slug, displayName: `Dr ${slug}`, profileStatus, verificationStatus: "unverified",
    ...(profileStatus === "published" ? { publishedAt: Date.now() } : {}), updatedAt: Date.now(),
  }));
}

function company(t: TestBackend, slug: string) {
  return t.run((ctx) => ctx.db.insert("companies", {
    slug, displayName: `Clinique ${slug}`, profileStatus: "published", verificationStatus: "unverified",
    publishedAt: Date.now(), updatedAt: Date.now(),
  }));
}

function addProfessionalMember(
  t: TestBackend, professionalId: Id<"professionals">, countryUserId: Id<"countryUsers">,
  role: "owner" | "manager", status: "active" | "archived" = "active",
) {
  return t.run((ctx) => ctx.db.insert("professionalMembers", { professionalId, countryUserId, role, status, updatedAt: Date.now() }));
}

function addCompanyMember(
  t: TestBackend, companyId: Id<"companies">, countryUserId: Id<"countryUsers">,
  role: "owner" | "manager" | "sales" | "staff", status: "active" | "archived" | "suspended" = "active",
) {
  return t.run((ctx) => ctx.db.insert("companyMembers", { companyId, countryUserId, role, status, updatedAt: Date.now() }));
}

function suspendAccount(t: TestBackend, countryUserId: Id<"countryUsers">) {
  return t.run((ctx) => ctx.db.patch("countryUsers", countryUserId, { status: "suspended" }));
}

function leadArgs(targetType: "professional" | "company", slug: string, overrides: Record<string, unknown> = {}) {
  return {
    targetType, slug, contactName: "Visitor Salma", contactEmail: "salma.visitor@example.ma",
    contactPhone: "06 12 34 56 78", message: "Je souhaite prendre rendez-vous la semaine prochaine.",
    source: targetType === "professional" ? "professional_profile" : "company_profile",
    submissionToken: nextToken(), ...overrides,
  } as Parameters<TestBackend["mutation"]>[1];
}

async function clearOutbox(t: TestBackend) {
  await t.run(async (ctx) => {
    for (const mail of await ctx.db.query("devEmailOutbox").take(100)) await ctx.db.delete("devEmailOutbox", mail._id);
  });
}

async function outbox(t: TestBackend) {
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  return await t.run((ctx) => ctx.db.query("devEmailOutbox").take(100));
}

describe("new Lead notifications (B1, S12)", () => {
  it("emails active owners and managers, without personal data, in each recipient's language", async () => {
    const t = createConvexTest(schema);
    const professionalId = await professional(t, "dr-amal");
    const owner = await createUser(t, "owner.amal@example.ma", "ar");
    const manager = await createUser(t, "manager.amal@example.ma", "en");
    const suspended = await createUser(t, "suspended.amal@example.ma");
    const removed = await createUser(t, "removed.amal@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    await addProfessionalMember(t, professionalId, manager.id, "manager");
    await addProfessionalMember(t, professionalId, suspended.id, "manager");
    await addProfessionalMember(t, professionalId, removed.id, "manager", "archived");
    await suspendAccount(t, suspended.id);

    await expect(t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-amal", { locale: "en" })))
      .resolves.toEqual({ status: "received" });
    const mails = await outbox(t);
    const providerMails = mails.filter((mail) => mail.to !== "salma.visitor@example.ma");
    expect(providerMails.map((mail) => mail.to).sort()).toEqual(["manager.amal@example.ma", "owner.amal@example.ma"]);
    for (const mail of providerMails) {
      const content = `${mail.subject}\n${mail.text}`;
      expect(content).not.toContain("Salma");
      expect(content).not.toContain("salma.visitor");
      expect(content).not.toContain("612345678");
      expect(content).not.toContain("rendez-vous");
      expect(mail.text).toContain(`${SITE}/`);
    }
    expect(providerMails.find((mail) => mail.to === "owner.amal@example.ma")?.text).toContain(`${SITE}/ar/`);
    expect(providerMails.find((mail) => mail.to === "manager.amal@example.ma")?.text).toContain(`${SITE}/en/`);

    // S12: the visitor gets one confirmation, in the page language, with no promised reply time.
    const confirmation = mails.filter((mail) => mail.to === "salma.visitor@example.ma");
    expect(confirmation).toHaveLength(1);
    expect(confirmation[0]?.text).toContain(`${SITE}/en/`);
    expect(confirmation[0]?.text).not.toMatch(/\b\d+\s*(hours?|h|days?)\b/i);

    // The Lead keeps the page language and starts its retention clock.
    const [lead] = await t.run((ctx) => ctx.db.query("leads").take(1));
    expect(lead).toMatchObject({ contactLocale: "en", contactPhone: "+212612345678", lastActivityAt: expect.any(Number) });
  });

  it("also emails the active Sales assignee of a Company Lead, once", async () => {
    const t = createConvexTest(schema);
    const companyId = await company(t, "atlas");
    const owner = await createUser(t, "owner.atlas@example.ma");
    const sales = await createUser(t, "sales.atlas@example.ma");
    await addCompanyMember(t, companyId, owner.id, "owner");
    const salesMemberId = await addCompanyMember(t, companyId, sales.id, "sales");
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("company", "atlas", { contactEmail: undefined }));
    await outbox(t);
    const [lead] = await t.run((ctx) => ctx.db.query("leads").take(1));
    await t.run((ctx) => ctx.db.patch("leads", lead!._id, { assignment: { memberId: salesMemberId, revision: 1 } }));
    await clearOutbox(t);

    // Re-running the notifier for an assigned Lead adds the assignee; keys keep sends idempotent.
    await t.action(internal.notifications.delivery.notifyNewLead, { leadId: lead!._id, confirmVisitor: false });
    const recipients = (await outbox(t)).map((mail) => mail.to).sort();
    expect(recipients).toEqual(["owner.atlas@example.ma", "sales.atlas@example.ma"]);
  });

  it("names the requested equipment as each recipient's inbox does, and keeps the plain text without any", async () => {
    const t = createConvexTest(schema);
    const companyId = await company(t, "materiel");
    for (const locale of ["fr", "ar", "en"] as const) {
      const member = await createUser(t, `${locale}.materiel@example.ma`, locale);
      await addCompanyMember(t, companyId, member.id, locale === "fr" ? "owner" : "manager");
    }
    const longName = `Lit X1\r\nBcc: intrus@example.ma ${"très ".repeat(15)}long`;
    await t.run(async (ctx) => {
      const names = { nameFr: "Lit médicalisé", nameAr: "سرير طبي", nameEn: "Hospital bed", status: "active" as const, updatedAt: 1 };
      const equipmentCategoryId = await ctx.db.insert("equipmentCategories", { key: "beds", slug: "beds", ...names });
      const equipmentTypeId = await ctx.db.insert("equipmentTypes", { key: "bed", slug: "bed", equipmentCategoryId, ...names });
      for (const product of [{ slug: "named", name: "Confort 3000" }, { slug: "unnamed" }, { slug: "long", name: longName }]) {
        await ctx.db.insert("companyEquipment", {
          companyId, equipmentTypeId, ...product, status: "active", updatedAt: 1,
          offersSale: true, offersRental: false, offersDelivery: false, offersInstallation: false, offersMaintenance: false,
        });
      }
      await ctx.db.insert("companyEquipment", {
        companyId, slug: "custom", name: "Table sur mesure", status: "active", updatedAt: 1,
        offersSale: true, offersRental: false, offersDelivery: false, offersInstallation: false, offersMaintenance: false,
      });
    });
    const send = async (productSlug?: string) => {
      await clearOutbox(t);
      await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("company", "materiel", {
        locale: "fr", ...(productSlug === undefined ? {} : { productSlug, source: "medical_equipment" }),
      }));
      const mails = await outbox(t);
      const [lead] = await t.run((ctx) => ctx.db.query("leads").order("desc").take(1));
      const provider = mails.filter((mail) => mail.to !== "salma.visitor@example.ma");
      expect(provider).toHaveLength(3);
      for (const mail of provider) {
        expect(`${mail.subject}\n${mail.text}`).not.toMatch(/Salma|salma\.visitor|612345678|rendez-vous/);
        expect(mail.subject).not.toMatch(/[\r\n]/);
        expect(mail.idempotencyKey).toMatch(new RegExp(`^lead-new/${lead!._id}/`));
      }
      const of = (locale: string) => provider.find((mail) => mail.to === `${locale}.materiel@example.ma`)!;
      return { fr: of("fr"), ar: of("ar"), en: of("en") };
    };

    const named = await send("named");
    expect(named.fr.subject).toBe("Nouvelle demande pour « Confort 3000 » · Annuaire Santé Maroc");
    expect(named.ar.subject).toBe("طلب جديد بخصوص «Confort 3000» · دليل الصحة المغرب");
    expect(named.en.subject).toBe('New request for "Confort 3000" · Annuaire Santé Morocco');
    for (const mail of Object.values(named)) expect(mail.text).toContain("Confort 3000");

    // An item without its own name takes its type's name, in the recipient's language.
    const unnamed = await send("unnamed");
    for (const [mail, name] of [[unnamed.fr, "Lit médicalisé"], [unnamed.ar, "سرير طبي"], [unnamed.en, "Hospital bed"]] as const) {
      expect(mail.subject).toContain(name);
      expect(mail.text).toContain(name);
    }

    // Equipment missing from the catalogue has only the name its Company gave it.
    const custom = await send("custom");
    for (const mail of Object.values(custom)) expect(mail.subject).toContain("Table sur mesure");

    const long = await send("long");
    expect(long.fr.subject).toMatch(/^Nouvelle demande pour « Lit X1 Bcc: intrus@example\.ma .*… » · Annuaire Santé Maroc$/);
    expect(long.fr.subject.length).toBeLessThan(120);
    expect(long.fr.text).toContain(longName.replace("\r\n", " "));

    const plain = await send();
    expect(plain.fr.subject).toBe("Nouvelle demande reçue · Annuaire Santé Maroc");
    expect(plain.fr.text).toMatch(/^Une nouvelle demande de contact est arrivée pour « Clinique materiel »\./);
    expect(plain.ar.subject).toBe("طلب جديد · دليل الصحة المغرب");
    expect(plain.ar.text).toMatch(/^وصل طلب تواصل جديد إلى «Clinique materiel»\./);
    expect(plain.en.subject).toBe("New request received · Annuaire Santé Morocco");
    expect(plain.en.text).toMatch(/^A new contact request has arrived for "Clinique materiel"\./);
  });

  it("sends nothing for a honeypot Lead", async () => {
    const t = createConvexTest(schema);
    const professionalId = await professional(t, "dr-spam");
    const owner = await createUser(t, "owner.spam@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-spam", { hpField: "bot" }));
    expect(await outbox(t)).toEqual([]);
  });
});

describe("Lead form gating (B2/S22)", () => {
  it("accepts Leads only when an active owner or manager can read them", async () => {
    const t = createConvexTest(schema);
    const professionalId = await professional(t, "dr-unmanaged");
    const available = () => t.query(api.leads.availability.isLeadFormAvailable, { targetType: "professional", slug: "dr-unmanaged" });
    const submit = () => t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-unmanaged"));

    expect(await available()).toBe(false);
    await expect(submit()).rejects.toThrow("LEAD_TARGET_UNMANAGED");

    const removed = await createUser(t, "removed@example.ma");
    await addProfessionalMember(t, professionalId, removed.id, "owner", "archived");
    expect(await available()).toBe(false);

    const owner = await createUser(t, "owner@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    expect(await available()).toBe(true);

    await suspendAccount(t, owner.id);
    expect(await available()).toBe(false);
    await expect(submit()).rejects.toThrow("LEAD_TARGET_UNMANAGED");
    expect(await t.run((ctx) => ctx.db.query("leads").take(1))).toEqual([]);
  });

  it("does not count Sales or staff as managing a Company", async () => {
    const t = createConvexTest(schema);
    const companyId = await company(t, "sales-only");
    const sales = await createUser(t, "sales@example.ma");
    await addCompanyMember(t, companyId, sales.id, "sales");
    expect(await t.query(api.leads.availability.isLeadFormAvailable, { targetType: "company", slug: "sales-only" })).toBe(false);
    expect(await t.query(api.leads.availability.isLeadFormAvailable, { targetType: "company", slug: "missing" })).toBe(false);
  });
});

describe("decision emails and pending items (S2)", () => {
  it("emails the Claimant when a Claim needs information, and lists it as pending", async () => {
    const t = createConvexTest(schema);
    const reviewer = await admin(t);
    await professional(t, "dr-claim");
    const claimant = await createUser(t, "claimant@example.ma");
    const { claimId } = await claimant.client.mutation(api.claims.mutations.submitProfessionalClaim, {
      slug: "dr-claim", claimantStatement: "Je suis le médecin de cette fiche.", claimantSelfAttestation: true,
    });
    await reviewer.client.mutation(api.claims.mutations.requestProfessionalClaimInformation, {
      claimId, message: "Merci d’envoyer votre numéro d’ordre.",
    });
    const mails = (await outbox(t)).filter((mail) => mail.to === "claimant@example.ma");
    expect(mails).toHaveLength(1);
    expect(mails[0]?.text).toContain("Merci d’envoyer votre numéro d’ordre.");
    expect(mails[0]?.text).toContain(`${SITE}/fr/`);

    const pending = await claimant.client.query(api.workspace.pending.getMyPendingItems, {});
    expect(pending.claims).toEqual([{ kind: "professional", name: "Dr dr-claim", slug: "dr-claim", status: "needs_more_information" }]);
  });

  it("emails active owners, not managers, when an administrator suspends their listing", async () => {
    const t = createConvexTest(schema);
    const reviewer = await admin(t);
    const professionalId = await professional(t, "dr-suspended");
    const owner = await createUser(t, "owner.s@example.ma");
    const manager = await createUser(t, "manager.s@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    await addProfessionalMember(t, professionalId, manager.id, "manager");
    await reviewer.client.mutation(api.professionals.mutations.suspendProfessional, {
      professionalId, reason: "Coordonnées invérifiables.",
    });
    const mails = await outbox(t);
    expect(mails.map((mail) => mail.to)).toEqual(["owner.s@example.ma"]);
    expect(mails[0]?.text).toContain("Coordonnées invérifiables.");
  });
});

describe("follow-up reminders (S11b)", () => {
  it("emails one daily digest per worker and skips spam Leads, whose follow-ups are cancelled", async () => {
    const t = createConvexTest(schema);
    vi.setSystemTime(new Date("2027-03-10T09:00:00Z"));
    const professionalId = await professional(t, "dr-digest");
    const owner = await createUser(t, "owner.digest@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    const provider = { kind: "professional" as const, id: professionalId };
    for (const name of ["Visitor One", "Visitor Two"]) {
      await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-digest", { contactName: name, contactEmail: undefined }));
    }
    await outbox(t);
    await clearOutbox(t);
    const leads = await t.run((ctx) => ctx.db.query("leads").take(10));
    for (const lead of leads) {
      await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId: lead._id, dueDate: "2027-03-10", title: "Rappeler" });
    }
    await owner.client.mutation(api.leads.spam.setLeadSpamState, { provider, leadId: leads[1]!._id, spam: true });
    expect(await t.run((ctx) => ctx.db.query("leadFollowUps").take(10)))
      .toEqual(expect.arrayContaining([expect.objectContaining({ leadId: leads[1]!._id, cancelledAt: expect.any(Number) })]));

    await t.mutation(internal.leads.reminders.startFollowUpDigest, {});
    const mails = await outbox(t);
    expect(mails).toHaveLength(1);
    expect(mails[0]?.to).toBe("owner.digest@example.ma");
    expect(mails[0]?.text).toContain(leads[0]!._id);
    expect(mails[0]?.text).not.toContain(leads[1]!._id);
    expect(mails[0]?.text).not.toContain("Visitor");
    expect(await t.run((ctx) => ctx.db.query("leadFollowUpDigests").take(1))).toEqual([]);
  });

  it("sends an assigned Professional Lead's reminder to the assignee only, and to the team once the assignee leaves", async () => {
    const t = createConvexTest(schema);
    vi.setSystemTime(new Date("2027-03-10T09:00:00Z"));
    const professionalId = await professional(t, "dr-assigned-digest");
    const owner = await createUser(t, "owner.assigned@example.ma");
    const secretary = await createUser(t, "secretary.assigned@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    const secretaryMemberId = await t.run((ctx) => ctx.db.insert("professionalMembers", {
      professionalId, countryUserId: secretary.id, role: "secretary", status: "active", updatedAt: Date.now(),
    }));
    const provider = { kind: "professional" as const, id: professionalId };
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-assigned-digest", { contactEmail: undefined }));
    await outbox(t);
    await clearOutbox(t);
    const [lead] = await t.run((ctx) => ctx.db.query("leads").take(1));
    await owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, {
      professionalId, leadId: lead!._id, memberId: secretaryMemberId, expectedRevision: 0,
    });
    await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId: lead!._id, dueDate: "2027-03-10", title: "Rappeler" });

    await t.mutation(internal.leads.reminders.startFollowUpDigest, {});
    expect((await outbox(t)).map((mail) => mail.to)).toEqual(["secretary.assigned@example.ma"]);

    await clearOutbox(t);
    await t.run((ctx) => ctx.db.patch("professionalMembers", secretaryMemberId, { status: "suspended" }));
    await t.mutation(internal.leads.reminders.startFollowUpDigest, {});
    expect((await outbox(t)).map((mail) => mail.to)).toEqual(["owner.assigned@example.ma"]);
  });
});

describe("Sales reminder backfill (S11b)", () => {
  it("copies the assignee of assigned Company Leads onto older open follow-ups", async () => {
    const t = createConvexTest(schema);
    const companyId = await company(t, "backfill");
    const owner = await createUser(t, "owner.backfill@example.ma");
    const sales = await createUser(t, "sales.backfill@example.ma");
    await addCompanyMember(t, companyId, owner.id, "owner");
    const salesMemberId = await addCompanyMember(t, companyId, sales.id, "sales");
    const provider = { kind: "company" as const, id: companyId };
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("company", "backfill"));
    const [lead] = await t.run((ctx) => ctx.db.query("leads").take(1));
    const followUpId = await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, {
      provider, leadId: lead!._id, dueDate: "2027-01-10",
    });
    // As if assigned before follow-ups carried the assignee.
    await t.run((ctx) => ctx.db.patch("leads", lead!._id, { assignment: { memberId: salesMemberId, revision: 1 } }));

    await expect(t.mutation(internal.leads.followUps.backfillFollowUpAssignees, { cursor: null }))
      .resolves.toMatchObject({ count: 1, isDone: true });
    expect(await t.run((ctx) => ctx.db.get("leadFollowUps", followUpId))).toMatchObject({ assigneeMemberId: salesMemberId });
    const reminders = await sales.client.query(api.leads.followUps.getProviderFollowUps, { provider, now: Date.UTC(2027, 0, 9) });
    expect(reminders.upcoming.items).toMatchObject([{ id: followUpId }]);
  });
});

describe("Lead retention (S21)", () => {
  it("deletes Leads, with their children, after the retention period and keeps recent ones", async () => {
    const t = createConvexTest(schema);
    const professionalId = await professional(t, "dr-retention");
    const owner = await createUser(t, "owner.r@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    const provider = { kind: "professional" as const, id: professionalId };
    vi.setSystemTime(new Date("2024-01-01T10:00:00Z"));
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-retention", { contactName: "Old Visitor" }));
    const [oldLead] = await t.run((ctx) => ctx.db.query("leads").take(1));
    await owner.client.mutation(api.leads.notes.addLeadNote, { provider, leadId: oldLead!._id, body: "Ancienne note" });
    vi.setSystemTime(new Date("2026-06-01T10:00:00Z"));
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-retention", { contactName: "Recent Visitor" }));
    await outbox(t);

    const result = await t.mutation(internal.leads.retention.sweepExpiredLeads, {});
    expect(result.done).toBe(true);
    const remaining = await t.run((ctx) => ctx.db.query("leads").take(10));
    expect(remaining.map((lead) => lead.contactName)).toEqual(["Recent Visitor"]);
    expect(await t.run((ctx) => ctx.db.query("leadNotes").take(10))).toEqual([]);
  });

  it("deletes a requester's Lead data on request", async () => {
    const t = createConvexTest(schema);
    const professionalId = await professional(t, "dr-erase");
    const owner = await createUser(t, "owner.e@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-erase", { contactEmail: "Erase.Me@Example.ma" }));
    await t.mutation(api.leads.mutations.submitPublicLead, leadArgs("professional", "dr-erase", { contactEmail: "keep@example.ma" }));
    await outbox(t);
    expect(await t.query(internal.leads.retention.previewRequesterLeadData, { email: "erase.me@example.ma" }))
      .toMatchObject({ byEmail: 1, byAccount: 0 });
    await expect(t.mutation(internal.leads.retention.deleteRequesterLeadData, { email: "erase.me@example.ma" }))
      .resolves.toMatchObject({ done: true });
    expect((await t.run((ctx) => ctx.db.query("leads").take(10))).map((lead) => lead.contactEmail)).toEqual(["keep@example.ma"]);
  });
});

describe("contact phone normalization (S4)", () => {
  it("saves a national Moroccan number in E.164 and refuses a short one", async () => {
    const t = createConvexTest(schema);
    const professionalId = await professional(t, "dr-phone", "draft");
    const owner = await createUser(t, "owner.phone@example.ma");
    await addProfessionalMember(t, professionalId, owner.id, "owner");
    const contactMethodId = await owner.client.mutation(api.professionals.contacts.addContactMethod, {
      professionalId, type: "phone", value: "06 12 34 56 78", isPublic: true,
    });
    expect(await t.run((ctx) => ctx.db.get("professionalContactMethods", contactMethodId)))
      .toMatchObject({ value: "+212612345678" });
    await expect(owner.client.mutation(api.professionals.contacts.addContactMethod, {
      professionalId, type: "whatsapp", value: "06 12", isPublic: true,
    })).rejects.toThrow("INVALID_PHONE");
  });
});
