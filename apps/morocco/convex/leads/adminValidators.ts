import { v, type Infer } from "convex/values";

import {
  leadProviderValidator,
  leadSourceValidator,
  leadStatusValidator,
  leadTargetTypeValidator,
} from "./validators";

export const adminLeadFilterValidator = v.object({
  targetType: v.optional(leadTargetTypeValidator),
  provider: v.optional(leadProviderValidator),
  cityId: v.optional(v.id("cities")),
  status: v.optional(leadStatusValidator),
  fromAt: v.number(),
  toAt: v.number(),
});
export type AdminLeadFilters = Infer<typeof adminLeadFilterValidator>;

export const adminLeadProviderOptionValidator = v.object({
  provider: leadProviderValidator,
  slug: v.string(),
  displayName: v.string(),
});

export const adminLeadCityOptionValidator = v.object({
  id: v.id("cities"),
  name: v.string(),
  slug: v.string(),
});

const assignmentStatusValidator = v.union(
  v.literal("assigned"),
  v.literal("unassigned"),
);

// Explicit allowlist for platform oversight. This DTO has no visitor, staff or
// CRM content fields and may not be derived by spreading a Lead or its events.
export const adminLeadOversightRowValidator = v.object({
  id: v.id("leads"),
  targetType: leadTargetTypeValidator,
  provider: v.union(adminLeadProviderOptionValidator, v.null()),
  city: v.union(adminLeadCityOptionValidator, v.null()),
  status: leadStatusValidator,
  source: leadSourceValidator,
  assignment: v.union(assignmentStatusValidator, v.null()),
  createdAt: v.number(),
  updatedAt: v.number(),
});
export type AdminLeadOversightRow = Infer<typeof adminLeadOversightRowValidator>;

export const adminLeadStatsValidator = v.object({
  total: v.number(),
  unattended: v.number(),
  /** Spam counts only; `total` and `statuses` above exclude Leads hidden as spam. */
  spam: v.object({
    total: v.number(),
    suspected: v.number(),
    volumes: v.array(v.object({ month: v.number(), count: v.number() })),
    capped: v.boolean(),
  }),
  statuses: v.array(v.object({ status: leadStatusValidator, count: v.number() })),
  volumes: v.array(v.object({ month: v.number(), count: v.number() })),
  capped: v.boolean(),
  examined: v.number(),
  observedAt: v.number(),
});

export const adminLeadDetailValidator = v.object({
  lead: adminLeadOversightRowValidator,
  statusHistory: v.array(v.object({
    previousStatus: leadStatusValidator,
    status: leadStatusValidator,
    createdAt: v.number(),
  })),
});
