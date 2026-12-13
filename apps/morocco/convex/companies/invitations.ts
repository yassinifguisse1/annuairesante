import { v } from "convex/values";

import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import {
  action,
  env,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { appLocaleValidator } from "../localization";
import {
  CUSTOM_COMPANY_ROLE_BASE,
  canManageCompanyTeam,
  companyMemberPermissionValidator,
  invitationDeliveryValidator,
  resolveCompanyPermissions,
  storedCompanyPermissions,
} from "../providers/permissions";
import {
  canSendEmail,
  digestEmailSecret,
  getVerifiedEmail,
  normalizeEmail,
  reserveEmailSend,
  sendTransactionalEmail,
} from "../users/email";
import { requireActiveCountryUser } from "../users/helpers";
import {
  MAXIMUM_COMPANY_MEMBERS,
  assertCompanyMutable,
  companyError,
  findActingCompanyMembership,
  findCompanyMembership,
  listCurrentCompanyMembers,
  presentCustomRoleName,
  requireCompany,
  requireCompanyCustomRole,
  requireCompanyTeamManager,
} from "./helpers";
import {
  companyInvitationRoleValidator,
  invitedCompanyMemberRoleValidator,
} from "./validators";

const invitationLifetime = 7 * 24 * 60 * 60_000;
const resendInterval = 60_000;
const invitationFields = {
  companyId: v.id("companies"),
  email: v.string(),
  /** Built-in role. Required unless `customRoleId` is given. */
  role: v.optional(companyInvitationRoleValidator),
  permissions: v.optional(v.array(companyMemberPermissionValidator)),
  /** Invites with a Custom Company Role, which then decides the permissions. */
  customRoleId: v.optional(v.id("companyCustomRoles")),
  expectedSentAt: v.optional(v.number()),
};

const emailCopy = {
  fr: {
    subject: "Invitation à une équipe Annuaire Santé Maroc",
    body: (company: string, url: string, role: string | undefined) =>
      `${company} vous invite à rejoindre son équipe.${role ? ` Votre rôle : ${role}.` : ""} Ouvrez ce lien, connectez-vous avec le code envoyé à votre adresse e-mail, puis acceptez l’invitation.\n\n${url}\n\nCe lien expire dans 7 jours.`,
  },
  ar: {
    subject: "دعوة للانضمام إلى فريق في دليل الصحة المغرب",
    body: (company: string, url: string, role: string | undefined) =>
      `يدعوك ${company} للانضمام إلى فريقه.${role ? ` دورك: ${role}.` : ""} افتح الرابط وسجّل الدخول بالرمز المرسل إلى بريدك الإلكتروني، ثم اقبل الدعوة.\n\n${url}\n\nتنتهي صلاحية الرابط بعد 7 أيام.`,
  },
  en: {
    subject: "Invitation to join an Annuaire Santé Morocco team",
    body: (company: string, url: string, role: string | undefined) =>
      `${company} has invited you to join their team.${role ? ` Your role: ${role}.` : ""} Open this link, sign in with the code sent to your email address, and accept the invitation.\n\n${url}\n\nThis link expires in 7 days.`,
  },
};

export function invitationOrigin() {
  try {
    const url = new URL(env.SITE_URL ?? "");
    if (url.username || url.password) return null;
    const loopback =
      url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return url.protocol === "https:" || loopback ? url.origin : null;
  } catch {
    return null;
  }
}

function pendingInvitations(
  ctx: QueryCtx | MutationCtx,
  companyId: Id<"companies">,
  now: number,
) {
  return ctx.db
    .query("companyInvitations")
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
  if (members.length >= MAXIMUM_COMPANY_MEMBERS) {
    companyError("COMPANY_MEMBER_LIMIT", "This Company has too many memberships.");
  }
  const accounts = await Promise.all(
    members.map((member) => ctx.db.get("countryUsers", member.countryUserId)),
  );
  if (accounts.some((account) => account?.email === email)) {
    companyError(
      "INVITATION_MEMBER_EXISTS",
      "This account already has a Company membership.",
    );
  }
}

function generateSecretToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export const listPending = query({
  args: { companyId: v.id("companies") },
  returns: v.object({
    deliveryAvailable: v.boolean(),
    invitations: v.array(
      v.object({
        id: v.id("companyInvitations"),
        email: v.string(),
        role: invitedCompanyMemberRoleValidator,
        customRoleId: v.optional(v.id("companyCustomRoles")),
        customRoleName: v.optional(v.string()),
        permissions: v.array(companyMemberPermissionValidator),
        delivery: invitationDeliveryValidator,
        expiresAt: v.number(),
        sentAt: v.number(),
        canManage: v.boolean(),
      }),
    ),
  }),
  handler: async (ctx, { companyId }) => {
    const { membership } = await requireCompanyTeamManager(ctx, companyId);
    const isOwner = membership.role === "owner";
    const rows = await pendingInvitations(ctx, companyId, Date.now())
      .order("desc")
      .take(MAXIMUM_COMPANY_MEMBERS);
    return {
      deliveryAvailable: canSendEmail() && invitationOrigin() !== null,
      invitations: await Promise.all(rows.map(
        async (row) => {
          const { _id, email, role, customRoleId, permissions, delivery, expiresAt, sentAt } = row;
          const resolvedPermissions = resolveCompanyPermissions(role, permissions);
          return {
            id: _id,
            email,
            role,
            ...(customRoleId === undefined ? {} : { customRoleId }),
            ...(await presentCustomRoleName(ctx, row)),
            permissions: resolvedPermissions,
            delivery,
            expiresAt,
            sentAt,
            canManage: isOwner || !resolvedPermissions.includes("team.manage"),
          };
        },
      )),
    };
  },
});

export const reserveInvitation = internalMutation({
  args: {
    ...invitationFields,
    tokenDigest: v.string(),
    delivery: v.optional(v.union(v.literal("sending"), v.literal("link_only"))),
  },
  returns: v.object({
    invitationId: v.id("companyInvitations"),
    displayName: v.string(),
    customRoleName: v.optional(v.string()),
    expiresAt: v.number(),
  }),
  handler: async (
    ctx,
    {
      companyId,
      email,
      role: requestedRole,
      permissions: requestedPermissions,
      customRoleId,
      expectedSentAt,
      tokenDigest,
      delivery = "sending",
    },
  ) => {
    const { countryUser, membership } = await requireCompanyTeamManager(
      ctx,
      companyId,
    );
    const company = await requireCompany(ctx, companyId);
    assertCompanyMutable(company);

    const customRole =
      customRoleId === undefined
        ? null
        : await requireCompanyCustomRole(ctx, companyId, customRoleId);
    const role = customRole === null ? requestedRole : CUSTOM_COMPANY_ROLE_BASE;
    if (role === undefined) {
      companyError("COMPANY_INVITATION_ROLE_REQUIRED", "Choose a role for this invitation.");
    }

    const now = Date.now();
    const current = await ctx.db
      .query("companyInvitations")
      .withIndex("by_company_and_email", (q) =>
        q.eq("companyId", companyId).eq("email", email),
      )
      .unique();
    const isPending = current?.status === "pending" && current.expiresAt > now;
    const resolvedPermissions = resolveCompanyPermissions(
      role,
      customRole !== null
        ? customRole.permissions
        : requestedPermissions ??
            (isPending && expectedSentAt !== undefined ? current.permissions : undefined),
    );

    if (
      membership.role !== "owner" &&
      resolvedPermissions.includes("team.manage")
    ) {
      companyError(
        "COMPANY_OWNER_REQUIRED",
        "Only an active Company owner can grant team management access.",
      );
    }

    if (expectedSentAt !== undefined) {
      if (
        !isPending ||
        current.sentAt !== expectedSentAt ||
        current.role !== role ||
        current.customRoleId !== customRoleId
      ) {
        companyError("INVITATION_UNAVAILABLE", "This invitation has changed.");
      }
      if (
        membership.role !== "owner" &&
        resolveCompanyPermissions(current.role, current.permissions).includes(
          "team.manage",
        )
      ) {
        companyError(
          "COMPANY_OWNER_REQUIRED",
          "Only an active Company owner can manage this invitation.",
        );
      }
    }
    if (isPending) {
      if (expectedSentAt === undefined) {
        companyError(
          "INVITATION_ALREADY_PENDING",
          "An invitation is already pending.",
        );
      }
      if (delivery === "sending" && current.sentAt + resendInterval > now) {
        companyError("EMAIL_RATE_LIMITED", "Please wait before resending.");
      }
    } else {
      const pending = await pendingInvitations(ctx, companyId, now).take(
        MAXIMUM_COMPANY_MEMBERS,
      );
      if (pending.length >= MAXIMUM_COMPANY_MEMBERS) {
        companyError(
          "COMPANY_MEMBER_LIMIT",
          "This Company has too many pending invitations.",
        );
      }
    }

    await assertCanInviteEmail(ctx, companyId, email);

    await reserveEmailSend(ctx, `invite-company:${companyId}`, 3_600_000, 20);
    await reserveEmailSend(ctx, `invite-owner:${countryUser._id}`, 3_600_000, 20);
    await reserveEmailSend(
      ctx,
      `invite-address:${await digestEmailSecret(email)}`,
      3_600_000,
      5,
    );
    await reserveEmailSend(ctx, "invite-global-hour", 3_600_000, 200);

    const sentAt = current && current.sentAt >= now ? current.sentAt + 1 : now;
    const expiresAt = sentAt + invitationLifetime;
    const update = {
      companyId,
      email,
      role,
      permissions: resolvedPermissions,
      invitedBy: countryUser._id,
      tokenDigest,
      status: "pending" as const,
      delivery,
      sentAt,
      expiresAt,
    };
    const customRoleName = customRole === null ? {} : { customRoleName: customRole.name };
    if (current) {
      await ctx.db.patch("companyInvitations", current._id, { ...update, customRoleId });
      return {
        invitationId: current._id,
        displayName: company.displayName,
        ...customRoleName,
        expiresAt,
      };
    }
    const invitationId = await ctx.db.insert("companyInvitations", {
      ...update,
      ...(customRoleId === undefined ? {} : { customRoleId }),
    });
    return {
      invitationId,
      displayName: company.displayName,
      ...customRoleName,
      expiresAt,
    };
  },
});

export const recordDelivery = internalMutation({
  args: {
    invitationId: v.id("companyInvitations"),
    tokenDigest: v.string(),
    delivery: invitationDeliveryValidator,
  },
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
    if (!origin || !canSendEmail()) {
      companyError("EMAIL_UNAVAILABLE", "Invitation delivery is unavailable.");
    }

    const email = normalizeEmail(invitation.email);
    const secret = generateSecretToken();
    const tokenDigest = await digestEmailSecret(secret);
    const { invitationId, displayName, customRoleName } = await ctx.runMutation(
      internal.companies.invitations.reserveInvitation,
      {
        ...invitation,
        email,
        tokenDigest,
        delivery: "sending",
      },
    );
    const { subject, body } = emailCopy[locale];
    try {
      await sendTransactionalEmail(
        {
          to: email,
          subject,
          text: body(displayName, `${origin}/${locale}/invitation#${secret}`, customRoleName),
        },
        `company-invitation/${tokenDigest}`,
        ctx,
      );
    } catch (error) {
      await ctx.runMutation(internal.companies.invitations.recordDelivery, {
        invitationId,
        tokenDigest,
        delivery: "failed",
      });
      throw error;
    }
    await ctx.runMutation(internal.companies.invitations.recordDelivery, {
      invitationId,
      tokenDigest,
      delivery: "sent",
    });
    return null;
  },
});

