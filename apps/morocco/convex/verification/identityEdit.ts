import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { IdentityEditField } from "./validators";

/**
 * Verification-sensitive identity edits (B4).
 *
 * A Verification Status is an administrator's judgement about the listing as
 * it was reviewed. Some fields carry that judgement, so changing them lowers
 * the status in the same transaction and records an `identity_edit`
 * verification event with the acting account:
 *
 * - Display name: identity verification checks the identity document against
 *   the listing's public name, and the type-specific level builds on it. A new
 *   name is no longer covered by either, so every verified level drops to
 *   `unverified`.
 * - Primary Profession (Professional) / primary Company Category (Company):
 *   the type-specific level (`professional_verified` / `company_verified`)
 *   attests the practice or activity, not the identity. It drops to
 *   `identity_verified`; an `identity_verified` listing keeps its level.
 *
 * The rule applies to every actor, administrators included: the badge then
 * always means "these exact identity facts were reviewed". An administrator
 * correcting a name can re-approve through a new Verification Request.
 * Other edits (narratives, services, contacts, places…) never change it.
 */

const PROFESSIONAL_RELATION_LIMIT = 50;

const identityEditReasons: Record<IdentityEditField, string> = {
  display_name: "The public display name changed after verification.",
  primary_profession: "The primary Profession changed after verification.",
  primary_category: "The primary Company Category changed after verification.",
};

type ProfessionalVerificationStatus = Doc<"professionals">["verificationStatus"];
type CompanyVerificationStatus = Doc<"companies">["verificationStatus"];

export function professionalStatusAfterIdentityEdit(
  status: ProfessionalVerificationStatus,
  field: "display_name" | "primary_profession",
): ProfessionalVerificationStatus {
  if (status === "unverified") return status;
  if (field === "display_name") return "unverified";
  return status === "professional_verified" ? "identity_verified" : status;
}

export function companyStatusAfterIdentityEdit(
  status: CompanyVerificationStatus,
  field: "display_name" | "primary_category",
): CompanyVerificationStatus {
  if (status === "unverified") return status;
  if (field === "display_name") return "unverified";
  return status === "company_verified" ? "identity_verified" : status;
}

export async function findPrimaryProfessionId(
  ctx: QueryCtx | MutationCtx,
  professionalId: Id<"professionals">,
): Promise<Id<"professions"> | null> {
  const rows = await ctx.db
    .query("professionalProfessions")
    .withIndex("by_professional_and_status", (index) =>
      index.eq("professionalId", professionalId).eq("status", "active"),
    )
    .take(PROFESSIONAL_RELATION_LIMIT);
  return rows.find((row) => row.isPrimary)?.professionId ?? null;
}

export async function findPrimaryCompanyCategoryId(
  ctx: QueryCtx | MutationCtx,
  companyId: Id<"companies">,
): Promise<Id<"companyCategories"> | null> {
  const row = await ctx.db
    .query("companyCategoryLinks")
    .withIndex("by_company_status_and_primary", (index) =>
      index.eq("companyId", companyId).eq("status", "active").eq("isPrimary", true),
    )
    .first();
  return row?.companyCategoryId ?? null;
}

/**
 * Lowers a Professional's Verification Status after a sensitive edit and
 * records the event. No-op when the status is already below the target.
 * Events stay bounded: each one consumes a verified level that only an
 * approved (capped) Verification Request can grant again.
 */
export async function lowerProfessionalVerificationForIdentityEdit(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  actorCountryUserId: Id<"countryUsers">,
  field: "display_name" | "primary_profession",
) {
  const professional = await ctx.db.get("professionals", professionalId);
  if (professional === null) return null;
  const previousStatus = professional.verificationStatus;
  const newStatus = professionalStatusAfterIdentityEdit(previousStatus, field);
  if (previousStatus === "unverified" || newStatus === previousStatus) return null;
  if (newStatus === "professional_verified") return null;
  const now = Math.max(Date.now(), professional.updatedAt + 1);
  await ctx.db.patch("professionals", professional._id, {
    verificationStatus: newStatus,
    updatedAt: now,
  });
  await ctx.db.insert("professionalVerificationEvents", {
    professionalId: professional._id,
    eventType: "identity_edit",
    previousStatus,
    newStatus,
    actorCountryUserId,
    reason: identityEditReasons[field],
    changedField: field,
    createdAt: now,
  });
  return { previousStatus, verificationStatus: newStatus };
}

export async function lowerCompanyVerificationForIdentityEdit(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  actorCountryUserId: Id<"countryUsers">,
  field: "display_name" | "primary_category",
) {
  const company = await ctx.db.get("companies", companyId);
  if (company === null) return null;
  const previousStatus = company.verificationStatus;
  const newStatus = companyStatusAfterIdentityEdit(previousStatus, field);
  if (previousStatus === "unverified" || newStatus === previousStatus) return null;
  if (newStatus === "company_verified") return null;
  const now = Math.max(Date.now(), company.updatedAt + 1);
  await ctx.db.patch("companies", company._id, {
    verificationStatus: newStatus,
    updatedAt: now,
  });
  await ctx.db.insert("companyVerificationEvents", {
    companyId: company._id,
    eventType: "identity_edit",
    previousStatus,
    newStatus,
    actorCountryUserId,
    reason: identityEditReasons[field],
    changedField: field,
    createdAt: now,
  });
  return { previousStatus, verificationStatus: newStatus };
}

/**
 * Runs a relation write and lowers the Professional's verification when the
 * primary Profession is different afterwards (set, switched, or removed).
 */
export async function withPrimaryProfessionGuard<T>(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  actorCountryUserId: Id<"countryUsers">,
  write: () => Promise<T>,
): Promise<T> {
  const before = await findPrimaryProfessionId(ctx, professionalId);
  const result = await write();
  const after = await findPrimaryProfessionId(ctx, professionalId);
  if (before !== after) {
    await lowerProfessionalVerificationForIdentityEdit(
      ctx,
      professionalId,
      actorCountryUserId,
      "primary_profession",
    );
  }
  return result;
}

export async function withPrimaryCompanyCategoryGuard<T>(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  actorCountryUserId: Id<"countryUsers">,
  write: () => Promise<T>,
): Promise<T> {
  const before = await findPrimaryCompanyCategoryId(ctx, companyId);
  const result = await write();
  const after = await findPrimaryCompanyCategoryId(ctx, companyId);
  if (before !== after) {
    await lowerCompanyVerificationForIdentityEdit(
      ctx,
      companyId,
      actorCountryUserId,
      "primary_category",
    );
  }
  return result;
}
