import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { digestEmailSecret } from "../users/email";

const siteUrl = "https://morocco.example.test";
const issuer = "https://auth.morocco.example.test";
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey
  .export({ format: "pem", type: "pkcs8" }).toString();
const invitations = api.professionals.invitations;
const team = api.professionals.team;
type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

async function account(t: TestBackend, email: string, provider = "email-code", verified = true) {
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", verified ? { email, emailVerificationTime: Date.now() } : { email });
    const session = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 600_000 });
    await ctx.db.insert("authAccounts", { userId, provider, providerAccountId: email, ...(verified ? { emailVerified: email } : {}) });
    return { userId, session };
  });
  const client = t.withIdentity({ issuer, subject: `${ids.userId}|${ids.session}` });
  const user = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { client, user };
}

function stubResend() {
  const emails: Array<{ to: string[]; text: string }> = [];
  const send = vi.fn(async (url: string, options: RequestInit) => {
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(options.headers).get("Idempotency-Key")).toMatch(/^professional-invitation\/[a-f0-9]{64}$/);
    emails.push(JSON.parse(String(options.body)));
    return new Response('{"id":"fake-delivery"}', { status: 200 });
  });
  vi.stubGlobal("fetch", send);
  return { emails, send };
}

function tokenFromEmail(text: string | undefined) {
  const token = text?.match(/\/invitation#professional-([a-f0-9]{64})/)?.[1];
  if (!token) throw new Error("Missing invite link.");
  return token;
}

async function setup() {
  const t = createConvexTest(schema);
  const stub = stubResend();
  const owner = await account(t, "doctor@example.test", "password");
  const { professionalId } = await owner.client.mutation(api.professionals.selfService.createMyProfessionalProfile, {
    slug: "dr-team", displayName: "Dr Team",
  });
  return { t, ...stub, owner, professionalId };
}

async function membershipOf(t: TestBackend, professionalId: Id<"professionals">, countryUserId: Id<"countryUsers">) {
  return await t.run(async (ctx) => await ctx.db.query("professionalMembers")
    .withIndex("by_professional_and_user", (q) => q.eq("professionalId", professionalId).eq("countryUserId", countryUserId)).unique());
}

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "test-resend-key");
  vi.stubEnv("RESEND_FROM_EMAIL", "Invitations <team@morocco.example.test>");
  vi.stubEnv("SITE_URL", siteUrl);
  vi.stubEnv("CONVEX_SITE_URL", issuer);
  vi.stubEnv("JWT_PRIVATE_KEY", fakeKey);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Professional Invitations", () => {
  it("invites a manager who accepts with a verified session for exactly the invited address", async () => {
    const { t, emails, owner, professionalId } = await setup();
    const email = "secretary@example.test";
    const legacy = await account(t, email, "password", false);
    const outsider = await account(t, "wrong@example.test");

    await owner.client.action(invitations.send, { professionalId, email: " Secretary@Example.Test ", locale: "en" });
    expect(emails[0]?.to).toEqual([email]);
    const token = tokenFromEmail(emails[0]?.text);
    const stored = await t.run((ctx) => ctx.db.query("professionalInvitations").first());
    expect(stored).toMatchObject({ role: "manager", status: "pending", delivery: "sent", email });
    expect(stored?.tokenDigest).toBe(await digestEmailSecret(token));
    expect(JSON.stringify(stored)).not.toContain(token);
    expect(stored!.expiresAt - stored!.sentAt).toBe(7 * 24 * 60 * 60_000);
    // A Professional token is never a valid Company token.
    await expect(outsider.client.mutation(api.companies.invitations.accept, { token })).rejects.toThrow("INVITATION_UNAVAILABLE");

    await expect(legacy.client.mutation(invitations.accept, { token })).rejects.toThrow("INVITATION_EMAIL_REQUIRED");
    expect(await legacy.client.query(invitations.getForRecipient, { token })).toEqual({ status: "email_required" });
    await expect(outsider.client.mutation(invitations.accept, { token })).rejects.toThrow("INVITATION_UNAVAILABLE");

    const secretary = await account(t, email);
    const managerDefaults = [
      "listing.edit",
      "listing.submit",
      "affiliations.manage",
      "leads.manage",
      "team.view",
    ];
    expect(await secretary.client.query(invitations.getForRecipient, { token })).toEqual({
      status: "ready",
      professionalName: "Dr Team",
      role: "manager",
      permissions: managerDefaults,
    });
    expect(await secretary.client.mutation(invitations.accept, { token })).toEqual({
      professionalSlug: "dr-team",
      role: "manager",
      permissions: managerDefaults,
    });
    await expect(secretary.client.mutation(invitations.accept, { token })).rejects.toThrow("INVITATION_UNAVAILABLE");
    expect((await membershipOf(t, professionalId, secretary.user._id))).toMatchObject({ role: "manager", status: "active" });

    // Owners see emails; the manager sees a read-only roster without emails.
    const ownerView = await owner.client.query(team.getProfessionalTeam, { slug: "dr-team" });
    expect(ownerView).toMatchObject({ canManage: true });
    expect(ownerView?.members.map((member) => member.email).sort()).toEqual(["doctor@example.test", email]);
    const managerView = await secretary.client.query(team.getProfessionalTeam, { slug: "dr-team" });
    expect(managerView?.canManage).toBe(false);
    expect(managerView?.members.every((member) => member.email === undefined)).toBe(true);
    await expect(owner.client.action(invitations.send, { professionalId, email, locale: "en" })).rejects.toThrow("INVITATION_MEMBER_EXISTS");
  });

  it("enforces Owner-only access, reports failed delivery, rotates links on resend, expires and revokes", async () => {
    const { t, emails, send, owner, professionalId } = await setup();
    const recipient = await account(t, "assistant@example.test");
    const args = { professionalId, email: "assistant@example.test", locale: "ar" } as const;

    // A manager (non-owner) cannot invite, list or revoke.
    const manager = await account(t, "manager@example.test");
    await t.run((ctx) => ctx.db.insert("professionalMembers", {
      professionalId, countryUserId: manager.user._id, role: "manager", status: "active", updatedAt: Date.now(),
    }));
    await expect(manager.client.action(invitations.send, args)).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");
    await expect(manager.client.query(invitations.listPending, { professionalId })).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");
    expect(send).not.toHaveBeenCalled();

    send.mockImplementationOnce(async () => new Response(null, { status: 503 }));
    await expect(owner.client.action(invitations.send, args)).rejects.toThrow("EMAIL_DELIVERY_FAILED");
    const [invitation] = (await owner.client.query(invitations.listPending, { professionalId })).invitations;
    if (!invitation) throw new Error("Missing invitation.");
    expect(invitation.delivery).toBe("failed");
    await expect(owner.client.action(invitations.send, args)).rejects.toThrow("INVITATION_ALREADY_PENDING");
    await expect(owner.client.action(invitations.send, { ...args, expectedSentAt: invitation.sentAt })).rejects.toThrow("EMAIL_RATE_LIMITED");
    await expect(manager.client.mutation(invitations.revoke, { professionalId, invitationId: invitation.id })).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");

    const resend = async () => {
      const sentAt = Date.now() - 61_000;
      await t.run((ctx) => ctx.db.patch("professionalInvitations", invitation.id, { sentAt }));
      await owner.client.action(invitations.send, { ...args, expectedSentAt: sentAt });
      return tokenFromEmail(emails.at(-1)?.text);
    };
    const firstLink = await resend();
    expect(emails.at(-1)?.text).toContain("/ar/invitation#professional-");
    await t.run((ctx) => ctx.db.patch("professionalInvitations", invitation.id, { expiresAt: Date.now() - 1 }));
    await expect(recipient.client.mutation(invitations.accept, { token: firstLink })).rejects.toThrow("INVITATION_UNAVAILABLE");
    expect((await owner.client.query(invitations.listPending, { professionalId })).invitations).toEqual([]);
    // An expired invitation can be sent again as a fresh invitation.
    await owner.client.action(invitations.send, args);
    const replacement = tokenFromEmail(emails.at(-1)?.text);
    expect(replacement).not.toBe(firstLink);
    await expect(recipient.client.mutation(invitations.accept, { token: firstLink })).rejects.toThrow("INVITATION_UNAVAILABLE");
    await owner.client.mutation(invitations.revoke, { professionalId, invitationId: invitation.id });
    await expect(recipient.client.mutation(invitations.accept, { token: replacement })).rejects.toThrow("INVITATION_UNAVAILABLE");
    await expect(owner.client.mutation(invitations.revoke, { professionalId, invitationId: invitation.id })).rejects.toThrow("INVITATION_UNAVAILABLE");
  });

  it("refuses administrative accounts", async () => {
    const { t, emails, owner, professionalId } = await setup();
    await t.mutation(internal.authorization.seed.seedAuthorization, {});
    const admin = await account(t, "staff-admin@example.test");
    await t.run(async (ctx) => {
      const role = await ctx.db.query("roles").withIndex("by_key", (q) => q.eq("key", "country_admin")).unique();
      if (role === null) throw new Error("country_admin role is not seeded");
      await ctx.db.insert("roleAssignments", {
        countryUserId: admin.user._id, roleId: role._id, grantedBy: owner.user._id, createdAt: Date.now(),
      });
    });
    await owner.client.action(invitations.send, { professionalId, email: "staff-admin@example.test", locale: "fr" });
    const token = tokenFromEmail(emails.at(-1)?.text);
    await expect(admin.client.mutation(invitations.accept, { token })).rejects.toThrow("ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP");
    expect(await membershipOf(t, professionalId, admin.user._id)).toBeNull();
  });

  it("lets an Owner remove a member and re-invite them, and lets members leave but not the last Owner", async () => {
    const { t, emails, owner, professionalId } = await setup();
    const secretary = await account(t, "secretary@example.test");
    await owner.client.action(invitations.send, { professionalId, email: "secretary@example.test", locale: "fr" });
    await secretary.client.mutation(invitations.accept, { token: tokenFromEmail(emails.at(-1)?.text) });
    const membership = await membershipOf(t, professionalId, secretary.user._id);
    if (!membership) throw new Error("Missing membership.");

    const remove = { professionalId, membershipId: membership._id, expectedUpdatedAt: membership.updatedAt };
    await expect(secretary.client.mutation(team.removeProfessionalTeamMember, remove)).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");
    await owner.client.mutation(team.removeProfessionalTeamMember, remove);
    expect((await membershipOf(t, professionalId, secretary.user._id))?.status).toBe("archived");
    expect(await secretary.client.query(team.getProfessionalTeam, { slug: "dr-team" })).toBeNull();

    // Re-inviting reactivates the retained row.
    await owner.client.action(invitations.send, { professionalId, email: "secretary@example.test", locale: "fr" });
    await secretary.client.mutation(invitations.accept, { token: tokenFromEmail(emails.at(-1)?.text) });
    expect(await membershipOf(t, professionalId, secretary.user._id)).toMatchObject({ _id: membership._id, status: "active", role: "manager" });

    await secretary.client.mutation(team.leaveProfessional, { professionalId });
    expect((await membershipOf(t, professionalId, secretary.user._id))?.status).toBe("archived");
    await expect(secretary.client.mutation(team.leaveProfessional, { professionalId })).rejects.toThrow("MEMBERSHIP_NOT_FOUND");
    await expect(owner.client.mutation(team.leaveProfessional, { professionalId })).rejects.toThrow("LAST_PROFESSIONAL_OWNER");
    const ownerMembership = await membershipOf(t, professionalId, owner.user._id);
    await expect(owner.client.mutation(team.removeProfessionalTeamMember, {
      professionalId, membershipId: ownerMembership!._id, expectedUpdatedAt: ownerMembership!.updatedAt,
    })).rejects.toThrow("LAST_PROFESSIONAL_OWNER");
  });

  it("reports canLeave accurately for sole Owner, Manager, and multi-Owner teams", async () => {
    const { t, emails, owner, professionalId } = await setup();
    const secretary = await account(t, "can-leave-manager@example.test");
    const coOwner = await account(t, "can-leave-coowner@example.test");

    // Sole active Owner cannot leave.
    expect(await owner.client.query(team.getProfessionalTeam, { slug: "dr-team" }))
      .toMatchObject({ canManage: true, canLeave: false });

    // Adding a Manager still leaves only one active Owner: Owner cannot leave, Manager can.
    await owner.client.action(invitations.send, {
      professionalId, email: "can-leave-manager@example.test", locale: "fr",
    });
    await secretary.client.mutation(invitations.accept, { token: tokenFromEmail(emails.at(-1)?.text) });
    expect(await owner.client.query(team.getProfessionalTeam, { slug: "dr-team" }))
      .toMatchObject({ canManage: true, canLeave: false });
    expect(await secretary.client.query(team.getProfessionalTeam, { slug: "dr-team" }))
      .toMatchObject({ canManage: false, canLeave: true });

    // Adding a second active Owner lets either Owner leave.
    await t.run((ctx) => ctx.db.insert("professionalMembers", {
      professionalId,
      countryUserId: coOwner.user._id,
      role: "owner",
      status: "active",
      updatedAt: Date.now(),
    }));
    expect(await owner.client.query(team.getProfessionalTeam, { slug: "dr-team" }))
      .toMatchObject({ canManage: true, canLeave: true });
    expect(await coOwner.client.query(team.getProfessionalTeam, { slug: "dr-team" }))
      .toMatchObject({ canManage: true, canLeave: true });

    // Once the second Owner leaves, the remaining Owner can no longer leave.
    await coOwner.client.mutation(team.leaveProfessional, { professionalId });
    expect(await owner.client.query(team.getProfessionalTeam, { slug: "dr-team" }))
      .toMatchObject({ canManage: true, canLeave: false });
  });

  it("creates one-time copyable invite links without Resend or SITE_URL and enforces granular role permissions", async () => {
    const { t, owner, professionalId } = await setup();
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("SITE_URL", "");

    const pendingBefore = await owner.client.query(invitations.listPending, { professionalId });
    expect(pendingBefore.deliveryAvailable).toBe(false);

    // Email send fails cleanly when unavailable, while createLink succeeds with custom permissions.
    await expect(
      owner.client.action(invitations.send, {
        professionalId,
        email: "sec@example.test",
        role: "secretary",
        locale: "en",
      }),
    ).rejects.toThrow("EMAIL_UNAVAILABLE");

    const { invitationPath, expiresAt } = await owner.client.action(invitations.createLink, {
      professionalId,
      email: "sec@example.test",
      role: "secretary",
      permissions: ["leads.manage", "team.view"],
      locale: "en",
    });
    expect(invitationPath).toMatch(/^\/en\/invitation#professional-[a-f0-9]{64}$/);
    expect(expiresAt).toBeGreaterThan(Date.now());
    const token = tokenFromEmail(invitationPath);

    const pendingAfter = await owner.client.query(invitations.listPending, { professionalId });
    expect(pendingAfter.invitations).toHaveLength(1);
    expect(pendingAfter.invitations[0]).toMatchObject({
      email: "sec@example.test",
      role: "secretary",
      permissions: ["leads.manage", "team.view"],
      delivery: "link_only",
    });

    // Rotating the link invalidates the first token immediately (without 60s email resend cooldown).
    const rotated = await owner.client.action(invitations.createLink, {
      professionalId,
      email: "sec@example.test",
      role: "secretary",
      permissions: ["leads.manage", "team.view"],
      expectedSentAt: pendingAfter.invitations[0]!.sentAt,
      locale: "fr",
    });
    const nextToken = tokenFromEmail(rotated.invitationPath);
    expect(nextToken).not.toBe(token);

    const secretary = await account(t, "sec@example.test");
    await expect(secretary.client.mutation(invitations.accept, { token })).rejects.toThrow("INVITATION_UNAVAILABLE");
    expect(await secretary.client.mutation(invitations.accept, { token: nextToken })).toEqual({
      professionalSlug: "dr-team",
      role: "secretary",
      permissions: ["leads.manage", "team.view"],
    });

    // Secretary can access Leads and read-only Team, but NOT profile edits, submission, or workspace overview.
    expect(await secretary.client.query(api.leads.queries.listProfessionalLeads, {
      professionalId,
      locale: "en",
      paginationOpts: { cursor: null, numItems: 10 },
    })).toMatchObject({ page: [] });
    expect(await secretary.client.query(team.getProfessionalTeam, { slug: "dr-team" }))
      .toMatchObject({ canManage: false, viewerRole: "secretary" });
    expect(await secretary.client.query(api.professionals.selfService.getProfessionalWorkspaceBySlug, { slug: "dr-team" }))
      .toBeNull();
    await expect(
      secretary.client.mutation(api.professionals.mutations.updateProfessionalProfile, {
        professionalId,
        displayName: "Unauthorized Rename",
      }),
    ).rejects.toThrow("FORBIDDEN");
    await expect(
      secretary.client.mutation(api.professionals.selfService.submitMyProfessionalForReview, {
        professionalId,
      }),
    ).rejects.toThrow("FORBIDDEN");

    // Owner updates secretary to editor with listing.edit (no listing.submit, no leads.manage).
    const secRow = await membershipOf(t, professionalId, secretary.user._id);
    await owner.client.mutation(team.updateProfessionalTeamMember, {
      professionalId,
      membershipId: secRow!._id,
      role: "editor",
      status: "active",
      permissions: ["listing.edit"],
      expectedUpdatedAt: secRow!.updatedAt,
    });

    // Now they can edit the profile, but cannot submit for review, read leads, or view team.
    await secretary.client.mutation(api.professionals.mutations.updateProfessionalProfile, {
      professionalId,
      displayName: "Dr Team Updated",
    });
    await expect(
      secretary.client.mutation(api.professionals.selfService.submitMyProfessionalForReview, {
        professionalId,
      }),
    ).rejects.toThrow("FORBIDDEN");
    await expect(
      secretary.client.query(api.leads.queries.listProfessionalLeads, {
        professionalId,
        locale: "en",
        paginationOpts: { cursor: null, numItems: 10 },
      }),
    ).rejects.toThrow("FORBIDDEN");
    expect(await secretary.client.query(team.getProfessionalTeam, { slug: "dr-team" })).toBeNull();

    // Owner suspends editor -> access revoked immediately.
    const updatedRow = await membershipOf(t, professionalId, secretary.user._id);
    await owner.client.mutation(team.updateProfessionalTeamMember, {
      professionalId,
      membershipId: updatedRow!._id,
      role: "editor",
      status: "suspended",
      permissions: ["listing.edit"],
      expectedUpdatedAt: updatedRow!.updatedAt,
    });
    await expect(
      secretary.client.mutation(api.professionals.mutations.updateProfessionalProfile, {
        professionalId,
        displayName: "Suspended Edit",
      }),
    ).rejects.toThrow("FORBIDDEN");
  });

  it("allows delegated team.manage members to manage non-owners without escalating privileges", async () => {
    const { t, owner, professionalId } = await setup();
    const teamAdmin = await account(t, "team-admin@example.test");
    const helper = await account(t, "helper@example.test");
    await t.run(async (ctx) => {
      await ctx.db.insert("professionalMembers", {
        professionalId,
        countryUserId: teamAdmin.user._id,
        role: "manager",
        permissions: ["listing.edit", "team.view", "team.manage"],
        status: "active",
        updatedAt: Date.now(),
      });
    });

    // Delegated team manager can invite a secretary via link, but cannot grant team.manage.
    await expect(
      teamAdmin.client.action(invitations.createLink, {
        professionalId,
        email: "helper@example.test",
        role: "manager",
        permissions: ["team.manage"],
        locale: "en",
      }),
    ).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");

    const { invitationPath } = await teamAdmin.client.action(invitations.createLink, {
      professionalId,
      email: "helper@example.test",
      role: "secretary",
      permissions: ["leads.manage"],
      locale: "en",
    });
    await helper.client.mutation(invitations.accept, { token: tokenFromEmail(invitationPath) });

    const ownerRow = await membershipOf(t, professionalId, owner.user._id);
    const teamAdminRow = await membershipOf(t, professionalId, teamAdmin.user._id);
    const helperRow = await membershipOf(t, professionalId, helper.user._id);

    // Cannot edit Owner, cannot edit self, cannot promote helper to owner or grant team.manage.
    await expect(
      teamAdmin.client.mutation(team.updateProfessionalTeamMember, {
        professionalId,
        membershipId: ownerRow!._id,
        role: "manager",
        status: "active",
        expectedUpdatedAt: ownerRow!.updatedAt,
      }),
    ).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");
    await expect(
      teamAdmin.client.mutation(team.updateProfessionalTeamMember, {
        professionalId,
        membershipId: teamAdminRow!._id,
        role: "manager",
        status: "active",
        permissions: ["listing.edit", "leads.manage", "team.manage"],
        expectedUpdatedAt: teamAdminRow!.updatedAt,
      }),
    ).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");
    await expect(
      teamAdmin.client.mutation(team.updateProfessionalTeamMember, {
        professionalId,
        membershipId: helperRow!._id,
        role: "owner",
        status: "active",
        expectedUpdatedAt: helperRow!.updatedAt,
      }),
    ).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");
    await expect(
      teamAdmin.client.mutation(team.updateProfessionalTeamMember, {
        professionalId,
        membershipId: helperRow!._id,
        role: "manager",
        status: "active",
        permissions: ["team.manage"],
        expectedUpdatedAt: helperRow!.updatedAt,
      }),
    ).rejects.toThrow("PROFESSIONAL_OWNER_REQUIRED");

    // Can update helper's non-owner role/permissions and remove helper.
    await teamAdmin.client.mutation(team.updateProfessionalTeamMember, {
      professionalId,
      membershipId: helperRow!._id,
      role: "editor",
      status: "active",
      permissions: ["listing.edit"],
      expectedUpdatedAt: helperRow!.updatedAt,
    });
    const helperUpdated = await membershipOf(t, professionalId, helper.user._id);
    expect(helperUpdated).toMatchObject({ role: "editor", permissions: ["listing.edit"] });

    await teamAdmin.client.mutation(team.removeProfessionalTeamMember, {
      professionalId,
      membershipId: helperUpdated!._id,
      expectedUpdatedAt: helperUpdated!.updatedAt,
    });
    expect((await membershipOf(t, professionalId, helper.user._id))?.status).toBe("archived");
  });
});
