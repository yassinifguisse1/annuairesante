/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";

/**
 * Professional Lead assignment: a Professional's team (owner, manager,
 * secretary) can give a Lead to one member, filter the inbox by assignee, and
 * export by scope. Assignment stays inside one Professional.
 */

type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;
type Role = "owner" | "manager" | "secretary" | "editor";

const PAGE = { numItems: 10, cursor: null };

async function createUser(t: TestBackend, email: string) {
  const authUserId = await t.run((ctx) => ctx.db.insert("users", { email, name: email.split("@")[0] }));
  const issuer = "https://test.convex.local";
  const client = t.withIdentity({
    issuer,
    subject: `${authUserId}|session`,
    tokenIdentifier: `${issuer}|${authUserId}|session`,
  });
  const countryUser = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { client, id: countryUser._id, displayName: countryUser.displayName };
}

function createProfessional(t: TestBackend, slug: string) {
  return t.run((ctx) => ctx.db.insert("professionals", {
    slug, displayName: `Dr ${slug}`, profileStatus: "published", verificationStatus: "unverified",
    publishedAt: 1, updatedAt: 1,
  }));
}

function addMember(
  t: TestBackend,
  professionalId: Id<"professionals">,
  countryUserId: Id<"countryUsers">,
  role: Role,
  status: "active" | "suspended" | "archived" = "active",
) {
  return t.run((ctx) => ctx.db.insert("professionalMembers", {
    professionalId, countryUserId, role, status, updatedAt: Date.now(),
  }));
}

function createLead(t: TestBackend, professionalId: Id<"professionals">, createdAt: number) {
  return t.run((ctx) => ctx.db.insert("leads", {
    targetType: "professional",
    professionalId,
    contactName: `Patient ${createdAt}`,
    contactEmail: `patient-${createdAt}@private.test`,
    message: "Private request",
    source: "professional_profile",
    status: "new",
    createdAt,
    updatedAt: createdAt,
  }));
}

async function team(t: TestBackend, slug: string) {
  const professionalId = await createProfessional(t, slug);
  const owner = await createUser(t, `owner@${slug}.test`);
  const secretary = await createUser(t, `secretary@${slug}.test`);
  const ownerMemberId = await addMember(t, professionalId, owner.id, "owner");
  const secretaryMemberId = await addMember(t, professionalId, secretary.id, "secretary");
  return { professionalId, owner, secretary, ownerMemberId, secretaryMemberId };
}