/**
 * Create (or rotate) a Company invitation and return its one-time relative
 * invite path. Works even when email delivery is unavailable.
 */
export const createLink = action({
  args: { ...invitationFields, locale: appLocaleValidator },
  returns: v.object({
    invitationPath: v.string(),
    expiresAt: v.number(),
  }),
  handler: async (
    ctx,
    { locale, ...invitation },
  ): Promise<{ invitationPath: string; expiresAt: number }> => {
    const email = normalizeEmail(invitation.email);
    const secret = generateSecretToken();
    const tokenDigest = await digestEmailSecret(secret);
    const { expiresAt } = await ctx.runMutation(
      internal.companies.invitations.reserveInvitation,
      {
        ...invitation,
        email,
        tokenDigest,
        delivery: "link_only",
      },
    );
    return {
      invitationPath: `/${locale}/invitation#${secret}`,
      expiresAt,
    };
  },
});

export const revoke = mutation({
  args: {
    companyId: v.id("companies"),
    invitationId: v.id("companyInvitations"),
  },
  returns: v.null(),
  handler: async (ctx, { companyId, invitationId }) => {
    const { membership } = await requireCompanyTeamManager(ctx, companyId);
    const invitation = await ctx.db.get("companyInvitations", invitationId);
    if (invitation?.companyId !== companyId || invitation.status !== "pending") {
      companyError(
        "INVITATION_UNAVAILABLE",
        "This invitation is no longer available.",
      );
    }
    if (
      membership.role !== "owner" &&
      resolveCompanyPermissions(invitation.role, invitation.permissions).includes(
        "team.manage",
      )
    ) {
      companyError(
        "COMPANY_OWNER_REQUIRED",
        "Only an active Company owner can revoke this invitation.",
      );
    }
    await ctx.db.patch("companyInvitations", invitationId, { status: "revoked" });
    return null;
  },
});

