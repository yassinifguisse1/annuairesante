import { v } from "convex/values";

import { query } from "../_generated/server";
import { canSendAuthEmail } from "./email";

export const isAvailable = query({
  args: {},
  returns: v.boolean(),
  handler: () => canSendAuthEmail(),
});
