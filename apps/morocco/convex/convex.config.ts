import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
  env: {
    EXPECTED_INITIAL_OWNER_AUTH_SUBJECT: v.optional(v.string()),
  },
});
