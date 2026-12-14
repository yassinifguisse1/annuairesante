import { isValidSlug } from "@annuaire-sante/seo/slug";
import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { assertCanHoldProviderMembership } from "../authorization/accountSeparation";
import { requirePermission } from "../authorization/helpers";
import { senderNetwork } from "../leads/submission";
import {
  MAXIMUM_COMPANY_MEMBERS,
  findCompanyMembership,
} from "../companies/helpers";
import {
  MAXIMUM_PROFESSIONAL_MEMBERS,
  findMembership,
} from "../professionals/helpers";
import { digestEmailSecret } from "../users/email";
import { requireActiveCountryUser } from "../users/helpers";
import type { ClaimStatus } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

/**
 * Approval supersedes every competing open claim in one transaction, so open
 * claims per listing stay bounded. The account and network limits below keep
 * one person from filling this allowance and locking out the real claimant.
 */
export const MAXIMUM_OPEN_CLAIMS_PER_TARGET = 200;
export const MAXIMUM_OPEN_CLAIMS_PER_ACCOUNT = 10; // per listing type
export const CLAIM_NETWORK_LIMIT_PER_TARGET = 3; // new claims per network and listing / window
export const CLAIM_NETWORK_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAXIMUM_MY_CLAIMS_PER_TYPE = 100;
export const MAXIMUM_CLAIM_STATEMENT_LENGTH = 2_000;
export const MAXIMUM_CLAIM_MESSAGE_LENGTH = 2_000;
export const MAXIMUM_CLAIM_EMAIL_LENGTH = 254;
export const MAXIMUM_CLAIM_PHONE_LENGTH = 40;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+0-9().\-\s]+$/;

export function claimError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export function normalizeClaimSlug(value: string): string | null {
  const slug = value.trim();
  return isValidSlug(slug) ? slug : null;
}

function sanitizeText(
  value: string,
  field: string,
  minimumLength: number,
): string {
  const text = value.trim();
  if (
    text.length < minimumLength ||
    text.length > MAXIMUM_CLAIM_MESSAGE_LENGTH ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(text)
  ) {
    claimError(
      "INVALID_CLAIM_TEXT",
      `${field} must contain between ${minimumLength} and ${MAXIMUM_CLAIM_MESSAGE_LENGTH} valid characters.`,
    );
  }
  return text;
}

export function sanitizeClaimStatement(value: string): string {
  const text = sanitizeText(value, "claimantStatement", 20);
  if (text.length > MAXIMUM_CLAIM_STATEMENT_LENGTH) {
    claimError(
      "INVALID_CLAIM_TEXT",
      `claimantStatement must contain at most ${MAXIMUM_CLAIM_STATEMENT_LENGTH} characters.`,
    );
  }
  return text;
}

export function sanitizeClaimMessage(value: string, field: string): string {
  return sanitizeText(value, field, 5);
}

export function sanitizeClaimResponse(value: string): string {
  return sanitizeText(value, "claimantResponse", 1);
}

export function sanitizeOptionalClaimEmail(
  value: string | undefined,
): string | undefined {
  if (value === undefined || value.trim().length === 0) return undefined;
  const email = value.trim().toLowerCase();
  if (email.length > MAXIMUM_CLAIM_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    claimError("INVALID_CLAIM_EMAIL", "Enter a valid contact email address.");
  }
  return email;
}

export function sanitizeOptionalClaimPhone(
  value: string | undefined,
): string | undefined {
  if (value === undefined || value.trim().length === 0) return undefined;
  const phone = value.trim().replaceAll(/\s+/g, " ");
  if (
    phone.length < 5 ||
    phone.length > MAXIMUM_CLAIM_PHONE_LENGTH ||
    !PHONE_PATTERN.test(phone)
  ) {
    claimError("INVALID_CLAIM_PHONE", "Enter a valid contact phone number.");
  }
  return phone;
}

export function isOpenClaimStatus(
  status: ClaimStatus,
): status is "pending_review" | "needs_more_information" {
  return status === "pending_review" || status === "needs_more_information";
}

export async function requireClaimsManager(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "claims.manage");
}

export async function requireClaimant(ctx: DatabaseCtx) {
  return await requireActiveCountryUser(ctx);
}

export async function hasActiveProfessionalMembership(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
): Promise<boolean> {
  return (
    (
      await ctx.db
        .query("professionalMembers")
        .withIndex("by_professional_and_status", (index) =>
          index.eq("professionalId", professionalId).eq("status", "active"),
        )
        .take(1)
    ).length > 0
  );
}

export async function hasActiveCompanyMembership(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
): Promise<boolean> {
  return (
    (
      await ctx.db
        .query("companyMembers")
        .withIndex("by_company_and_status", (index) =>
          index.eq("companyId", companyId).eq("status", "active"),
        )
        .take(1)
    ).length > 0
  );
}

