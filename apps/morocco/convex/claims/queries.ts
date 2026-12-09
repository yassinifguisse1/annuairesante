import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";

import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { query } from "../_generated/server";
import {
  MAXIMUM_MY_CLAIMS_PER_TYPE,
  claimError,
  hasActiveCompanyMembership,
  hasActiveProfessionalMembership,
  normalizeClaimSlug,
  requireClaimant,
  requireClaimsManager,
} from "./helpers";
import {
  claimStatusValidator,
  companyClaimantRelationshipValidator,
} from "./validators";

const professionalCandidateValidator = v.object({
  type: v.literal("professional"),
  slug: v.string(),
  displayName: v.string(),
  claimable: v.boolean(),
});

const companyCandidateValidator = v.object({
  type: v.literal("company"),
  slug: v.string(),
  displayName: v.string(),
  claimable: v.boolean(),
});

const MAXIMUM_CANDIDATE_RESULTS = 12;
const MAXIMUM_CANDIDATE_SEARCH_LENGTH = 120;

const claimSummaryFields = {
  status: claimStatusValidator,
  slug: v.string(),
  displayName: v.string(),
  claimantStatement: v.string(),
  contactEmail: v.optional(v.string()),
  contactPhone: v.optional(v.string()),
  submittedAt: v.number(),
  updatedAt: v.number(),
  requestedInfoMessage: v.optional(v.string()),
  requestedInfoAt: v.optional(v.number()),
  claimantResponse: v.optional(v.string()),
  claimantRespondedAt: v.optional(v.number()),
  decisionReason: v.optional(v.string()),
  withdrawnAt: v.optional(v.number()),
  approvedAt: v.optional(v.number()),
  rejectedAt: v.optional(v.number()),
  supersededAt: v.optional(v.number()),
};

const myProfessionalClaimValidator = v.object({
  type: v.literal("professional"),
  claimId: v.id("professionalClaims"),
  ...claimSummaryFields,
});

const myCompanyClaimValidator = v.object({
  type: v.literal("company"),
  claimId: v.id("companyClaims"),
  claimantRelationship: companyClaimantRelationshipValidator,
  ...claimSummaryFields,
});

const adminClaimFields = {
  ...claimSummaryFields,
  claimantDisplayName: v.string(),
  claimantAccountEmail: v.string(),
};

const adminProfessionalClaimValidator = v.object({
  type: v.literal("professional"),
  claimId: v.id("professionalClaims"),
  claimantSelfAttestation: v.literal(true),
  ...adminClaimFields,
});

const adminCompanyClaimValidator = v.object({
  type: v.literal("company"),
  claimId: v.id("companyClaims"),
  claimantRelationship: companyClaimantRelationshipValidator,
  ...adminClaimFields,
});

async function findPublishedProfessional(ctx: QueryCtx, slug: string | null) {
  if (slug === null) return null;
  const professional = await ctx.db
    .query("professionals")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  return professional?.profileStatus === "published" ? professional : null;
}

async function findPublishedCompany(ctx: QueryCtx, slug: string | null) {
  if (slug === null) return null;
  const company = await ctx.db
    .query("companies")
    .withIndex("by_slug", (index) => index.eq("slug", slug))
    .unique();
  return company?.profileStatus === "published" ? company : null;
}

async function professionalCandidate(
  ctx: QueryCtx,
  professional: Doc<"professionals">,
) {
  return {
    type: "professional" as const,
    slug: professional.slug,
    displayName: professional.displayName,
    claimable: !(await hasActiveProfessionalMembership(ctx, professional._id)),
  };
}

async function companyCandidate(ctx: QueryCtx, company: Doc<"companies">) {
  return {
    type: "company" as const,
    slug: company.slug,
    displayName: company.displayName,
    claimable: !(await hasActiveCompanyMembership(ctx, company._id)),
  };
}

export const lookupProfessionalClaimCandidate = query({
  args: { slug: v.string() },
  returns: v.union(professionalCandidateValidator, v.null()),
  handler: async (ctx, args) => {
    await requireClaimant(ctx);
    const professional = await findPublishedProfessional(
      ctx,
      normalizeClaimSlug(args.slug),
    );
    return professional === null
      ? null
      : professionalCandidate(ctx, professional);
  },
});

