import { v } from "convex/values";

import { query } from "../_generated/server";

/** Whether this deployment holds Google credentials, so the button can work. */
export const isAvailable = query({
  args: {},
  returns: v.boolean(),
  handler: () => Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
});
