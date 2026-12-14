import Google from "@auth/core/providers/google";
import { Email } from "@convex-dev/auth/providers/Email";
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

import {
  emailCodeLength,
  emailCodeProviderId,
  passwordResetProviderId,
  passwordVerifyProviderId,
} from "../lib/email-code";
import type { Id } from "./_generated/dataModel";
import type { ActionCtx, MutationCtx } from "./_generated/server";
import {
  canSendAuthEmail,
  digestEmailSecret,
  normalizeEmail,
  reserveEmailSend,
  sendTransactionalEmail,
  usesDevEmailOutbox,
} from "./users/email";
import { resolveOAuthIdentity, resolveVerifiedIdentity } from "./users/identity";

const MINIMUM_PASSWORD_LENGTH = 12;
const MAXIMUM_PASSWORD_LENGTH = 128;
const CODE_MAX_AGE_SECONDS = 10 * 60;

function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(emailCodeLength / 2));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

const codeEmailCopy = {
  [emailCodeProviderId]: {
    subject: "Annuaire Santé Maroc · Code de connexion / Sign-in code / رمز تسجيل الدخول",
    intro: "Code de connexion / Sign-in code / رمز تسجيل الدخول",
  },
  [passwordVerifyProviderId]: {
    subject: "Annuaire Santé Maroc · Confirmez votre adresse / Confirm your email / تأكيد بريدك الإلكتروني",
    intro: "Code de confirmation de votre adresse e-mail / Email confirmation code / رمز تأكيد البريد الإلكتروني",
  },
  [passwordResetProviderId]: {
    subject: "Annuaire Santé Maroc · Réinitialisation du mot de passe / Password reset / إعادة تعيين كلمة المرور",
    intro: "Code de réinitialisation du mot de passe / Password reset code / رمز إعادة تعيين كلمة المرور",
  },
} as const;

function codeEmailProvider(id: keyof typeof codeEmailCopy) {
  return Email({
    id,
    maxAge: CODE_MAX_AGE_SECONDS,
    generateVerificationToken: async () => generateCode(),
    async sendVerificationRequest({ identifier, token }, ctx?: unknown) {
      const copy = codeEmailCopy[id];
      await sendTransactionalEmail({
        to: identifier,
        subject: copy.subject,
        text: `${copy.intro}\n\n${token}\n\n` +
          "Ce code expire dans 10 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.\n" +
          "This code expires in 10 minutes. If you did not request it, ignore this email.\n" +
          "تنتهي صلاحية الرمز خلال 10 دقائق. إذا لم تطلب هذا الرمز، تجاهل هذه الرسالة.",
      }, `${id}/${await digestEmailSecret(`${identifier}:${token}`)}`, ctx as ActionCtx | undefined);
    },
  });
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        const email =
          typeof params.email === "string"
            ? params.email.trim().toLocaleLowerCase("en-US")
            : "";

        if (!email || !email.includes("@") || email.length > 254) {
          throw new ConvexError({
            code: "INVALID_EMAIL",
            message: "A valid email address is required.",
          });
        }

        return { email };
      },
      validatePasswordRequirements(password) {
        if (
          password.length < MINIMUM_PASSWORD_LENGTH ||
          password.length > MAXIMUM_PASSWORD_LENGTH
        ) {
          throw new ConvexError({
            code: "INVALID_PASSWORD",
            message: `Password must contain between ${MINIMUM_PASSWORD_LENGTH} and ${MAXIMUM_PASSWORD_LENGTH} characters.`,
          });
        }
      },
      // Sign-up, and sign-in to a password account whose email was never
      // confirmed, first send an email code. Only a confirmed address can be
      // linked to an existing account (see resolveVerifiedIdentity).
      verify: codeEmailProvider(passwordVerifyProviderId),
      reset: codeEmailProvider(passwordResetProviderId),
    }),
    codeEmailProvider(emailCodeProviderId),
    // Reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from this deployment.
    Google({
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email.trim().toLocaleLowerCase("en-US"),
          emailVerified: profile.email_verified === true,
        };
      },
    }),
  ],
  callbacks: {
    async createOrUpdateUser(genericCtx, { existingUserId, profile, type }) {
      const ctx = genericCtx as MutationCtx;
      const userId = existingUserId as Id<"users"> | null;
      const email = profile.email;
      if (typeof email !== "string") throw new Error("An email address is required.");

      if (type === "oauth") {
        return await resolveOAuthIdentity(ctx, userId, {
          email,
          emailVerified: profile.emailVerified === true,
          name: typeof profile.name === "string" ? profile.name : undefined,
        });
      }

      if (type === "email") {
        // Every code email (sign-in, sign-up confirmation, password reset)
        // shares the same per-address and global limits.
        if (!canSendAuthEmail()) throw new ConvexError({ code: "EMAIL_UNAVAILABLE", message: "Email delivery is unavailable." });
        if (normalizeEmail(email) !== email) {
          throw new ConvexError({ code: "INVALID_EMAIL", message: "Enter a normalized email address." });
        }
        const key = await digestEmailSecret(email);
        // Browser tests send several codes to one address within a minute.
        if (!usesDevEmailOutbox()) await reserveEmailSend(ctx, `code-minute:${key}`, 60_000, 1);
        await reserveEmailSend(ctx, `code-hour:${key}`, 3_600_000, 5);
        await reserveEmailSend(ctx, "code-global-hour", 3_600_000, 200);
      }

      if (type === "credentials" && !canSendAuthEmail()) {
        // Password sign-up must confirm the address by email.
        throw new ConvexError({ code: "EMAIL_UNAVAILABLE", message: "Email delivery is unavailable." });
      }

      // A new sign-in method always starts with its own identity. It is
      // linked to an existing account only once an email code has proven the
      // address, below.
      if (userId === null) return await ctx.db.insert("users", { email });
      if (type === "verification" && profile.emailVerified === true) {
        return await resolveVerifiedIdentity(ctx, userId, email);
      }
      return userId;
    },
  },
});