export const lookupCompanyClaimCandidate = query({
  args: { slug: v.string() },
  returns: v.union(companyCandidateValidator, v.null()),
  handler: async (ctx, args) => {
    await requireClaimant(ctx);
    const company = await findPublishedCompany(
      ctx,
      normalizeClaimSlug(args.slug),
    );
    return company === null ? null : companyCandidate(ctx, company);
  },
});

function includeExactMatch<T extends { slug: string }>(
  matches: T[],
  exact: T | null,
) {
  if (exact === null) return matches;
  return [exact, ...matches.filter(({ slug }) => slug !== exact.slug)].slice(
    0,
    MAXIMUM_CANDIDATE_RESULTS,
  );
}

export const searchClaimCandidates = query({
  args: {
    type: v.union(v.literal("professional"), v.literal("company")),
    search: v.string(),
  },
  returns: v.array(
    v.union(professionalCandidateValidator, companyCandidateValidator),
  ),
  handler: async (ctx, args) => {
    await requireClaimant(ctx);
    const search = args.search.trim();
    if (search.length < 2 || search.length > MAXIMUM_CANDIDATE_SEARCH_LENGTH)
      return [];

    // Full-text search accepts up to 16 terms.
    const terms = search
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 16)
      .join(" ");
    if (!terms) return [];
    const slug = normalizeClaimSlug(search);

    if (args.type === "professional") {
      const [matches, exact] = await Promise.all([
        ctx.db
          .query("professionals")
          .withSearchIndex("search_display_name", (index) =>
            index.search("displayName", terms).eq("profileStatus", "published"),
          )
          .take(MAXIMUM_CANDIDATE_RESULTS),
        findPublishedProfessional(ctx, slug),
      ]);
      return Promise.all(
        includeExactMatch(matches, exact).map((row) =>
          professionalCandidate(ctx, row),
        ),
      );
    }

    const [matches, exact] = await Promise.all([
      ctx.db
        .query("companies")
        .withSearchIndex("search_display_name", (index) =>
          index.search("displayName", terms).eq("profileStatus", "published"),
        )
        .take(MAXIMUM_CANDIDATE_RESULTS),
      findPublishedCompany(ctx, slug),
    ]);
    return Promise.all(
      includeExactMatch(matches, exact).map((row) =>
        companyCandidate(ctx, row),
      ),
    );
  },
});