describe("Professional Lead assignment", () => {
  it("offers assignment only once a second member can work Leads", async () => {
    const t = createConvexTest(schema);
    const professionalId = await createProfessional(t, "solo");
    const owner = await createUser(t, "owner@solo.test");
    const editor = await createUser(t, "editor@solo.test");
    await addMember(t, professionalId, owner.id, "owner");
    await addMember(t, professionalId, editor.id, "editor");

    const context = () => owner.client.query(api.leads.queries.getProfessionalLeadContextBySlug, { slug: "solo" });
    expect(await context()).toMatchObject({ canAssign: false });

    const secretary = await createUser(t, "secretary@solo.test");
    await addMember(t, professionalId, secretary.id, "secretary");
    expect(await context()).toMatchObject({ canAssign: true });
  });

  it("lists only active members who work Leads, and only for members of that Professional", async () => {
    const t = createConvexTest(schema);
    const { professionalId, secretary } = await team(t, "candidates");
    const manager = await createUser(t, "manager@candidates.test");
    const editor = await createUser(t, "editor@candidates.test");
    const suspended = await createUser(t, "suspended@candidates.test");
    const outsider = await createUser(t, "outsider@candidates.test");
    await addMember(t, professionalId, manager.id, "manager");
    await addMember(t, professionalId, editor.id, "editor");
    await addMember(t, professionalId, suspended.id, "secretary", "suspended");
    await addMember(t, await createProfessional(t, "candidates-other"), outsider.id, "owner");

    const candidates = await secretary.client.query(api.leads.assignment.listProfessionalLeadAssignees, { professionalId });
    expect(candidates.map((candidate) => candidate.role).sort()).toEqual(["manager", "owner", "secretary"]);
    expect(candidates.every((candidate) => Object.keys(candidate).sort().join(",") === "displayName,memberId,role")).toBe(true);
    await expect(editor.client.query(api.leads.assignment.listProfessionalLeadAssignees, { professionalId })).rejects.toThrow("FORBIDDEN");
    await expect(outsider.client.query(api.leads.assignment.listProfessionalLeadAssignees, { professionalId })).rejects.toThrow("FORBIDDEN");
  });

  it("assigns, reassigns and clears with revision checks and named activity", async () => {
    const t = createConvexTest(schema);
    const { professionalId, owner, secretary, ownerMemberId, secretaryMemberId } = await team(t, "assign");
    const leadId = await createLead(t, professionalId, 100);
    const assign = (memberId: Id<"professionalMembers"> | null, expectedRevision: number, actor = owner) =>
      actor.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, { professionalId, leadId, memberId, expectedRevision });
    const read = () => owner.client.query(api.leads.queries.getProfessionalLead, { professionalId, leadId, locale: "en" });

    expect((await read()).assignment).toBeUndefined();
    await assign(secretaryMemberId, 0);
    expect((await read()).assignment).toEqual({
      assignee: { status: "active", memberId: secretaryMemberId, displayName: secretary.displayName },
      revision: 1,
    });
    await expect(assign(ownerMemberId, 0)).rejects.toThrow("LEAD_ASSIGNMENT_CHANGED");

    // The secretary works Leads too, so may hand it back.
    await assign(ownerMemberId, 1, secretary);
    await assign(null, 2);
    expect((await read()).assignment).toEqual({ assignee: null, revision: 3 });

    const activity = await owner.client.query(api.leads.activity.listLeadActivity, {
      provider: { kind: "professional", id: professionalId }, leadId, paginationOpts: PAGE,
    });
    expect(activity.page.map(({ kind, fromAssigneeDisplayName, toAssigneeDisplayName }) => ({ kind, fromAssigneeDisplayName, toAssigneeDisplayName }))).toEqual([
      { kind: "lead_unassigned", fromAssigneeDisplayName: owner.displayName, toAssigneeDisplayName: null },
      { kind: "lead_reassigned", fromAssigneeDisplayName: secretary.displayName, toAssigneeDisplayName: owner.displayName },
      { kind: "lead_assigned", fromAssigneeDisplayName: null, toAssigneeDisplayName: secretary.displayName },
    ]);
  });

  it("rejects editors, suspended members and members of another Professional as assignees", async () => {
    const t = createConvexTest(schema);
    const { professionalId, owner } = await team(t, "reject");
    const editor = await createUser(t, "editor@reject.test");
    const suspended = await createUser(t, "suspended@reject.test");
    const outsider = await createUser(t, "outsider@reject.test");
    const otherProfessionalId = await createProfessional(t, "reject-other");
    const editorMemberId = await addMember(t, professionalId, editor.id, "editor");
    const suspendedMemberId = await addMember(t, professionalId, suspended.id, "secretary", "suspended");
    const outsiderMemberId = await addMember(t, otherProfessionalId, outsider.id, "owner");
    const leadId = await createLead(t, professionalId, 100);
    const otherLeadId = await createLead(t, otherProfessionalId, 200);

    for (const memberId of [editorMemberId, suspendedMemberId, outsiderMemberId]) {
      await expect(owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, {
        professionalId, leadId, memberId, expectedRevision: 0,
      })).rejects.toThrow("LEAD_ASSIGNEE_UNAVAILABLE");
    }
    await expect(editor.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, {
      professionalId, leadId, memberId: null, expectedRevision: 0,
    })).rejects.toThrow("FORBIDDEN");
    await expect(owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, {
      professionalId, leadId: otherLeadId, memberId: null, expectedRevision: 0,
    })).rejects.toThrow("LEAD_NOT_FOUND");
  });

  it("filters the inbox, counts and export by assignment scope", async () => {
    const t = createConvexTest(schema);
    const { professionalId, owner, secretary, secretaryMemberId } = await team(t, "scopes");
    const assigned = await createLead(t, professionalId, 300);
    const cleared = await createLead(t, professionalId, 200);
    const never = await createLead(t, professionalId, 100);
    await owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, { professionalId, leadId: assigned, memberId: secretaryMemberId, expectedRevision: 0 });
    await owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, { professionalId, leadId: cleared, memberId: secretaryMemberId, expectedRevision: 0 });
    await owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, { professionalId, leadId: cleared, memberId: null, expectedRevision: 1 });

    const list = async (actor: typeof owner, assignmentScope?: "all" | "mine" | "unassigned") =>
      (await actor.client.query(api.leads.queries.listProfessionalLeads, {
        professionalId, locale: "en", paginationOpts: PAGE, ...(assignmentScope ? { assignmentScope } : {}),
      })).page.map((lead) => lead.id);
    expect(await list(owner)).toEqual([assigned, cleared, never]);
    expect(await list(secretary, "mine")).toEqual([assigned]);
    expect(await list(owner, "mine")).toEqual([]);
    expect(await list(owner, "unassigned")).toEqual([cleared, never]);

    const provider = { kind: "professional" as const, id: professionalId };
    const counts = await owner.client.query(api.leads.queries.getLeadCounts, { provider, assignmentScope: "unassigned" });
    expect(counts.counts.new.count).toBe(2);
    const exported = await secretary.client.query(api.leads.export.exportProviderLeads, { provider, locale: "en", assignmentScope: "mine" });
    expect(exported.rows.map((row) => row.contactName)).toEqual(["Patient 300"]);
    const unassignedExport = await owner.client.query(api.leads.export.exportProviderLeads, { provider, locale: "en", assignmentScope: "unassigned" });
    expect(unassignedExport.rows.map((row) => row.contactName)).toEqual(["Patient 200", "Patient 100"]);
  });

  it("shows an assignee who left the team as inactive", async () => {
    const t = createConvexTest(schema);
    const { professionalId, owner, secretaryMemberId } = await team(t, "inactive");
    const leadId = await createLead(t, professionalId, 100);
    await owner.client.mutation(api.leads.assignment.setProfessionalLeadAssignee, { professionalId, leadId, memberId: secretaryMemberId, expectedRevision: 0 });
    await t.run((ctx) => ctx.db.patch("professionalMembers", secretaryMemberId, { status: "suspended" }));

    const lead = await owner.client.query(api.leads.queries.getProfessionalLead, { professionalId, leadId, locale: "en" });
    expect(lead.assignment).toEqual({ assignee: { status: "inactive" }, revision: 1 });
    expect(await owner.client.query(api.leads.queries.getProfessionalLeadContextBySlug, { slug: "inactive" }))
      .toMatchObject({ canAssign: false });
  });
});
