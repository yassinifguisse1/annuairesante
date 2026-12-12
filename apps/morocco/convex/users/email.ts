import { getAuthSessionId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

import { emailCodeProviderId, passwordProviderId } from "../../lib/email-code";
import { internal } from "../_generated/api";
import { env, type ActionCtx, type MutationCtx, type QueryCtx } from "../_generated/server";
import { requireAuthenticatedUser } from "./helpers";

export function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  const separator = email.indexOf("@");
  const domainDot = email.lastIndexOf(".");
  if (email.length > 254 || separator <= 0 || separator !== email.lastIndexOf("@") ||
      domainDot <= separator + 1 || domainDot === email.length - 1 || /\s/u.test(email) ||
      Array.from(email).some((character) => character < " " || character === "\u007f")) {
    throw new ConvexError({ code: "INVALID_EMAIL", message: "Enter a valid email address." });
  }
  return email;
}

export async function digestEmailSecret(secret: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function reserveEmailSend(ctx: MutationCtx, key: string, duration: number, limit: number) {
  const now = Date.now();
  const previous = await ctx.db.query("emailSendLimits").withIndex("by_key", (q) => q.eq("key", key)).unique();
  if (previous === null) {
    await ctx.db.insert("emailSendLimits", { key, windowStart: now, count: 1 });
  } else if (previous.windowStart + duration <= now) {
    await ctx.db.patch("emailSendLimits", previous._id, { windowStart: now, count: 1 });
  } else if (previous.count < limit) {
    await ctx.db.patch("emailSendLimits", previous._id, { count: previous.count + 1 });
  } else {
    throw new ConvexError({ code: "EMAIL_RATE_LIMITED", message: "Please wait before requesting another email." });
  }
}

/**
 * The development outbox stores outgoing email in the `devEmailOutbox` table
 * instead of sending it. Browser tests turn it on for their anonymous local
 * deployment so they can read sign-in codes. A configured Resend key always
 * wins, so the outbox can never capture production mail.
 */
export function usesDevEmailOutbox() {
  return env.EMAIL_DEV_OUTBOX === "enabled" && !env.RESEND_API_KEY;
}

export function canSendEmail() {
  return Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL) || usesDevEmailOutbox();
}

/**
 * Auth code flows (email-code sign-in, password sign-up verification, and
 * password reset) also require `SITE_URL` because Convex Auth builds callback
 * URLs from it before invoking `sendVerificationRequest`.
 */
export function canSendAuthEmail() {
  return canSendEmail() && Boolean(env.SITE_URL);
}

type EmailSenderCtx = Pick<ActionCtx, "runMutation">;

export async function sendTransactionalEmail(
  mail: { to: string; subject: string; text: string },
  idempotencyKey: string,
  ctx?: EmailSenderCtx,
) {
  if (usesDevEmailOutbox()) {
    if (!ctx) throw new ConvexError({ code: "EMAIL_UNAVAILABLE", message: "Email delivery is unavailable." });
    await ctx.runMutation(internal.users.devEmailOutbox.record, { ...mail, idempotencyKey });
    return;
  }
  const apiKey = env.RESEND_API_KEY;
  const from = env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    throw new ConvexError({ code: "EMAIL_UNAVAILABLE", message: "Email delivery is unavailable." });
  }
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ ...mail, to: [mail.to], from }),
    });
  } catch {
    throw new ConvexError({ code: "EMAIL_DELIVERY_FAILED", message: "The email could not be sent." });
  }
  if (!response.ok) {
    // Provider details can contain recipient information.
    throw new ConvexError({ code: "EMAIL_DELIVERY_FAILED", message: "The email could not be sent." });
  }
}

export async function getVerifiedEmail(ctx: QueryCtx | MutationCtx) {
  const { authUser, authUserId } = await requireAuthenticatedUser(ctx);
  if (authUser.emailVerificationTime === undefined || authUser.email === undefined) return null;

  const sessionId = await getAuthSessionId(ctx);
  const session = sessionId === null ? null : await ctx.db.get("authSessions", sessionId);
  if (session?.userId !== authUserId || session.expirationTime <= Date.now()) return null;

  // Never attach access to an identity that can also sign in with a credential
  // whose email was not verified (a password created before verification was
  // required). Every sign-in method of the identity must have proven this
  // exact address: a verified email code, or a verified password account.
  const accounts = await ctx.db.query("authAccounts")
    .withIndex("userIdAndProvider", (q) => q.eq("userId", authUserId)).take(4);
  const allVerified = accounts.length > 0 && accounts.length < 4 && accounts.every((account) =>
    (account.provider === emailCodeProviderId || account.provider === passwordProviderId) &&
    account.emailVerified === authUser.email && account.providerAccountId === authUser.email);
  return allVerified ? authUser.email : null;
}
