/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

/**
 * Follow-up alerts: the email sent at a follow-up's due time, and the
 * workspace bell listing a member's overdue follow-ups.
 */

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

const SITE = "https://morocco.example.test";
const START = new Date("2027-03-10T09:00:00Z").getTime();
const HOUR = 60 * 60 * 1000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  vi.stubEnv("EMAIL_DEV_OUTBOX", "enabled");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("SITE_URL", SITE);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email, name: email.split("@")[0] }));
  const issuer = "https://test.convex.local";
  const client = t.withIdentity({ issuer, subject: `${authUserId}|s`, tokenIdentifier: `${issuer}|${authUserId}|s` });
  const countryUser = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { client, id: countryUser._id };
}

async function setup(t: TestBackend, slug: string) {
  const professionalId = await t.run((ctx) => ctx.db.insert("professionals", {
    slug, displayName: `Dr ${slug}`, profileStatus: "published", verificationStatus: "unverified", publishedAt: 1, updatedAt: 1,
  }));
  const owner = await createUser(t, `owner@${slug}.test`);
  const secretary = await createUser(t, `secretary@${slug}.test`);
  await t.run((ctx) => ctx.db.insert("professionalMembers", {
    professionalId, countryUserId: owner.id, role: "owner", status: "active", updatedAt: 1,
  }));
  const secretaryMemberId = await t.run((ctx) => ctx.db.insert("professionalMembers", {
    professionalId, countryUserId: secretary.id, role: "secretary", status: "active", updatedAt: 1,
  }));
  const leadId = await t.run((ctx) => ctx.db.insert("leads", {
    targetType: "professional", professionalId, contactName: "Patient Salma", contactEmail: "salma@private.test",
    message: "Private request", source: "professional_profile", status: "new", createdAt: START, updatedAt: START,
  }));
  const provider = { kind: "professional" as const, id: professionalId };
  return { professionalId, owner, secretary, secretaryMemberId, leadId, provider };
}

/** Morocco calendar date for a timestamp (UTC+1 outside Ramadan). */
function moroccoDate(timestamp: number) {
  return new Date(timestamp + HOUR).toISOString().slice(0, 10);
}

async function outbox(t: TestBackend) {
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  return await t.run((ctx) => ctx.db.query("devEmailOutbox").take(50));
}

async function runUntil(t: TestBackend, timestamp: number) {
  vi.setSystemTime(timestamp);
  return await outbox(t);
}

describe("due-time follow-up email", () => {
  it("emails the team at the due time, without the title or the patient's details", async () => {
    const t = createConvexTest(schema);
    const { owner, leadId, provider } = await setup(t, "due-email");
    const dueAt = START + 2 * HOUR;
    await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, {
      provider, leadId, dueDate: moroccoDate(dueAt), dueAt, title: "Call Salma back",
    });

    const mails = await runUntil(t, dueAt);
    expect(mails.map((mail) => mail.to).sort()).toEqual(["owner@due-email.test", "secretary@due-email.test"]);
    expect(mails[0]?.text).toContain(leadId);
    expect(mails[0]?.text).not.toContain("Salma");
    expect(mails[0]?.text).not.toContain("Call");
  });

  it("goes to the assignee only", async () => {
    const t = createConvexTest(schema);
    const { professionalId, owner, secretaryMemberId, leadId, provider } = await setup(t, "due-assigned");
    await owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, {
      professionalId, leadId, memberId: secretaryMemberId, expectedRevision: 0,
    });
    const dueAt = START + HOUR;
    await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId, dueDate: moroccoDate(dueAt), dueAt, title: "Rappel" });
    expect((await runUntil(t, dueAt)).map((mail) => mail.to)).toEqual(["secretary@due-assigned.test"]);
  });

  it("sends once at the new time after a reschedule, and never after completion or cancellation", async () => {
    const t = createConvexTest(schema);
    const { owner, leadId, provider } = await setup(t, "due-moves");
    const first = START + HOUR;
    const later = START + 3 * HOUR;
    const movedId = await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId, dueDate: moroccoDate(first), dueAt: first, title: "Moved" });
    await owner.client.mutation(api.leads.followUps.rescheduleLeadFollowUp, {
      provider, leadId, followUpId: movedId, expectedRevision: 1, dueDate: moroccoDate(later), dueAt: later,
    });
    const doneId = await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId, dueDate: moroccoDate(first), dueAt: first, title: "Done" });
    await owner.client.mutation(api.leads.followUps.completeLeadFollowUp, { provider, leadId, followUpId: doneId, expectedRevision: 1 });
    const cancelledId = await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId, dueDate: moroccoDate(first), dueAt: first, title: "Cancelled" });
    await owner.client.mutation(api.leads.followUps.cancelLeadFollowUp, { provider, leadId, followUpId: cancelledId, expectedRevision: 1 });

    const mails = await runUntil(t, later);
    // Only the rescheduled follow-up sends, once per team member.
    expect(mails.map((mail) => mail.to).sort()).toEqual(["owner@due-moves.test", "secretary@due-moves.test"]);
  });

  it("schedules nothing for date-only or past-due follow-ups", async () => {
    const t = createConvexTest(schema);
    const { owner, leadId, provider } = await setup(t, "due-none");
    await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId, dueDate: moroccoDate(START), title: "Date only" });
    const past = START - HOUR;
    await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId, dueDate: moroccoDate(past), dueAt: past, title: "Past" });
    expect(await runUntil(t, START + 24 * HOUR)).toEqual([]);
  });
});

