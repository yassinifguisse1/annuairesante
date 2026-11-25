import { Email } from "@convex-dev/auth/providers/Email";
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

import { emailCodeLength, emailCodeProviderId } from "../lib/email-code";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { canSendEmail, digestEmailSecret, normalizeEmail, reserveEmailSend, sendTransactionalEmail } from "./users/email";

const MINIMUM_PASSWORD_LENGTH = 12;
const MAXIMUM_PASSWORD_LENGTH = 128;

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
    }),
    Email({
      id: emailCodeProviderId,
      maxAge: 10 * 60,
      async generateVerificationToken() {
        const bytes = crypto.getRandomValues(new Uint8Array(emailCodeLength / 2));
        return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
      },
      async sendVerificationRequest({ identifier, token }) {
        await sendTransactionalEmail({
          to: identifier,
          subject: "Annuaire Santé Maroc · Code de connexion / Sign-in code",
          text: `Code de connexion / Sign-in code / رمز تسجيل الدخول\n\n${token}\n\nCe code expire dans 10 minutes. / This code expires in 10 minutes. / تنتهي صلاحية الرمز خلال 10 دقائق.`,
        }, `email-code/${await digestEmailSecret(`${identifier}:${token}`)}`);
      },
    }),
  ],
  callbacks: {
    async createOrUpdateUser(genericCtx, { existingUserId, profile, provider, type }) {
      const ctx = genericCtx as MutationCtx;
      const userId = existingUserId as Id<"users"> | null;
      const email = profile.email;
      if (typeof email !== "string") throw new Error("An email address is required.");

      if (provider.id === emailCodeProviderId && type === "email") {
        if (!canSendEmail()) throw new ConvexError({ code: "EMAIL_UNAVAILABLE", message: "Email delivery is unavailable." });
        if (normalizeEmail(email) !== email) {
          throw new ConvexError({ code: "INVALID_EMAIL", message: "Enter a normalized email address." });
        }
        const key = await digestEmailSecret(email);
        await reserveEmailSend(ctx, `code-minute:${key}`, 60_000, 1);
        await reserveEmailSend(ctx, `code-hour:${key}`, 3_600_000, 5);
        await reserveEmailSend(ctx, "code-global-hour", 3_600_000, 200);
      }

      // Password accounts keep their existing identities. Email-code sign-in
      // owns a separate identity, even if a password account claims its email.
      if (userId === null) return await ctx.db.insert("users", { email });
      if (provider.id === emailCodeProviderId && type === "verification" && profile.emailVerified === true) {
        await ctx.db.patch("users", userId, { email, emailVerificationTime: Date.now() });
      }
      return userId;
    },
  },
});
