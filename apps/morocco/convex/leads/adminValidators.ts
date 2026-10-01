import { v, type Infer } from "convex/values";

import { leadSourceValidator, leadTargetTypeValidator } from "./validators";
import { leadStatusValidator } from "./status";

export const adminLeadAssignmentStateValidator = v.union(
  v.literal("not_applicable"),
  v.literal("assigned"),
  v.literal("unassigned"),
);

/**
 * Privacy-minimized Admin oversight row. This allowlist intentionally contains
 * no Lead contact values, message, requester/assignee IDs, CRM content, auth
 * data, claims, verification data, or anti-abuse records.
 */
export const adminLeadOversightRowValidator = v.object({
  id: v.id("leads"),
  targetType: leadTargetTypeValidator,
  provider: v.object({
    slug: v.string(),
    displayName: v.string(),
  }),
  status: leadStatusValidator,
  source: leadSourceValidator,
  requesterType: v.union(
    v.literal("anonymous"),
    v.literal("authenticated"),
  ),
  contactChannels: v.object({
    hasEmail: v.boolean(),
    hasPhone: v.boolean(),
  }),
  assignmentState: adminLeadAssignmentStateValidator,
  createdAt: v.number(),
  updatedAt: v.number(),
});

export type AdminLeadOversightRow = Infer<
  typeof adminLeadOversightRowValidator
>;

export const adminLeadOversightAccessValidator = v.object({
  displayName: v.string(),
});