export const getMyClaims = query({
  args: {},
  returns: v.array(
    v.union(myProfessionalClaimValidator, myCompanyClaimValidator),
  ),
  handler: async (ctx) => {
    const claimant = await requireClaimant(ctx);
    const [professionalClaims, companyClaims] = await Promise.all([
      ctx.db
        .query("professionalClaims")
        .withIndex("by_claimant_and_status", (index) =>
          index.eq("claimantCountryUserId", claimant._id),
        )
        .take(MAXIMUM_MY_CLAIMS_PER_TYPE + 1),
      ctx.db
        .query("companyClaims")
        .withIndex("by_claimant_and_status", (index) =>
          index.eq("claimantCountryUserId", claimant._id),
        )
        .take(MAXIMUM_MY_CLAIMS_PER_TYPE + 1),
    ]);
    if (
      professionalClaims.length > MAXIMUM_MY_CLAIMS_PER_TYPE ||
      companyClaims.length > MAXIMUM_MY_CLAIMS_PER_TYPE
    ) {
      claimError(
        "MY_CLAIMS_LIMIT",
        "This account has too many retained claims for this workspace view.",
      );
    }

    const professionals = (
      await Promise.all(
        professionalClaims.map(async (claim) => {
          const target = await ctx.db.get(
            "professionals",
            claim.professionalId,
          );
          if (target === null) return null;
          return {
            type: "professional" as const,
            claimId: claim._id,
            status: claim.status,
            slug: target.slug,
            displayName: target.displayName,
            claimantStatement: claim.claimantStatement,
            ...(claim.contactEmail === undefined
              ? {}
              : { contactEmail: claim.contactEmail }),
            ...(claim.contactPhone === undefined
              ? {}
              : { contactPhone: claim.contactPhone }),
            submittedAt: claim.submittedAt,
            updatedAt: claim.updatedAt,
            ...(claim.requestedInfoMessage === undefined
              ? {}
              : { requestedInfoMessage: claim.requestedInfoMessage }),
            ...(claim.requestedInfoAt === undefined
              ? {}
              : { requestedInfoAt: claim.requestedInfoAt }),
            ...(claim.claimantResponse === undefined
              ? {}
              : { claimantResponse: claim.claimantResponse }),
            ...(claim.claimantRespondedAt === undefined
              ? {}
              : { claimantRespondedAt: claim.claimantRespondedAt }),
            ...(claim.decisionReason === undefined
              ? {}
              : { decisionReason: claim.decisionReason }),
            ...(claim.withdrawnAt === undefined
              ? {}
              : { withdrawnAt: claim.withdrawnAt }),
            ...(claim.approvedAt === undefined
              ? {}
              : { approvedAt: claim.approvedAt }),
            ...(claim.rejectedAt === undefined
              ? {}
              : { rejectedAt: claim.rejectedAt }),
            ...(claim.supersededAt === undefined
              ? {}
              : { supersededAt: claim.supersededAt }),
          };
        }),
      )
    ).filter((claim) => claim !== null);

    const companies = (
      await Promise.all(
        companyClaims.map(async (claim) => {
          const target = await ctx.db.get("companies", claim.companyId);
          if (target === null) return null;
          return {
            type: "company" as const,
            claimId: claim._id,
            claimantRelationship: claim.claimantRelationship,
            status: claim.status,
            slug: target.slug,
            displayName: target.displayName,
            claimantStatement: claim.claimantStatement,
            ...(claim.contactEmail === undefined
              ? {}
              : { contactEmail: claim.contactEmail }),
            ...(claim.contactPhone === undefined
              ? {}
              : { contactPhone: claim.contactPhone }),
            submittedAt: claim.submittedAt,
            updatedAt: claim.updatedAt,
            ...(claim.requestedInfoMessage === undefined
              ? {}
              : { requestedInfoMessage: claim.requestedInfoMessage }),
            ...(claim.requestedInfoAt === undefined
              ? {}
              : { requestedInfoAt: claim.requestedInfoAt }),
            ...(claim.claimantResponse === undefined
              ? {}
              : { claimantResponse: claim.claimantResponse }),
            ...(claim.claimantRespondedAt === undefined
              ? {}
              : { claimantRespondedAt: claim.claimantRespondedAt }),
            ...(claim.decisionReason === undefined
              ? {}
              : { decisionReason: claim.decisionReason }),
            ...(claim.withdrawnAt === undefined
              ? {}
              : { withdrawnAt: claim.withdrawnAt }),
            ...(claim.approvedAt === undefined
              ? {}
              : { approvedAt: claim.approvedAt }),
            ...(claim.rejectedAt === undefined
              ? {}
              : { rejectedAt: claim.rejectedAt }),
            ...(claim.supersededAt === undefined
              ? {}
              : { supersededAt: claim.supersededAt }),
          };
        }),
      )
    ).filter((claim) => claim !== null);

    return [...professionals, ...companies].sort(
      (left, right) => right.submittedAt - left.submittedAt,
    );
  },
});

export const getMyClaimsAdminAccess = query({
  args: {},
  returns: v.object({ displayName: v.string() }),
  handler: async (ctx) => {
    const user = await requireClaimsManager(ctx);
    return { displayName: user.displayName };
  },
});

