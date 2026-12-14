import { Buffer } from "node:buffer";
import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import schema from "../schema";
import { createConvexTest } from "../test.setup";
import { digestEmailSecret, normalizeEmail } from "../users/email";

const siteUrl = "https://morocco.example.test";
const issuer = "https://auth.morocco.example.test";
const fakeKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey
  .export({ format: "pem", type: "pkcs8" }).toString();
const invitations = api.companies.invitations;
const emailProvider = "email-code";
type TestBackend = ReturnType<typeof createConvexTest<typeof schema.tables>>;

async function account(t: TestBackend, email: string, provider = "password", verified = true) {
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", verified ? { email, emailVerificationTime: Date.now() } : { email });
    const session = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 600_000 });
    await ctx.db.insert("authAccounts", { userId, provider, providerAccountId: email, ...(verified ? { emailVerified: email } : {}) });
    return { userId, session };
  });
  const client = t.withIdentity({ issuer, subject: `${ids.userId}|${ids.session}` });
  const user = await client.mutation(api.users.mutations.ensureCurrentUser, {});
  return { ...ids, client, user };
}

function stubResend() {
  const emails: Array<{ to: string[]; text: string }> = [];
  const send = vi.fn(async (url: string, options: RequestInit) => {
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(options.headers).get("Idempotency-Key")).toMatch(/^(company-invitation|email-code)\/[a-f0-9]{64}$/);
    emails.push(JSON.parse(String(options.body)));
    return new Response('{"id":"fake-delivery"}', { status: 200 });
  });
  vi.stubGlobal("fetch", send);
  return { emails, send };
}