export async function findLatestProfessionalClaim(
  ctx: DatabaseCtx,
  claimantCountryUserId: Id<"countryUsers">,
  professionalId: Id<"professionals">,
) {
  return (
    (
      await ctx.db
        .query("professionalClaims")
        .withIndex("by_claimant_and_target", (index) =>
          index
            .eq("claimantCountryUserId", claimantCountryUserId)
            .eq("professionalId", professionalId),
        )
        .order("desc")
        .take(1)
    )[0] ?? null
  );
}

export async function findLatestCompanyClaim(
  ctx: DatabaseCtx,
  claimantCountryUserId: Id<"countryUsers">,
  companyId: Id<"companies">,
) {
  return (
    (
      await ctx.db
        .query("companyClaims")
        .withIndex("by_claimant_and_target", (index) =>
          index
            .eq("claimantCountryUserId", claimantCountryUserId)
            .eq("companyId", companyId),
        )
        .order("desc")
        .take(1)
    )[0] ?? null
  );
}

export async function listOpenProfessionalClaims(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const [pending, needsInformation] = await Promise.all([
    ctx.db
      .query("professionalClaims")
      .withIndex("by_target_and_status", (index) =>
        index
          .eq("professionalId", professionalId)
          .eq("status", "pending_review"),
      )
      .take(MAXIMUM_OPEN_CLAIMS_PER_TARGET + 1),
    ctx.db
      .query("professionalClaims")
      .withIndex("by_target_and_status", (index) =>
        index
          .eq("professionalId", professionalId)
          .eq("status", "needs_more_information"),
      )
      .take(MAXIMUM_OPEN_CLAIMS_PER_TARGET + 1),
  ]);
  const rows = [...pending, ...needsInformation];
  if (rows.length > MAXIMUM_OPEN_CLAIMS_PER_TARGET) {
    claimError(
      "CLAIM_TARGET_LIMIT",
      "This listing has reached the open-claim review limit.",
    );
  }
  return rows;
}

export async function listOpenCompanyClaims(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const [pending, needsInformation] = await Promise.all([
    ctx.db
      .query("companyClaims")
      .withIndex("by_target_and_status", (index) =>
        index.eq("companyId", companyId).eq("status", "pending_review"),
      )
      .take(MAXIMUM_OPEN_CLAIMS_PER_TARGET + 1),
    ctx.db
      .query("companyClaims")
      .withIndex("by_target_and_status", (index) =>
        index.eq("companyId", companyId).eq("status", "needs_more_information"),
      )
      .take(MAXIMUM_OPEN_CLAIMS_PER_TARGET + 1),
  ]);
  const rows = [...pending, ...needsInformation];
  if (rows.length > MAXIMUM_OPEN_CLAIMS_PER_TARGET) {
    claimError(
      "CLAIM_TARGET_LIMIT",
      "This listing has reached the open-claim review limit.",
    );
  }
  return rows;
}

export async function assertClaimantOpenClaimCapacity(
  ctx: MutationCtx,
  table: "professionalClaims" | "companyClaims",
  claimantCountryUserId: Id<"countryUsers">,
) {
  const open = await Promise.all(
    (["pending_review", "needs_more_information"] as const).map((status) =>
      ctx.db
        .query(table)
        .withIndex("by_claimant_and_status", (index) =>
          index.eq("claimantCountryUserId", claimantCountryUserId).eq("status", status),
        )
        .take(MAXIMUM_OPEN_CLAIMS_PER_ACCOUNT),
    ),
  );
  if (open.flat().length >= MAXIMUM_OPEN_CLAIMS_PER_ACCOUNT) {
    claimError(
      "CLAIM_ACCOUNT_LIMIT",
      "This account has too many open claims. Wait for a decision or withdraw one.",
    );
  }
}

/**
 * Caps new claims on one listing from one network, whatever the account. The
 * key stores a digest, never the address, and expired counters are deleted by
 * `leads/retention:pruneRateLimits`. Skipped when Convex reports no address.
 */
