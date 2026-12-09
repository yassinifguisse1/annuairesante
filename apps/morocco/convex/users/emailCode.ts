import { v } from "convex/values";

import { env, query } from "../_generated/server";
import { canSendEmail } from "./email";

export const isAvailable = query({
  args: {},
  returns: v.boolean(),
  handler: () => canSendEmail() && Boolean(env.SITE_URL),
});
