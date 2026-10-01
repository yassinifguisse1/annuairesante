import { query, type QueryCtx } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import { LEAD_STATUSES } from "../leads/status";
import {
  companiesCurrent,
  companyClaimsCurrent,
  companyCreation,
  companyVerificationCurrent,
  leadCreation,
  leadsCurrent,
  professionalClaimsCurrent,
  professionalCreation,
  professionalsCurrent,
  professionalVerificationCurrent,
} from "./aggregates";
import { buildMonthBuckets } from "./time";
import {
  adminAnalyticsOverviewValidator,
  analyticsRangeValidator,
  leadVolumeValidator,
  providerGrowthValidator,
} from "./validators";

const PROFILE_STATUSES = [
  "draft",
  "pending_review",
  "published",
  "suspended",
  "archived",
] as const;

const PROFESSIONAL_VERIFICATION_STATUSES = [
  "unverified",
  "identity_verified",
  "professional_verified",
] as const;

const COMPANY_VERIFICATION_STATUSES = [
  "unverified",
  "identity_verified",
  "company_verified",
] as const;

function sum(values: readonly number[]) {
  return values.reduce((total, value) => total + value, 0);
}

async function getProviderCounts(
  ctx: Parameters<typeof professionalsCurrent.countBatch>[0],
  kind: "professional" | "company",
) {
  const aggregate = kind === "professional" ? professionalsCurrent : companiesCurrent;
  const verificationStatuses =
    kind === "professional"
      ? PROFESSIONAL_VERIFICATION_STATUSES
      : COMPANY_VERIFICATION_STATUSES;
  const [statusCounts, combinationCounts] = await Promise.all([
    aggregate.countBatch(
      ctx,
      PROFILE_STATUSES.map((status) => ({ bounds: { prefix: [status] } })),
    ),
    aggregate.countBatch(
      ctx,
      PROFILE_STATUSES.flatMap((status) =>
        verificationStatuses.map((verificationStatus) => ({
          bounds: { eq: [status, verificationStatus] as [string, string] },
        })),
      ),
    ),
  ]);

  const verificationTotals = verificationStatuses.map((_, verificationIndex) =>
    sum(
      PROFILE_STATUSES.map(
        (_, statusIndex) =>
          combinationCounts[statusIndex * verificationStatuses.length + verificationIndex] ?? 0,
      ),
    ),
  );

  return {
    total: sum(statusCounts),
    draft: statusCounts[0] ?? 0,
    pendingReview: statusCounts[1] ?? 0,
    published: statusCounts[2] ?? 0,
    suspended: statusCounts[3] ?? 0,
    archived: statusCounts[4] ?? 0,
    verification: {
      unverified: verificationTotals[0] ?? 0,
      identityVerified: verificationTotals[1] ?? 0,
      fullyVerified: verificationTotals[2] ?? 0,
    },
  };
}

export async function readOverviewAggregates(ctx: QueryCtx) {
    const [
      professionals,
      companies,
      leadStatusCounts,
      pendingProfessionalClaims,
      pendingCompanyClaims,
      pendingProfessionalVerification,
      pendingCompanyVerification,
    ] = await Promise.all([
      getProviderCounts(ctx, "professional"),
      getProviderCounts(ctx, "company"),
      leadsCurrent.countBatch(
        ctx,
        LEAD_STATUSES.map((status) => ({ bounds: { eq: status } })),
      ),
      professionalClaimsCurrent.count(ctx, { bounds: { eq: "pending_review" } }),
      companyClaimsCurrent.count(ctx, { bounds: { eq: "pending_review" } }),
      professionalVerificationCurrent.count(ctx, {
        bounds: { eq: "pending_review" },
      }),
      companyVerificationCurrent.count(ctx, {
        bounds: { eq: "pending_review" },
      }),
    ]);

    return {
      providers: { professionals, companies },
      leads: {
        total: sum(leadStatusCounts),
        new: leadStatusCounts[0] ?? 0,
        contacted: leadStatusCounts[1] ?? 0,
        qualified: leadStatusCounts[2] ?? 0,
        inProgress: leadStatusCounts[3] ?? 0,
        won: leadStatusCounts[4] ?? 0,
        lost: leadStatusCounts[5] ?? 0,
      },
      operations: {
        pendingClaims: {
          total: pendingProfessionalClaims + pendingCompanyClaims,
          professionals: pendingProfessionalClaims,
          companies: pendingCompanyClaims,
        },
        pendingVerification: {
          total: pendingProfessionalVerification + pendingCompanyVerification,
          professionals: pendingProfessionalVerification,
          companies: pendingCompanyVerification,
        },
        professionalsAwaitingReview: professionals.pendingReview,
        companiesAwaitingReview: companies.pendingReview,
      },
    };
}

export const getOverview = query({
  args: {},
  returns: adminAnalyticsOverviewValidator,
  handler: async (ctx) => {
    await requirePermission(ctx, "admin.analytics.read");
    return await readOverviewAggregates(ctx);
  },
});

export const getProviderGrowth = query({
  args: { range: analyticsRangeValidator },
  returns: providerGrowthValidator,
  handler: async (ctx, args) => {
    await requirePermission(ctx, "admin.analytics.read");
    const buckets = buildMonthBuckets(args.range);
    const bounds = buckets.map(({ startAt, endAt }) => ({
      bounds: {
        lower: { key: startAt, inclusive: true },
        upper: { key: endAt, inclusive: false },
      },
    }));
    const [professionals, companies] = await Promise.all([
      professionalCreation.countBatch(ctx, bounds),
      companyCreation.countBatch(ctx, bounds),
    ]);

    return {
      range: args.range,
      granularity: "month" as const,
      metric: "records_created" as const,
      buckets: buckets.map((bucket, index) => ({
        ...bucket,
        professionals: professionals[index] ?? 0,
        companies: companies[index] ?? 0,
      })),
    };
  },
});

export const getLeadVolume = query({
  args: { range: analyticsRangeValidator },
  returns: leadVolumeValidator,
  handler: async (ctx, args) => {
    await requirePermission(ctx, "admin.analytics.read");
    const buckets = buildMonthBuckets(args.range);
    const leads = await leadCreation.countBatch(
      ctx,
      buckets.map(({ startAt, endAt }) => ({
        bounds: {
          lower: { key: startAt, inclusive: true },
          upper: { key: endAt, inclusive: false },
        },
      })),
    );

    return {
      range: args.range,
      granularity: "month" as const,
      metric: "leads_received" as const,
      buckets: buckets.map((bucket, index) => ({
        ...bucket,
        leads: leads[index] ?? 0,
      })),
    };
  },
});
