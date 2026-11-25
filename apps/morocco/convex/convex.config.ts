import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
  env: {
    EXPECTED_INITIAL_OWNER_AUTH_SUBJECT: v.optional(v.string()),
    QA_DEV_MUTATIONS_ENABLED: v.optional(v.string()),
    RESEND_API_KEY: v.optional(v.string()),
    RESEND_FROM_EMAIL: v.optional(v.string()),
    SITE_URL: v.optional(v.string()),
    // Internal Editorial Studio first-member bootstrap (Step 11.3). Set on the
    // deployment, run internal.studio.bootstrap:bootstrapInternalStudioOwner
    // once, then unset. Never exposed to any client or admin UI.
    STUDIO_BOOTSTRAP_AUTH_SUBJECT: v.optional(v.string()),
  },
});