async function findAvailableInvitation(
  ctx: QueryCtx | MutationCtx,
  token: string,
  email: string,
) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const digest = await digestEmailSecret(token);
  const invitation = await ctx.db
    .query("companyInvitations")
    .withIndex("by_token_digest", (q) => q.eq("tokenDigest", digest))
    .unique();
  if (
    invitation?.status !== "pending" ||
    invitation.expiresAt <= Date.now() ||
    invitation.email !== email
  ) {
    return null;
  }
  const company = await ctx.db.get("companies", invitation.companyId);
  if (!company || company.profileStatus === "archived") return null;
  const inviter = await ctx.db.get("countryUsers", invitation.invitedBy);
  const membership = await findActingCompanyMembership(
    ctx,
    company._id,
    invitation.invitedBy,
  );
  if (
    inviter?.status !== "active" ||
    membership?.status !== "active" ||
    !canManageCompanyTeam(membership)
  ) {
    return null;
  }
  // A Custom Company Role grants what it grants now, not when the link was sent.
  const customRole =
    invitation.customRoleId === undefined
      ? null
      : await ctx.db.get("companyCustomRoles", invitation.customRoleId);
  if (invitation.customRoleId !== undefined && customRole?.companyId !== company._id) {
    return null;
  }
  const resolvedPermissions = resolveCompanyPermissions(
    invitation.role,
    customRole === null ? invitation.permissions : customRole.permissions,
  );
  if (
    membership.role !== "owner" &&
    resolvedPermissions.includes("team.manage")
  ) {
    return null;
  }
  return { company, invitation, customRole, resolvedPermissions };
}