describe("overdue follow-up bell", () => {
  async function bell(client: Awaited<ReturnType<typeof createUser>>["client"], now: number) {
    return await client.query(api.leads.followUpAlerts.getMyOverdueFollowUps, { now });
  }

  it("lists overdue follow-ups for the people reminded about them", async () => {
    const t = createConvexTest(schema);
    const { professionalId, owner, secretary, secretaryMemberId, leadId, provider } = await setup(t, "bell");
    const otherLeadId = await t.run((ctx) => ctx.db.insert("leads", {
      targetType: "professional", professionalId, contactName: "Patient Karim", message: "Private",
      source: "professional_profile", status: "new", createdAt: START, updatedAt: START,
    }));
    const dueAt = START + HOUR;
    const followUpId = await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId, dueDate: moroccoDate(dueAt), dueAt, title: "Rappeler" });
    await owner.client.mutation(api.leads.followUps.scheduleLeadFollowUp, { provider, leadId: otherLeadId, dueDate: moroccoDate(START + 5 * HOUR), dueAt: START + 5 * HOUR, title: "Later" });

    expect((await bell(owner.client, START)).items).toEqual([]);
    const now = START + 2 * HOUR;
    expect(await bell(owner.client, now)).toEqual({
      available: true,
      hasMore: false,
      items: [expect.objectContaining({ followUpId, leadId, contactName: "Patient Salma", title: "Rappeler", provider })],
    });

    // Assigned to the secretary: only the secretary is reminded.
    await owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, { professionalId, leadId, memberId: secretaryMemberId, expectedRevision: 0 });
    expect((await bell(owner.client, now)).items).toEqual([]);
    expect((await bell(secretary.client, now)).items.map((item) => item.followUpId)).toEqual([followUpId]);

    // Completed follow-ups leave the bell.
    await secretary.client.mutation(api.leads.followUps.completeLeadFollowUp, { provider, leadId, followUpId, expectedRevision: 1 });
    expect((await bell(secretary.client, now)).items).toEqual([]);
  });

  it("stays hidden for members who work no Leads", async () => {
    const t = createConvexTest(schema);
    const { professionalId } = await setup(t, "bell-editor");
    const editor = await createUser(t, "editor@bell-editor.test");
    await t.run((ctx) => ctx.db.insert("professionalMembers", {
      professionalId, countryUserId: editor.id as Id<"countryUsers">, role: "editor", status: "active", updatedAt: 1,
    }));
    expect(await bell(editor.client, START)).toEqual({ available: false, items: [], hasMore: false });
  });
});
