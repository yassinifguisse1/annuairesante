import { v } from "convex/values";

export const analyticsRangeValidator = v.union(
  v.literal("6_months"),
  v.literal("12_months"),
);

const providerLifecycleCountsValidator = v.object({
  total: v.number(),
  draft: v.number(),
  pendingReview: v.number(),
  published: v.number(),
  suspended: v.number(),
  archived: v.number(),
  verification: v.object({
    unverified: v.number(),
    identityVerified: v.number(),
    fullyVerified: v.number(),
  }),
});

const leadCountsValidator = v.object({
  total: v.number(),
  new: v.number(),
  contacted: v.number(),
  qualified: v.number(),
  inProgress: v.number(),
  won: v.number(),
  lost: v.number(),
});

export const adminAnalyticsOverviewValidator = v.object({
  providers: v.object({
    professionals: providerLifecycleCountsValidator,
    companies: providerLifecycleCountsValidator,
  }),
  leads: leadCountsValidator,
  operations: v.object({
    pendingClaims: v.object({
      total: v.number(),
      professionals: v.number(),
      companies: v.number(),
    }),
    pendingVerification: v.object({
      total: v.number(),
      professionals: v.number(),
      companies: v.number(),
    }),
    professionalsAwaitingReview: v.number(),
    companiesAwaitingReview: v.number(),
  }),
});

export const providerGrowthBucketValidator = v.object({
  period: v.string(),
  startAt: v.number(),
  endAt: v.number(),
  professionals: v.number(),
  companies: v.number(),
});

export const providerGrowthValidator = v.object({
  range: analyticsRangeValidator,
  granularity: v.literal("month"),
  metric: v.literal("records_created"),
  buckets: v.array(providerGrowthBucketValidator),
});

export const leadVolumeBucketValidator = v.object({
  period: v.string(),
  startAt: v.number(),
  endAt: v.number(),
  leads: v.number(),
});

export const leadVolumeValidator = v.object({
  range: analyticsRangeValidator,
  granularity: v.literal("month"),
  metric: v.literal("leads_received"),
  buckets: v.array(leadVolumeBucketValidator),
});

export type AnalyticsRange = "6_months" | "12_months";
