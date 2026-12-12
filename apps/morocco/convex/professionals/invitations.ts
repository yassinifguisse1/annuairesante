import { v } from "convex/values";

import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import {
  action,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { PROFESSIONAL_INVITATION_FRAGMENT_PREFIX } from "../../lib/invitation-link";
import { invitationOrigin } from "../companies/invitations";
import { appLocaleValidator } from "../localization";
import {
  canManageProfessionalTeam,
  invitationDeliveryValidator,
  professionalMemberPermissionValidator,
  resolveProfessionalPermissions,
  storedProfessionalPermissions,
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
  MAXIMUM_PROFESSIONAL_MEMBERS,
  findActingMembership,
  findMembership,
  listCurrentMemberships,
  professionalError,
  requireProfessional,
  requireProfessionalTeamManager,
} from "./helpers";
import { professionalInvitationRoleValidator } from "./validators";

/**
 * Professional Invitations mirror Company Invitations: Owner (or delegated
 * Team Manager) invites a teammate with a role and granular permissions.
 * A random token travels in the URL fragment with only its SHA-256 digest
 * stored, expires in 7 days, and requires a verified-email session for the
 * exact invited address. When email delivery is unavailable, `createLink`
 * returns a one-time copyable path using the same security guarantees.
 */
const invitationLifetime = 7 * 24 * 60 * 60_000;
const resendInterval = 60_000;
const invitationFields = {
  professionalId: v.id("professionals"),
  email: v.string(),
  role: v.optional(professionalInvitationRoleValidator),
  permissions: v.optional(v.array(professionalMemberPermissionValidator)),
  expectedSentAt: v.optional(v.number()),
};

const roleLabelsForEmail = {
  fr: {
    manager: "gestionnaire",
    secretary: "secrétaire / assistant",
    editor: "éditeur de fiche",
  },
  ar: {
    manager: "مسيّر",
    secretary: "سكرتير / مساعد",
    editor: "محرر الصفحة",
  },
  en: {
    manager: "manager",
    secretary: "secretary / assistant",
    editor: "listing editor",
  },
} as const;

const emailCopy = {
  fr: {
    subject: "Invitation à gérer une fiche Annuaire Santé Maroc",
    body: (name: string, role: string, url: string) =>
      `${name} vous invite à rejoindre l’équipe de sa fiche en tant que ${role}. Ouvrez ce lien, connectez-vous avec le code envoyé à votre adresse e-mail, puis acceptez l’invitation.\n\n${url}\n\nCe lien expire dans 7 jours.`,
  },
  ar: {
    subject: "دعوة لإدارة صفحة في دليل الصحة المغرب",
    body: (name: string, role: string, url: string) =>
      `يدعوك ${name} للانضمام إلى فريق صفحته بصفة ${role}. افتح الرابط وسجّل الدخول بالرمز المرسل إلى بريدك الإلكتروني، ثم اقبل الدعوة.\n\n${url}\n\nتنتهي صلاحية الرابط بعد 7 أيام.`,
  },
  en: {
    subject: "Invitation to join an Annuaire Santé Morocco listing team",
    body: (name: string, role: string, url: string) =>
      `${name} has invited you to join their listing team as ${role}. Open this link, sign in with the code sent to your email address, and accept the invitation.\n\n${url}\n\nThis link expires in 7 days.`,
  },
};

function assertProfessionalMutable(professional: Doc<"professionals">) {
  if (professional.profileStatus === "archived") {
    professionalError(
      "FORBIDDEN",
      "Archived Professional listings cannot be edited.",
    );
  }
}

function pendingInvitations(
  ctx: QueryCtx | MutationCtx,
  professionalId: Id<"professionals">,
  now: number,
) {
  return ctx.db
    .query("professionalInvitations")
    .withIndex("by_professional_status_and_expiry", (q) =>
      q
        .eq("professionalId", professionalId)
        .eq("status", "pending")
        .gt("expiresAt", now),
    );
}

async function assertCanInviteEmail(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  email: string,
) {
  // Active and suspended memberships hold a seat; removed (archived) ones do not.
  const members = await listCurrentMemberships(ctx, professionalId);
  if (members.length >= MAXIMUM_PROFESSIONAL_MEMBERS) {
    professionalError(
      "PROFESSIONAL_MEMBER_LIMIT",
      "This Professional has too many memberships.",
    );
  }
  const accounts = await Promise.all(
    members.map((member) => ctx.db.get("countryUsers", member.countryUserId)),
  );
  if (accounts.some((account) => account?.email === email)) {
    professionalError(
      "INVITATION_MEMBER_EXISTS",
      "This account already has a Professional membership.",
    );
  }
}

function generateSecretToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export const listPending = query({
  args: { professionalId: v.id("professionals") },
  returns: v.object({
    deliveryAvailable: v.boolean(),
    invitations: v.array(
      v.object({
        id: v.id("professionalInvitations"),
        email: v.string(),
        role: professionalInvitationRoleValidator,
        permissions: v.array(professionalMemberPermissionValidator),
        delivery: invitationDeliveryValidator,
        expiresAt: v.number(),
        sentAt: v.number(),
        canManage: v.boolean(),
      }),
    ),
  }),
  handler: async (ctx, { professionalId }) => {
    const { membership } = await requireProfessionalTeamManager(
      ctx,
      professionalId,
    );
    const isOwner = membership.role === "owner";
    const rows = await pendingInvitations(ctx, professionalId, Date.now())
      .order("desc")
      .take(MAXIMUM_PROFESSIONAL_MEMBERS);
    return {
      deliveryAvailable: canSendEmail() && invitationOrigin() !== null,
      invitations: rows.map(
        ({ _id, email, role, permissions, delivery, expiresAt, sentAt }) => {
          const resolvedPermissions = resolveProfessionalPermissions(
            role,
            permissions,
          );
          return {
            id: _id,
            email,
            role,
            permissions: resolvedPermissions,
            delivery,
            expiresAt,
            sentAt,
            canManage: isOwner || !resolvedPermissions.includes("team.manage"),
          };
        },
      ),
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
    invitationId: v.id("professionalInvitations"),
    displayName: v.string(),
    role: professionalInvitationRoleValidator,
    expiresAt: v.number(),
  }),
  handler: async (
    ctx,
    {
      professionalId,
      email,
      role: requestedRole,
      permissions: requestedPermissions,
      expectedSentAt,
      tokenDigest,
      delivery = "sending",
    },
  ) => {
    const { countryUser, membership } = await requireProfessionalTeamManager(
      ctx,
      professionalId,
    );
    const professional = await requireProfessional(ctx, professionalId);
    assertProfessionalMutable(professional);

    const now = Date.now();
    const current = await ctx.db
      .query("professionalInvitations")
      .withIndex("by_professional_and_email", (q) =>
        q.eq("professionalId", professionalId).eq("email", email),
      )
      .unique();
    const isPending = current?.status === "pending" && current.expiresAt > now;
    const role = requestedRole ?? (isPending && expectedSentAt !== undefined ? current.role : "manager");
    const resolvedPermissions = resolveProfessionalPermissions(
      role,
      requestedPermissions ??
        (isPending && expectedSentAt !== undefined ? current.permissions : undefined),
    );

    if (
      membership.role !== "owner" &&
      resolvedPermissions.includes("team.manage")
    ) {
      professionalError(
        "PROFESSIONAL_OWNER_REQUIRED",
        "Only an active Owner can grant team management access.",
      );
    }

    if (expectedSentAt !== undefined) {
      if (!isPending || current.sentAt !== expectedSentAt) {
        professionalError("INVITATION_UNAVAILABLE", "This invitation has changed.");
      }
      if (
        membership.role !== "owner" &&
        resolveProfessionalPermissions(current.role, current.permissions).includes(
          "team.manage",
        )
      ) {
        professionalError(
          "PROFESSIONAL_OWNER_REQUIRED",
          "Only an active Owner can manage this invitation.",
        );
      }
    }
    if (isPending) {
      if (expectedSentAt === undefined) {
        professionalError(
          "INVITATION_ALREADY_PENDING",
          "An invitation is already pending.",
        );
      }
      if (delivery === "sending" && current.sentAt + resendInterval > now) {
        professionalError("EMAIL_RATE_LIMITED", "Please wait before resending.");
      }
    } else {
      const pending = await pendingInvitations(ctx, professionalId, now).take(
        MAXIMUM_PROFESSIONAL_MEMBERS,
      );
      if (pending.length >= MAXIMUM_PROFESSIONAL_MEMBERS) {
        professionalError(
          "PROFESSIONAL_MEMBER_LIMIT",
          "This Professional has too many pending invitations.",
        );
      }
    }

    await assertCanInviteEmail(ctx, professionalId, email);

    await reserveEmailSend(ctx, `invite-professional:${professionalId}`, 3_600_000, 20);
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
      professionalId,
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
    if (current) {
      await ctx.db.patch("professionalInvitations", current._id, update);
      return {
        invitationId: current._id,
        displayName: professional.displayName,
        role,
        expiresAt,
      };
    }
    const invitationId = await ctx.db.insert("professionalInvitations", update);
    return {
      invitationId,
      displayName: professional.displayName,
      role,
      expiresAt,
    };
  },
});

export const recordDelivery = internalMutation({
  args: {
    invitationId: v.id("professionalInvitations"),
    tokenDigest: v.string(),
    delivery: invitationDeliveryValidator,
  },
  returns: v.null(),
  handler: async (ctx, { invitationId, tokenDigest, delivery }) => {
    const current = await ctx.db.get("professionalInvitations", invitationId);
    if (current?.tokenDigest === tokenDigest && current.status === "pending") {
      await ctx.db.patch("professionalInvitations", invitationId, { delivery });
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
      professionalError("EMAIL_UNAVAILABLE", "Invitation delivery is unavailable.");
    }

    const email = normalizeEmail(invitation.email);
    const secret = generateSecretToken();
    const tokenDigest = await digestEmailSecret(secret);
    const { invitationId, displayName, role } = await ctx.runMutation(
      internal.professionals.invitations.reserveInvitation,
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
          text: body(
            displayName,
            roleLabelsForEmail[locale][role],
            `${origin}/${locale}/invitation#${PROFESSIONAL_INVITATION_FRAGMENT_PREFIX}${secret}`,
          ),
        },
        `professional-invitation/${tokenDigest}`,
        ctx,
      );
    } catch (error) {
      await ctx.runMutation(internal.professionals.invitations.recordDelivery, {
        invitationId,
        tokenDigest,
        delivery: "failed",
      });
      throw error;
    }
    await ctx.runMutation(internal.professionals.invitations.recordDelivery, {
      invitationId,
      tokenDigest,
      delivery: "sent",
    });
    return null;
  },
});