export const getForRecipient = query({
  args: { token: v.string() },
  returns: v.union(
    v.object({ status: v.literal("email_required") }),
    v.object({ status: v.literal("unavailable") }),
    v.object({
      status: v.literal("ready"),
      companyName: v.string(),
      role: invitedCompanyMemberRoleValidator,
      customRoleName: v.optional(v.string()),
      permissions: v.array(companyMemberPermissionValidator),
    }),
  ),
  handler: async (ctx, { token }) => {
    await requireActiveCountryUser(ctx);
    const email = await getVerifiedEmail(ctx);
    if (email === null) return { status: "email_required" as const };
    const result = await findAvailableInvitation(ctx, token, email);
    if (result === null) return { status: "unavailable" as const };
    return {
      status: "ready" as const,
      companyName: result.company.displayName,
      role: result.invitation.role,
      ...(result.customRole === null ? {} : { customRoleName: result.customRole.name }),
      permissions: result.resolvedPermissions,
    };
  },
});

export const accept = mutation({
  args: { token: v.string() },
  returns: v.object({
    companySlug: v.string(),
    role: invitedCompanyMemberRoleValidator,
    permissions: v.array(companyMemberPermissionValidator),
  }),
  handler: async (ctx, { token }) => {
    const user = await requireActiveCountryUser(ctx);
    const email = await getVerifiedEmail(ctx);
    if (email === null) {
      companyError(
        "INVITATION_EMAIL_REQUIRED",
        "Sign in with the code sent to the invited email address.",
      );
    }
    const result = await findAvailableInvitation(ctx, token, email);
    if (result === null) {
      companyError(
        "INVITATION_UNAVAILABLE",
        "This invitation is no longer available.",
      );
    }

    const { company, invitation, resolvedPermissions } = result;
    const existing = await findCompanyMembership(ctx, company._id, user._id);
    if (existing !== null && existing.status !== "archived") {
      companyError(
        "INVITATION_MEMBER_EXISTS",
        "This account already has a Company membership.",
      );
    }
    await assertCanInviteEmail(ctx, company._id, email);
    await assertCanHoldProviderMembership(ctx, user._id);
    const persistedPermissions = storedCompanyPermissions(
      invitation.role,
      resolvedPermissions,
    );
    if (existing !== null) {
      // A removed member is re-invited: reactivate the retained row so Lead history stays linked.
      await ctx.db.patch("companyMembers", existing._id, {
        role: invitation.role,
        permissions: persistedPermissions,
        customRoleId: invitation.customRoleId,
        status: "active",
        updatedAt: Math.max(Date.now(), existing.updatedAt + 1),
      });
    } else {
      await ctx.db.insert("companyMembers", {
        companyId: company._id,
        countryUserId: user._id,
        role: invitation.role,
        ...(persistedPermissions === undefined
          ? {}
          : { permissions: persistedPermissions }),
        ...(invitation.customRoleId === undefined
          ? {}
          : { customRoleId: invitation.customRoleId }),
        status: "active",
        updatedAt: Date.now(),
      });
    }
    await ctx.db.patch("companyInvitations", invitation._id, {
      status: "accepted",
    });
    return {
      companySlug: company.slug,
      role: invitation.role,
      permissions: resolvedPermissions,
    };
  },
});
