import { v } from "convex/values";

import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { action, env, internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { appLocaleValidator } from "../localization";
import { canSendEmail, digestEmailSecret, getVerifiedEmail, normalizeEmail, reserveEmailSend, sendTransactionalEmail } from "../users/email";
import { requireActiveCountryUser } from "../users/helpers";
import { MAXIMUM_COMPANY_MEMBERS, assertCompanyMutable, companyError, findActingCompanyMembership, findCompanyMembership, listCurrentCompanyMembers, requireCompany, requireCompanyOwner } from "./helpers";
import { companyInvitationRoleValidator, invitedCompanyMemberRoleValidator } from "./validators";

const invitationLifetime = 7 * 24 * 60 * 60_000;
const resendInterval = 60_000;
const deliveryValidator = v.union(v.literal("sending"), v.literal("sent"), v.literal("failed"));
const invitationFields = {
  companyId: v.id("companies"),
  email: v.string(),
  role: companyInvitationRoleValidator,
  expectedSentAt: v.optional(v.number()),
};

const emailCopy = {
  fr: {
    subject: "Invitation à une équipe Annuaire Santé Maroc",
    body: (company: string, url: string) => `${company} vous invite à rejoindre son équipe. Ouvrez ce lien, connectez-vous avec le code envoyé à votre adresse e-mail, puis acceptez l’invitation.\n\n${url}\n\nCe lien expire dans 7 jours.`,
  },
  ar: {
    subject: "دعوة للانضمام إلى فريق في دليل الصحة المغرب",
    body: (company: string, url: string) => `يدعوك ${company} للانضمام إلى فريقه. افتح الرابط وسجّل الدخول بالرمز المرسل إلى بريدك الإلكتروني، ثم اقبل الدعوة.\n\n${url}\n\nتنتهي صلاحية الرابط بعد 7 أيام.`,
  },
  en: {
    subject: "Invitation to join an Annuaire Santé Morocco team",
    body: (company: string, url: string) => `${company} has invited you to join their team. Open this link, sign in with the code sent to your email address, and accept the invitation.\n\n${url}\n\nThis link expires in 7 days.`,
  },
};

export function invitationOrigin() {
  try {
    const url = new URL(env.SITE_URL ?? "");
    if (url.username || url.password) return null;
    const loopback = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return url.protocol === "https:" || loopback ? url.origin : null;
  } catch {
    return null;
  }
}

function pendingInvitations(ctx: QueryCtx | MutationCtx, companyId: Id<"companies">, now: number) {
  return ctx.db.query("companyInvitations")
    .withIndex("by_company_status_and_expiry", (q) =>
      q.eq("companyId", companyId).eq("status", "pending").gt("expiresAt", now),
    );
}

async function assertCanInviteEmail(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  email: string,
) {
  // Removed (archived) memberships neither use a seat nor block a new invitation.
  const members = await listCurrentCompanyMembers(ctx, companyId);
  if (members.length >= MAXIMUM_COMPANY_MEMBERS) companyError("COMPANY_MEMBER_LIMIT", "This Company has too many memberships.");
  const accounts = await Promise.all(members.map((member) => ctx.db.get("countryUsers", member.countryUserId)));
  if (accounts.some((account) => account?.email === email)) {
    companyError("INVITATION_MEMBER_EXISTS", "This account already has a Company membership.");
  }
}

export const listPending = query({
  args: { companyId: v.id("companies") },
  returns: v.object({
    deliveryAvailable: v.boolean(),
    invitations: v.array(v.object({
      id: v.id("companyInvitations"),
      email: v.string(),
      role: invitedCompanyMemberRoleValidator,
      delivery: deliveryValidator,
      expiresAt: v.number(),
      sentAt: v.number(),
    })),
  }),
  handler: async (ctx, { companyId }) => {
    await requireCompanyOwner(ctx, companyId);
    const rows = await pendingInvitations(ctx, companyId, Date.now()).order("desc").take(MAXIMUM_COMPANY_MEMBERS);
    return {
      deliveryAvailable: canSendEmail() && invitationOrigin() !== null,
      invitations: rows.map(({ _id, email, role, delivery, expiresAt, sentAt }) => ({
        id: _id, email, role, delivery, expiresAt, sentAt,
      })),
    };
  },
});

export const reserveInvitation = internalMutation({
  args: { ...invitationFields, tokenDigest: v.string() },
  returns: v.object({ invitationId: v.id("companyInvitations"), displayName: v.string() }),
  handler: async (ctx, { companyId, email, role, expectedSentAt, tokenDigest }) => {
    const { countryUser } = await requireCompanyOwner(ctx, companyId);
    const company = await requireCompany(ctx, companyId);
    assertCompanyMutable(company);

    const now = Date.now();
    const current = await ctx.db.query("companyInvitations")
      .withIndex("by_company_and_email", (q) => q.eq("companyId", companyId).eq("email", email)).unique();
    const isPending = current?.status === "pending" && current.expiresAt > now;
    if (expectedSentAt !== undefined && (!isPending || current.sentAt !== expectedSentAt || current.role !== role)) {
      companyError("INVITATION_UNAVAILABLE", "This invitation has changed.");
    }
    if (isPending) {
      if (expectedSentAt === undefined) companyError("INVITATION_ALREADY_PENDING", "An invitation is already pending.");
      if (current.sentAt + resendInterval > now) companyError("EMAIL_RATE_LIMITED", "Please wait before resending.");
    } else {
      const pending = await pendingInvitations(ctx, companyId, now).take(MAXIMUM_COMPANY_MEMBERS);
      if (pending.length >= MAXIMUM_COMPANY_MEMBERS) {
        companyError("COMPANY_MEMBER_LIMIT", "This Company has too many pending invitations.");
      }
    }

    await assertCanInviteEmail(ctx, companyId, email);

    await reserveEmailSend(ctx, `invite-company:${companyId}`, 3_600_000, 20);
    await reserveEmailSend(ctx, `invite-owner:${countryUser._id}`, 3_600_000, 20);
    await reserveEmailSend(ctx, `invite-address:${await digestEmailSecret(email)}`, 3_600_000, 5);
    await reserveEmailSend(ctx, "invite-global-hour", 3_600_000, 200);
    const update = {
      companyId,
      email,
      role,
      invitedBy: countryUser._id,
      tokenDigest,
      status: "pending" as const,
      delivery: "sending" as const,
      sentAt: now,
      expiresAt: now + invitationLifetime,
    };
    if (current) {
      await ctx.db.patch("companyInvitations", current._id, update);
      return { invitationId: current._id, displayName: company.displayName };
    }
    const invitationId = await ctx.db.insert("companyInvitations", update);
    return { invitationId, displayName: company.displayName };
  },
});

export const recordDelivery = internalMutation({
  args: { invitationId: v.id("companyInvitations"), tokenDigest: v.string(), delivery: deliveryValidator },
  returns: v.null(),
  handler: async (ctx, { invitationId, tokenDigest, delivery }) => {
    const current = await ctx.db.get("companyInvitations", invitationId);
    if (current?.tokenDigest === tokenDigest && current.status === "pending") {
      await ctx.db.patch("companyInvitations", invitationId, { delivery });
    }
    return null;
  },
});

export const send = action({
  args: { ...invitationFields, locale: appLocaleValidator },
  returns: v.null(),
  handler: async (ctx, { locale, ...invitation }): Promise<null> => {
    const origin = invitationOrigin();
    if (!origin || !canSendEmail()) companyError("EMAIL_UNAVAILABLE", "Invitation delivery is unavailable.");

    const email = normalizeEmail(invitation.email);
    const secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const tokenDigest = await digestEmailSecret(secret);
    const { invitationId, displayName } = await ctx.runMutation(internal.companies.invitations.reserveInvitation, {
      ...invitation, email, tokenDigest,
    });
    const { subject, body } = emailCopy[locale];
    try {
      await sendTransactionalEmail({
        to: email,
        subject,
        text: body(displayName, `${origin}/${locale}/invitation#${secret}`),
      }, `company-invitation/${tokenDigest}`, ctx);
    } catch (error) {
      await ctx.runMutation(internal.companies.invitations.recordDelivery, { invitationId, tokenDigest, delivery: "failed" });
      throw error;
    }
    await ctx.runMutation(internal.companies.invitations.recordDelivery, { invitationId, tokenDigest, delivery: "sent" });
    return null;
  },
});

export const revoke = mutation({
  args: { companyId: v.id("companies"), invitationId: v.id("companyInvitations") },
  returns: v.null(),
  handler: async (ctx, { companyId, invitationId }) => {
    await requireCompanyOwner(ctx, companyId);
    const invitation = await ctx.db.get("companyInvitations", invitationId);
    if (invitation?.companyId !== companyId || invitation.status !== "pending") {
      companyError("INVITATION_UNAVAILABLE", "This invitation is no longer available.");
    }
    await ctx.db.patch("companyInvitations", invitationId, { status: "revoked" });
    return null;
  },
});

async function findAvailableInvitation(ctx: QueryCtx | MutationCtx, token: string, email: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const digest = await digestEmailSecret(token);
  const invitation = await ctx.db.query("companyInvitations").withIndex("by_token_digest", (q) => q.eq("tokenDigest", digest)).unique();
  if (invitation?.status !== "pending" || invitation.expiresAt <= Date.now() || invitation.email !== email) return null;
  const company = await ctx.db.get("companies", invitation.companyId);
  if (!company || company.profileStatus === "archived") return null;
  const inviter = await ctx.db.get("countryUsers", invitation.invitedBy);
  const membership = await findActingCompanyMembership(ctx, company._id, invitation.invitedBy);
  if (inviter?.status !== "active" || membership?.status !== "active" || membership.role !== "owner") return null;
  return { company, invitation };
}

export const getForRecipient = query({
  args: { token: v.string() },
  returns: v.union(
    v.object({ status: v.literal("email_required") }),
    v.object({ status: v.literal("unavailable") }),
    v.object({ status: v.literal("ready"), companyName: v.string(), role: invitedCompanyMemberRoleValidator }),
  ),
  handler: async (ctx, { token }) => {
    await requireActiveCountryUser(ctx);
    const email = await getVerifiedEmail(ctx);
    if (email === null) return { status: "email_required" as const };
    const result = await findAvailableInvitation(ctx, token, email);
    if (result === null) return { status: "unavailable" as const };
    return { status: "ready" as const, companyName: result.company.displayName, role: result.invitation.role };
  },
});

export const accept = mutation({
  args: { token: v.string() },
  returns: v.object({ companySlug: v.string(), role: invitedCompanyMemberRoleValidator }),
  handler: async (ctx, { token }) => {
    const user = await requireActiveCountryUser(ctx);
    const email = await getVerifiedEmail(ctx);
    if (email === null) companyError("INVITATION_EMAIL_REQUIRED", "Sign in with the code sent to the invited email address.");
    const result = await findAvailableInvitation(ctx, token, email);
    if (result === null) companyError("INVITATION_UNAVAILABLE", "This invitation is no longer available.");

    const { company, invitation } = result;
    const existing = await findCompanyMembership(ctx, company._id, user._id);
    if (existing !== null && existing.status !== "archived") {
      companyError("INVITATION_MEMBER_EXISTS", "This account already has a Company membership.");
    }
    await assertCanInviteEmail(ctx, company._id, email);
    await assertCanHoldProviderMembership(ctx, user._id);
    if (existing !== null) {
      // A removed member is re-invited: reactivate the retained row so Lead history stays linked.
      await ctx.db.patch("companyMembers", existing._id, {
        role: invitation.role,
        status: "active",
        updatedAt: Math.max(Date.now(), existing.updatedAt + 1),
      });
    } else {
      await ctx.db.insert("companyMembers", {
        companyId: company._id,
        countryUserId: user._id,
        role: invitation.role,
        status: "active",
        updatedAt: Date.now(),
      });
    }
    await ctx.db.patch("companyInvitations", invitation._id, { status: "accepted" });
    return { companySlug: company.slug, role: invitation.role };
  },
});