/**
 * Create (or rotate) a Professional invitation and return its one-time relative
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
      internal.professionals.invitations.reserveInvitation,
      {
        ...invitation,
        email,
        tokenDigest,
        delivery: "link_only",
      },
    );
    return {
      invitationPath: `/${locale}/invitation#${PROFESSIONAL_INVITATION_FRAGMENT_PREFIX}${secret}`,
      expiresAt,
    };
  },
});

export const revoke = mutation({
  args: {
    professionalId: v.id("professionals"),
    invitationId: v.id("professionalInvitations"),
  },
  returns: v.null(),
  handler: async (ctx, { professionalId, invitationId }) => {
    const { membership } = await requireProfessionalTeamManager(
      ctx,
      professionalId,
    );
    const invitation = await ctx.db.get("professionalInvitations", invitationId);
    if (
      invitation?.professionalId !== professionalId ||
      invitation.status !== "pending"
    ) {
      professionalError(
        "INVITATION_UNAVAILABLE",
        "This invitation is no longer available.",
      );
    }
    if (
      membership.role !== "owner" &&
      resolveProfessionalPermissions(invitation.role, invitation.permissions).includes(
        "team.manage",
      )
    ) {
      professionalError(
        "PROFESSIONAL_OWNER_REQUIRED",
        "Only an active Owner can revoke this invitation.",
      );
    }
    await ctx.db.patch("professionalInvitations", invitationId, {
      status: "revoked",
    });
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
    .query("professionalInvitations")
    .withIndex("by_token_digest", (q) => q.eq("tokenDigest", digest))
    .unique();
  if (
    invitation?.status !== "pending" ||
    invitation.expiresAt <= Date.now() ||
    invitation.email !== email
  ) {
    return null;
  }
  const professional = await ctx.db.get(
    "professionals",
    invitation.professionalId,
  );
  if (!professional || professional.profileStatus === "archived") return null;
  const inviter = await ctx.db.get("countryUsers", invitation.invitedBy);
  const membership = await findActingMembership(
    ctx,
    professional._id,
    invitation.invitedBy,
  );
  if (
    inviter?.status !== "active" ||
    membership?.status !== "active" ||
    !canManageProfessionalTeam(membership)
  ) {
    return null;
  }
  const resolvedPermissions = resolveProfessionalPermissions(
    invitation.role,
    invitation.permissions,
  );
  if (
    membership.role !== "owner" &&
    resolvedPermissions.includes("team.manage")
  ) {
    return null;
  }
  return { professional, invitation, resolvedPermissions };
}

export const getForRecipient = query({
  args: { token: v.string() },
  returns: v.union(
    v.object({ status: v.literal("email_required") }),
    v.object({ status: v.literal("unavailable") }),
    v.object({
      status: v.literal("ready"),
      professionalName: v.string(),
      role: professionalInvitationRoleValidator,
      permissions: v.array(professionalMemberPermissionValidator),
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
      professionalName: result.professional.displayName,
      role: result.invitation.role,
      permissions: result.resolvedPermissions,
    };
  },
});

export const accept = mutation({
  args: { token: v.string() },
  returns: v.object({
    professionalSlug: v.string(),
    role: professionalInvitationRoleValidator,
    permissions: v.array(professionalMemberPermissionValidator),
  }),
  handler: async (ctx, { token }) => {
    const user = await requireActiveCountryUser(ctx);
    const email = await getVerifiedEmail(ctx);
    if (email === null) {
      professionalError(
        "INVITATION_EMAIL_REQUIRED",
        "Sign in with the code sent to the invited email address.",
      );
    }
    const result = await findAvailableInvitation(ctx, token, email);
    if (result === null) {
      professionalError(
        "INVITATION_UNAVAILABLE",
        "This invitation is no longer available.",
      );
    }

    const { professional, invitation, resolvedPermissions } = result;
    const existing = await findMembership(ctx, professional._id, user._id);
    if (existing !== null && existing.status !== "archived") {
      professionalError(
        "INVITATION_MEMBER_EXISTS",
        "This account already has a Professional membership.",
      );
    }
    await assertCanInviteEmail(ctx, professional._id, email);
    await assertCanHoldProviderMembership(ctx, user._id);
    const persistedPermissions = storedProfessionalPermissions(
      invitation.role,
      resolvedPermissions,
    );
    if (existing !== null) {
      // A removed member is re-invited: reactivate the retained row.
      await ctx.db.patch("professionalMembers", existing._id, {
        role: invitation.role,
        permissions: persistedPermissions,
        status: "active",
        updatedAt: Math.max(Date.now(), existing.updatedAt + 1),
      });
    } else {
      await ctx.db.insert("professionalMembers", {
        professionalId: professional._id,
        countryUserId: user._id,
        role: invitation.role,
        ...(persistedPermissions === undefined
          ? {}
          : { permissions: persistedPermissions }),
        status: "active",
        updatedAt: Date.now(),
      });
    }
    await ctx.db.patch("professionalInvitations", invitation._id, {
      status: "accepted",
    });
    return {
      professionalSlug: professional.slug,
      role: invitation.role,
      permissions: resolvedPermissions,
    };
  },
});