export async function enforceClaimNetworkLimit(
  ctx: MutationCtx,
  targetId: Id<"professionals"> | Id<"companies">,
  now: number,
) {
  const { ip } = await ctx.meta.getRequestMetadata();
  if (!ip) return;
  const key = `claim:${await digestEmailSecret(`${targetId}|${senderNetwork(ip)}`)}`;
  const row = await ctx.db
    .query("publicRequestRateLimits")
    .withIndex("by_key", (index) => index.eq("key", key))
    .unique();
  if (row === null) {
    await ctx.db.insert("publicRequestRateLimits", { key, windowStart: now, count: 1 });
  } else if (now - row.windowStart >= CLAIM_NETWORK_WINDOW_MS) {
    await ctx.db.patch("publicRequestRateLimits", row._id, { windowStart: now, count: 1 });
  } else if (row.count >= CLAIM_NETWORK_LIMIT_PER_TARGET) {
    claimError("CLAIM_RATE_LIMITED", "Too many claims for this listing. Try again tomorrow.");
  } else {
    await ctx.db.patch("publicRequestRateLimits", row._id, { count: row.count + 1 });
  }
}

export async function serializeProfessionalClaimDecision(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  now: number,
) {
  await ctx.db.patch("professionals", professionalId, { updatedAt: now });
}

export async function serializeCompanyClaimDecision(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  now: number,
) {
  await ctx.db.patch("companies", companyId, { updatedAt: now });
}

function omitClaimantResponse<
  T extends Doc<"professionalClaims"> | Doc<"companyClaims">,
>(claim: T) {
  return Object.fromEntries(
    Object.entries(claim).filter(
      ([key]) =>
        key !== "_id" &&
        key !== "_creationTime" &&
        key !== "claimantResponse" &&
        key !== "claimantRespondedAt",
    ),
  ) as Omit<
    T,
    "_id" | "_creationTime" | "claimantResponse" | "claimantRespondedAt"
  >;
}

export async function requestMoreProfessionalClaimInformation(
  ctx: MutationCtx,
  claim: Doc<"professionalClaims">,
  reviewerId: Id<"countryUsers">,
  message: string,
  now: number,
) {
  await ctx.db.replace("professionalClaims", claim._id, {
    ...omitClaimantResponse(claim),
    status: "needs_more_information",
    requestedInfoMessage: sanitizeClaimMessage(message, "message"),
    requestedInfoAt: now,
    requestedInfoByCountryUserId: reviewerId,
    updatedAt: now,
  });
}

export async function requestMoreCompanyClaimInformation(
  ctx: MutationCtx,
  claim: Doc<"companyClaims">,
  reviewerId: Id<"countryUsers">,
  message: string,
  now: number,
) {
  await ctx.db.replace("companyClaims", claim._id, {
    ...omitClaimantResponse(claim),
    status: "needs_more_information",
    requestedInfoMessage: sanitizeClaimMessage(message, "message"),
    requestedInfoAt: now,
    requestedInfoByCountryUserId: reviewerId,
    updatedAt: now,
  });
}

export async function grantProfessionalOwnerMembership(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  claimant: Doc<"countryUsers">,
) {
  await assertCanHoldProviderMembership(ctx, claimant._id);
  const existing = await findMembership(ctx, professionalId, claimant._id);
  const now = Date.now();
  if (existing !== null) {
    await ctx.db.patch("professionalMembers", existing._id, {
      role: "owner",
      status: "active",
      updatedAt: now,
    });
    return existing._id;
  }

  const rows = await ctx.db
    .query("professionalMembers")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_PROFESSIONAL_MEMBERS);
  if (rows.length >= MAXIMUM_PROFESSIONAL_MEMBERS) {
    claimError(
      "PROFESSIONAL_MEMBER_LIMIT",
      "This Professional has too many retained memberships.",
    );
  }
  return await ctx.db.insert("professionalMembers", {
    professionalId,
    countryUserId: claimant._id,
    role: "owner",
    status: "active",
    updatedAt: now,
  });
}

export async function grantCompanyOwnerMembership(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  claimant: Doc<"countryUsers">,
) {
  await assertCanHoldProviderMembership(ctx, claimant._id);
  const existing = await findCompanyMembership(ctx, companyId, claimant._id);
  const now = Date.now();
  if (existing !== null) {
    await ctx.db.patch("companyMembers", existing._id, {
      role: "owner",
      permissions: undefined,
      customRoleId: undefined,
      status: "active",
      updatedAt: now,
    });
    return existing._id;
  }

  // Removed (archived) memberships do not count toward the limit.
  const rows = (await Promise.all((["active", "suspended"] as const).map((status) => ctx.db
    .query("companyMembers")
    .withIndex("by_company_and_status", (index) => index.eq("companyId", companyId).eq("status", status))
    .take(MAXIMUM_COMPANY_MEMBERS)))).flat();
  if (rows.length >= MAXIMUM_COMPANY_MEMBERS) {
    claimError(
      "COMPANY_MEMBER_LIMIT",
      "This Company has too many retained memberships.",
    );
  }
  return await ctx.db.insert("companyMembers", {
    companyId,
    countryUserId: claimant._id,
    role: "owner",
    status: "active",
    updatedAt: now,
  });
}