export const listProfessionalClaimsAdmin = query({
  args: {
    status: v.optional(claimStatusValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminProfessionalClaimValidator),
  handler: async (ctx, args) => {
    await requireClaimsManager(ctx);
    const result =
      args.status === undefined
        ? await ctx.db
            .query("professionalClaims")
            .withIndex("by_status")
            .order("desc")
            .paginate(args.paginationOpts)
        : await ctx.db
            .query("professionalClaims")
            .withIndex("by_status", (index) => index.eq("status", args.status!))
            .order("desc")
            .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (claim) => {
          const [target, claimant] = await Promise.all([
            ctx.db.get("professionals", claim.professionalId),
            ctx.db.get("countryUsers", claim.claimantCountryUserId),
          ]);
          if (target === null || claimant === null) {
            claimError(
              "CLAIM_RELATION_BROKEN",
              "A claim target or claimant record is missing.",
            );
          }
          return {
            type: "professional" as const,
            claimId: claim._id,
            claimantSelfAttestation: claim.claimantSelfAttestation,
            status: claim.status,
            slug: target.slug,
            displayName: target.displayName,
            claimantDisplayName: claimant.displayName,
            claimantAccountEmail: claimant.email,
            claimantStatement: claim.claimantStatement,
            ...(claim.contactEmail === undefined
              ? {}
              : { contactEmail: claim.contactEmail }),
            ...(claim.contactPhone === undefined
              ? {}
              : { contactPhone: claim.contactPhone }),
            submittedAt: claim.submittedAt,
            updatedAt: claim.updatedAt,
            ...(claim.requestedInfoMessage === undefined
              ? {}
              : { requestedInfoMessage: claim.requestedInfoMessage }),
            ...(claim.requestedInfoAt === undefined
              ? {}
              : { requestedInfoAt: claim.requestedInfoAt }),
            ...(claim.claimantResponse === undefined
              ? {}
              : { claimantResponse: claim.claimantResponse }),
            ...(claim.claimantRespondedAt === undefined
              ? {}
              : { claimantRespondedAt: claim.claimantRespondedAt }),
            ...(claim.decisionReason === undefined
              ? {}
              : { decisionReason: claim.decisionReason }),
            ...(claim.withdrawnAt === undefined
              ? {}
              : { withdrawnAt: claim.withdrawnAt }),
            ...(claim.approvedAt === undefined
              ? {}
              : { approvedAt: claim.approvedAt }),
            ...(claim.rejectedAt === undefined
              ? {}
              : { rejectedAt: claim.rejectedAt }),
            ...(claim.supersededAt === undefined
              ? {}
              : { supersededAt: claim.supersededAt }),
          };
        }),
      ),
    };
  },
});

export const listCompanyClaimsAdmin = query({
  args: {
    status: v.optional(claimStatusValidator),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(adminCompanyClaimValidator),
  handler: async (ctx, args) => {
    await requireClaimsManager(ctx);
    const result =
      args.status === undefined
        ? await ctx.db
            .query("companyClaims")
            .withIndex("by_status")
            .order("desc")
            .paginate(args.paginationOpts)
        : await ctx.db
            .query("companyClaims")
            .withIndex("by_status", (index) => index.eq("status", args.status!))
            .order("desc")
            .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (claim) => {
          const [target, claimant] = await Promise.all([
            ctx.db.get("companies", claim.companyId),
            ctx.db.get("countryUsers", claim.claimantCountryUserId),
          ]);
          if (target === null || claimant === null) {
            claimError(
              "CLAIM_RELATION_BROKEN",
              "A claim target or claimant record is missing.",
            );
          }
          return {
            type: "company" as const,
            claimId: claim._id,
            claimantRelationship: claim.claimantRelationship,
            status: claim.status,
            slug: target.slug,
            displayName: target.displayName,
            claimantDisplayName: claimant.displayName,
            claimantAccountEmail: claimant.email,
            claimantStatement: claim.claimantStatement,
            ...(claim.contactEmail === undefined
              ? {}
              : { contactEmail: claim.contactEmail }),
            ...(claim.contactPhone === undefined
              ? {}
              : { contactPhone: claim.contactPhone }),
            submittedAt: claim.submittedAt,
            updatedAt: claim.updatedAt,
            ...(claim.requestedInfoMessage === undefined
              ? {}
              : { requestedInfoMessage: claim.requestedInfoMessage }),
            ...(claim.requestedInfoAt === undefined
              ? {}
              : { requestedInfoAt: claim.requestedInfoAt }),
            ...(claim.claimantResponse === undefined
              ? {}
              : { claimantResponse: claim.claimantResponse }),
            ...(claim.claimantRespondedAt === undefined
              ? {}
              : { claimantRespondedAt: claim.claimantRespondedAt }),
            ...(claim.decisionReason === undefined
              ? {}
              : { decisionReason: claim.decisionReason }),
            ...(claim.withdrawnAt === undefined
              ? {}
              : { withdrawnAt: claim.withdrawnAt }),
            ...(claim.approvedAt === undefined
              ? {}
              : { approvedAt: claim.approvedAt }),
            ...(claim.rejectedAt === undefined
              ? {}
              : { rejectedAt: claim.rejectedAt }),
            ...(claim.supersededAt === undefined
              ? {}
              : { supersededAt: claim.supersededAt }),
          };
        }),
      ),
    };
  },
});
