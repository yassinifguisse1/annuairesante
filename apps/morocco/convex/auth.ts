import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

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
  ],
});