function tokenFromEmail(text: string) {
  const token = text.match(/\/invitation#([a-f0-9]{64})/)?.[1];
  if (!token) throw new Error("Missing invite link.");
  return token;
}

function subjectFromToken(token: string) {
  const payload = token.split(".")[1] ?? "";
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).sub as string;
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

describe("Company invitations", () => {
  it("normalizes valid addresses and rejects malformed or oversized addresses", () => {
    expect(normalizeEmail(" Invite.Team+Sales@Example.Co.Ma ")).toBe("invite.team+sales@example.co.ma");
    for (const email of ["@example.test", "worker@@example.test", "worker@.test", "worker@example.",
      "worker@ex ample.test", "worker\u0000@example.test", `${"a".repeat(250)}@example.test`]) {
      expect(() => normalizeEmail(email)).toThrow("INVALID_EMAIL");
    }
  });

  it("requires the invited mailbox proof and atomically consumes the link into its Company role", async () => {
    const t = createConvexTest(schema);
    const { emails } = stubResend();
    const owner = await account(t, "owner@example.test");
    const email = "employee@example.test";
    // A password account created before email confirmation was required.
    const legacy = await account(t, email, "password", false);
    const outsider = await account(t, "wrong@example.test", emailProvider);
    const { companyId } = await owner.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "invitation-clinic",
      displayName: "Invitation clinic",
    });

    await owner.client.action(invitations.send, { companyId, email: " Employee@Example.Test ", role: "sales", locale: "en" });
    const invitationEmail = emails[0]!;
    expect(invitationEmail.to).toEqual([email]);
    const token = tokenFromEmail(invitationEmail.text);
    const stored = await t.run((ctx) => ctx.db.query("companyInvitations").first());
    expect(stored?.tokenDigest).toBe(await digestEmailSecret(token));
    expect(JSON.stringify(stored)).not.toContain(token);
    await expect(legacy.client.mutation(invitations.accept, { token })).rejects.toThrow("INVITATION_EMAIL_REQUIRED");
    await expect(outsider.client.mutation(invitations.accept, { token })).rejects.toThrow("INVITATION_UNAVAILABLE");

    await t.action(api.auth.signIn, { provider: emailProvider, params: { email } });
    const code = emails[1]?.text.split("\n")[2];
    expect(code).toMatch(/^[A-F0-9]{10}$/);
    if (!code) throw new Error("No sign-in code.");
    await expect(t.action(api.auth.signIn, { provider: emailProvider, params: { email } })).rejects.toThrow("EMAIL_RATE_LIMITED");
    await expect(t.action(api.auth.signIn, { provider: emailProvider, params: { email: "different@example.test", code } })).rejects.toThrow("Could not verify code");
    const auth = await t.action(api.auth.signIn, { provider: emailProvider, params: { email, code } });
    expect(auth).toHaveProperty("tokens.token");
    if (!("tokens" in auth) || !auth.tokens) throw new Error("No email-code session.");
    const subject = subjectFromToken(auth.tokens.token);
    expect(subject.split("|")[0]).not.toBe(legacy.userId);
    const recipient = t.withIdentity({ issuer, subject });
    const recipientUser = await recipient.mutation(api.users.mutations.ensureCurrentUser, {});
    expect(await recipient.query(invitations.getForRecipient, { token })).toEqual({
      status: "ready",
      companyName: "Invitation clinic",
      role: "sales",
      permissions: ["leads.assigned"],
    });
    expect(await recipient.mutation(invitations.accept, { token })).toEqual({
      companySlug: "invitation-clinic",
      role: "sales",
      permissions: ["leads.assigned"],
    });
    await expect(recipient.mutation(invitations.accept, { token })).rejects.toThrow("INVITATION_UNAVAILABLE");
    expect(await owner.client.query(api.companies.team.getCompanyTeam, { slug: "invitation-clinic" }))
      .toMatchObject({
        members: expect.arrayContaining([
          expect.objectContaining({
            membershipId: expect.any(String),
            displayName: "employee",
            email,
            role: "sales",
            status: "active",
            permissions: ["leads.assigned"],
            hasCustomPermissions: false,
            crmScope: "assigned",
            hasCrmAccess: true,
            updatedAt: expect.any(Number),
          }),
        ]),
      });
    const membership = await t.run(async (ctx) => await ctx.db.query("companyMembers")
      .withIndex("by_company_and_user", (q) => q.eq("companyId", companyId).eq("countryUserId", recipientUser._id)).unique());
    expect(membership?.role).toBe("sales");
    await expect(legacy.client.query(api.leads.queries.listCompanyLeads, { companyId, locale: "en", paginationOpts: { cursor: null, numItems: 10 } })).rejects.toThrow("FORBIDDEN");
  });

  it("enforces Owner and Company boundaries, reports failed delivery, rotates links, and revokes", async () => {
    const t = createConvexTest(schema);
    const { emails, send } = stubResend();
    const owner = await account(t, "owner@example.test");
    const manager = await account(t, "manager@example.test");
    const recipient = await account(t, "employee@example.test", emailProvider);
    const { companyId } = await owner.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "invitation-access", displayName: "Invitation access",
    });
    const { companyId: otherCompanyId } = await manager.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "other-invitation", displayName: "Other invitation",
    });
    await t.run((ctx) => ctx.db.insert("companyMembers", {
      companyId, countryUserId: manager.user._id, role: "manager", status: "active", updatedAt: Date.now(),
    }));
    const args = { companyId, email: "employee@example.test", role: "manager", locale: "ar" } as const;
    // Staff is no longer offered as an invitation role.
    await expect(owner.client.action(invitations.send, { ...args, role: "staff" as never })).rejects.toThrow(/Validator|validator|role/);
    await expect(manager.client.action(invitations.send, args)).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    await expect(manager.client.query(invitations.listPending, { companyId })).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    expect(send).not.toHaveBeenCalled();

    send.mockImplementationOnce(async () => new Response(null, { status: 503 }));
    await expect(owner.client.action(invitations.send, args)).rejects.toThrow("EMAIL_DELIVERY_FAILED");
    const result = await owner.client.query(invitations.listPending, { companyId });
    const invitation = result.invitations[0]!;
    expect(invitation.delivery).toBe("failed");
    await expect(owner.client.action(invitations.send, { ...args, expectedSentAt: invitation.sentAt })).rejects.toThrow("EMAIL_RATE_LIMITED");
    const sendAgain = async (invitationId: Id<"companyInvitations">) => {
      const sentAt = Date.now() - 61_000;
      await t.run((ctx) => ctx.db.patch("companyInvitations", invitationId, { sentAt }));
      await owner.client.action(invitations.send, { ...args, expectedSentAt: sentAt });
      return tokenFromEmail(emails.at(-1)!.text);
    };
    const firstLink = await sendAgain(invitation.id);
    await t.run((ctx) => ctx.db.patch("companyInvitations", invitation.id, { expiresAt: Date.now() - 1 }));
    await expect(recipient.client.mutation(invitations.accept, { token: firstLink })).rejects.toThrow("INVITATION_UNAVAILABLE");
    await t.run((ctx) => ctx.db.patch("companyInvitations", invitation.id, { expiresAt: Date.now() + 60_000 }));
    const replacement = await sendAgain(invitation.id);
    expect(firstLink).not.toBe(replacement);
    expect(emails.at(-1)?.text).toContain("/ar/invitation#");
    await expect(recipient.client.mutation(invitations.accept, { token: firstLink })).rejects.toThrow("INVITATION_UNAVAILABLE");
    await expect(manager.client.mutation(invitations.revoke, { companyId: otherCompanyId, invitationId: invitation.id })).rejects.toThrow("INVITATION_UNAVAILABLE");
    await owner.client.mutation(invitations.revoke, { companyId, invitationId: invitation.id });
    await expect(recipient.client.mutation(invitations.accept, { token: replacement })).rejects.toThrow("INVITATION_UNAVAILABLE");
    expect((await owner.client.query(invitations.listPending, { companyId })).invitations).toEqual([]);
  });

  it("supports one-time invite links without Resend and applies custom permissions on acceptance", async () => {
    const t = createConvexTest(schema);
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("SITE_URL", "");
    const owner = await account(t, "company-owner@example.test");
    const specialist = await account(t, "specialist@example.test", emailProvider);
    const { companyId } = await owner.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "link-clinic",
      displayName: "Link Clinic",
    });

    const pendingBefore = await owner.client.query(invitations.listPending, { companyId });
    expect(pendingBefore.deliveryAvailable).toBe(false);

    const { invitationPath } = await owner.client.action(invitations.createLink, {
      companyId,
      email: "specialist@example.test",
      role: "sales",
      permissions: ["listing.edit", "leads.assigned", "team.view"],
      locale: "en",
    });
    expect(invitationPath).toMatch(/^\/en\/invitation#[a-f0-9]{64}$/);
    const token = tokenFromEmail(invitationPath);

    expect(await specialist.client.mutation(invitations.accept, { token })).toEqual({
      companySlug: "link-clinic",
      role: "sales",
      permissions: ["listing.edit", "leads.assigned", "team.view"],
    });

    // Custom sales member can edit listing and view team (read-only), but cannot submit for review or assign leads.
    await specialist.client.mutation(api.companies.mutations.updateCompanyProfile, {
      companyId,
      displayName: "Link Clinic Updated",
    });
    await expect(
      specialist.client.mutation(api.companies.selfService.submitMyCompanyForReview, { companyId }),
    ).rejects.toThrow("FORBIDDEN");
    expect(await specialist.client.query(api.companies.team.getCompanyTeam, { slug: "link-clinic" }))
      .toMatchObject({ canManage: false, viewerRole: "sales" });
    await expect(
      specialist.client.query(api.leads.assignment.listCompanyLeadAssignees, { companyId }),
    ).rejects.toThrow("FORBIDDEN");
  });

  it("invites with a custom role and grants what the role allows at acceptance", async () => {
    const t = createConvexTest(schema);
    const { emails } = stubResend();
    const customRoles = api.companies.customRoles;
    const owner = await account(t, "owner@example.test");
    const recipient = await account(t, "employee@example.test", emailProvider);
    const { companyId } = await owner.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "custom-role-clinic", displayName: "Custom role clinic",
    });
    const customRoleId = await owner.client.mutation(customRoles.create, {
      companyId, name: "Receptionist", permissions: ["leads.manage"],
    });
    const invite = { companyId, email: "employee@example.test", locale: "en" } as const;
    await expect(owner.client.action(invitations.send, invite)).rejects.toThrow("COMPANY_INVITATION_ROLE_REQUIRED");
    // Client permissions sent next to a custom role are ignored.
    await owner.client.action(invitations.send, { ...invite, customRoleId, permissions: ["team.manage"] });
    expect(emails.at(-1)?.text).toContain("Your role: Receptionist.");
    const token = tokenFromEmail(emails.at(-1)!.text);
    expect(await recipient.client.query(invitations.getForRecipient, { token })).toEqual({
      status: "ready", companyName: "Custom role clinic", role: "staff", customRoleName: "Receptionist", permissions: ["leads.manage"],
    });

    const role = await t.run((ctx) => ctx.db.get("companyCustomRoles", customRoleId));
    await owner.client.mutation(customRoles.update, {
      companyId, customRoleId, name: "Front desk", permissions: ["listing.edit", "leads.assigned"], expectedUpdatedAt: role!.updatedAt,
    });
    expect(await recipient.client.mutation(invitations.accept, { token })).toEqual({
      companySlug: "custom-role-clinic", role: "staff", permissions: ["listing.edit", "leads.assigned"],
    });
    const membership = () => t.run((ctx) => ctx.db.query("companyMembers")
      .withIndex("by_company_and_user", (q) => q.eq("companyId", companyId).eq("countryUserId", recipient.user._id)).unique());
    expect(await membership()).toMatchObject({ role: "staff", customRoleId, permissions: ["listing.edit", "leads.assigned"] });

    // A removed member re-invited with a built-in role does not get the custom role back.
    await recipient.client.mutation(api.companies.team.leaveCompany, { companyId });
    const { invitationPath } = await owner.client.action(invitations.createLink, { ...invite, role: "sales" });
    await recipient.client.mutation(invitations.accept, { token: tokenFromEmail(invitationPath) });
    const reactivated = await membership();
    expect(reactivated).toMatchObject({ role: "sales", status: "active", permissions: ["leads.assigned"] });
    expect(reactivated?.customRoleId).toBeUndefined();
  });

  it("renews a custom-role invitation only for the same role and keeps a delegate's link valid after an Owner's edit", async () => {
    const t = createConvexTest(schema);
    const customRoles = api.companies.customRoles;
    const owner = await account(t, "owner@example.test");
    const delegate = await account(t, "delegate@example.test");
    const recipient = await account(t, "employee@example.test", emailProvider);
    const { companyId } = await owner.client.mutation(api.companies.selfService.createMyCompanyProfile, {
      slug: "renewal-clinic", displayName: "Renewal clinic",
    });
    await t.run((ctx) => ctx.db.insert("companyMembers", {
      companyId, countryUserId: delegate.user._id, role: "manager", permissions: ["team.view", "team.manage"], status: "active", updatedAt: Date.now(),
    }));
    const customRoleId = await owner.client.mutation(customRoles.create, { companyId, name: "Receptionist", permissions: ["leads.manage"] });
    const invite = { companyId, email: "employee@example.test", locale: "en" } as const;
    await delegate.client.action(invitations.createLink, { ...invite, customRoleId });
    const [pending] = (await delegate.client.query(invitations.listPending, { companyId })).invitations;
    await expect(delegate.client.action(invitations.createLink, { ...invite, role: "sales", expectedSentAt: pending!.sentAt }))
      .rejects.toThrow("INVITATION_UNAVAILABLE");
    const { invitationPath } = await delegate.client.action(invitations.createLink, { ...invite, customRoleId, expectedSentAt: pending!.sentAt });

    const role = await t.run((ctx) => ctx.db.get("companyCustomRoles", customRoleId));
    await owner.client.mutation(customRoles.update, {
      companyId, customRoleId, name: "Receptionist", permissions: ["team.manage"], expectedUpdatedAt: role!.updatedAt,
    });
    // The delegate can no longer act on it, but the Owner who widened the role stands behind it.
    await expect(delegate.client.mutation(invitations.revoke, { companyId, invitationId: pending!.id })).rejects.toThrow("COMPANY_OWNER_REQUIRED");
    expect(await recipient.client.mutation(invitations.accept, { token: tokenFromEmail(invitationPath) }))
      .toMatchObject({ role: "staff", permissions: ["team.view", "team.manage"] });
  });
});
