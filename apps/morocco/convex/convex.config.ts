import aggregate from "@convex-dev/aggregate/convex.config";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    EXPECTED_INITIAL_OWNER_AUTH_SUBJECT: v.optional(v.string()),
    QA_DEV_MUTATIONS_ENABLED: v.optional(v.string()),
    // Internal Editorial Studio first-member bootstrap (Step 11.3). Set on the
    // deployment, run internal.studio.bootstrap:bootstrapInternalStudioOwner
    // once, then unset. Never exposed to any client or admin UI.
    STUDIO_BOOTSTRAP_AUTH_SUBJECT: v.optional(v.string()),
  },
});

app.use(aggregate, { name: "professionalsCurrent" });
app.use(aggregate, { name: "professionalCreation" });
app.use(aggregate, { name: "companiesCurrent" });
app.use(aggregate, { name: "companyCreation" });
app.use(aggregate, { name: "leadsCurrent" });
app.use(aggregate, { name: "leadCreation" });
app.use(aggregate, { name: "professionalClaimsCurrent" });
app.use(aggregate, { name: "companyClaimsCurrent" });
app.use(aggregate, { name: "professionalVerificationCurrent" });
app.use(aggregate, { name: "companyVerificationCurrent" });

export default app;
