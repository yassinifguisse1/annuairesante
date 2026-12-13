import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { deleteStoredBlob } from "../listingMedia/helpers";

/**
 * Hard delete of a draft listing created by mistake (S7), with every row that
 * belongs to it. One place owns the cascade so new listing-owned tables are
 * added here (for example Professional Invitations).
 *
 * Guardrails, checked before anything is written:
 * - only `draft` listings that were never published (`publishedAt` unset);
 * - no Leads and no public Listing Requests reference the listing. Those are
 *   records of third parties, so such a listing must be archived instead.
 *
 * Call it from a `listingQuality/trackedMutation` mutation: deleting the
 * listing document schedules the quality refresh that removes its name keys
 * and clears duplicate flags on former peers.
 */

const BATCH = 100;

export function listingDeletionError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

/** Deletes rows in batches until the query returns nothing. */
async function drain<T>(
  read: () => Promise<T[]>,
  remove: (row: T) => Promise<void>,
) {
  for (;;) {
    const rows = await read();
    if (rows.length === 0) return;
    for (const row of rows) await remove(row);
  }
}

function assertDeletableDraft(listing: Doc<"professionals"> | Doc<"companies">) {
  if (listing.profileStatus !== "draft") {
    listingDeletionError(
      "LISTING_NOT_DELETABLE",
      "Only a draft listing can be deleted.",
    );
  }
  if (listing.publishedAt !== undefined) {
    listingDeletionError(
      "LISTING_PREVIOUSLY_PUBLISHED",
      "A listing that was published once cannot be deleted. Archive it instead.",
    );
  }
}

/** Deletes a Physical Location created for the listing when nothing else links it. */
async function deleteOrphanLocation(ctx: MutationCtx, locationId: Id<"locations">) {
  const [professionalLink, branch] = await Promise.all([
    ctx.db.query("professionalLocations").withIndex("by_location", (q) => q.eq("locationId", locationId)).first(),
    ctx.db.query("companyBranches").withIndex("by_location", (q) => q.eq("locationId", locationId)).first(),
  ]);
  if (professionalLink === null && branch === null && (await ctx.db.get("locations", locationId)) !== null) {
    await ctx.db.delete("locations", locationId);
  }
}

async function deleteAffiliation(ctx: MutationCtx, affiliationId: Id<"professionalCompanyAffiliations">) {
  await drain(
    () => ctx.db.query("professionalAffiliationBranches")
      .withIndex("by_affiliation_and_branch", (q) => q.eq("affiliationId", affiliationId))
      .take(BATCH),
    (row) => ctx.db.delete("professionalAffiliationBranches", row._id),
  );
  await ctx.db.delete("professionalCompanyAffiliations", affiliationId);
}

export async function deleteDraftProfessionalCascade(ctx: MutationCtx, professional: Doc<"professionals">) {
  assertDeletableDraft(professional);
  const professionalId = professional._id;
  const [lead, request] = await Promise.all([
    ctx.db.query("leads").withIndex("by_professional_visibility_and_created", (q) => q.eq("professionalId", professionalId)).first(),
    ctx.db.query("listingRequests").withIndex("by_professional_and_created", (q) => q.eq("professionalId", professionalId)).first(),
  ]);
  if (lead !== null || request !== null) {
    listingDeletionError(
      "LISTING_HAS_EXTERNAL_RECORDS",
      "This listing has Leads or public requests. Archive it instead.",
    );
  }

  await drain(
    () => ctx.db.query("professionalMembers").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalMembers", row._id),
  );
  await drain(
    () => ctx.db.query("professionalInvitations").withIndex("by_professional_and_email", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalInvitations", row._id),
  );
  await drain(
    () => ctx.db.query("professionalProfessions").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalProfessions", row._id),
  );
  await drain(
    () => ctx.db.query("professionalSpecialties").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalSpecialties", row._id),
  );
  await drain(
    () => ctx.db.query("professionalServices").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalServices", row._id),
  );
  await drain(
    () => ctx.db.query("professionalLanguages").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalLanguages", row._id),
  );
  await drain(
    () => ctx.db.query("professionalLocations").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    async (row) => {
      await ctx.db.delete("professionalLocations", row._id);
      await deleteOrphanLocation(ctx, row.locationId);
    },
  );
  await drain(
    () => ctx.db.query("professionalServiceAreas").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalServiceAreas", row._id),
  );
  await drain(
    () => ctx.db.query("professionalContactMethods").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalContactMethods", row._id),
  );
  await drain(
    () => ctx.db.query("professionalCompanyAffiliations").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => deleteAffiliation(ctx, row._id),
  );
  // Claims need a published target, so a never-published draft has none; any
  // left from bad data would point at a missing listing.
  await drain(
    () => ctx.db.query("professionalClaims").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalClaims", row._id),
  );
  await drain(
    () => ctx.db.query("professionalVerificationRequests").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    async (request) => {
      await drain(
        () => ctx.db.query("professionalVerificationEvidence").withIndex("by_request", (q) => q.eq("requestId", request._id)).take(BATCH),
        async (evidence) => {
          await ctx.db.delete("professionalVerificationEvidence", evidence._id);
          await ctx.storage.delete(evidence.storageId);
        },
      );
      await ctx.db.delete("professionalVerificationRequests", request._id);
    },
  );
  await drain(
    () => ctx.db.query("professionalVerificationEvents").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalVerificationEvents", row._id),
  );
  await drain(
    () => ctx.db.query("professionalStatusEvents").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("professionalStatusEvents", row._id),
  );
  await drain(
    () => ctx.db.query("listingQualityIssues").withIndex("by_professional", (q) => q.eq("professionalId", professionalId)).take(BATCH),
    (row) => ctx.db.delete("listingQualityIssues", row._id),
  );
  await ctx.db.delete("professionals", professionalId);
}

export async function deleteDraftCompanyCascade(ctx: MutationCtx, company: Doc<"companies">) {
  assertDeletableDraft(company);
  const companyId = company._id;
  const [lead, request] = await Promise.all([
    ctx.db.query("leads").withIndex("by_company_visibility_and_created", (q) => q.eq("companyId", companyId)).first(),
    ctx.db.query("listingRequests").withIndex("by_company_and_created", (q) => q.eq("companyId", companyId)).first(),
  ]);
  if (lead !== null || request !== null) {
    listingDeletionError(
      "LISTING_HAS_EXTERNAL_RECORDS",
      "This listing has Leads or public requests. Archive it instead.",
    );
  }

  await drain(
    () => ctx.db.query("companyMembers").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyMembers", row._id),
  );
  await drain(
    () => ctx.db.query("companyInvitations").withIndex("by_company_and_email", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyInvitations", row._id),
  );
  await drain(
    () => ctx.db.query("companyCustomRoles").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyCustomRoles", row._id),
  );
  await drain(
    () => ctx.db.query("companyCategoryLinks").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyCategoryLinks", row._id),
  );
  await drain(
    () => ctx.db.query("companyServices").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyServices", row._id),
  );
  await drain(
    () => ctx.db.query("companyEquipmentImages").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    async (image) => {
      await ctx.db.delete("companyEquipmentImages", image._id);
      await deleteStoredBlob(ctx, image.storageId);
    },
  );
  await drain(
    () => ctx.db.query("companyEquipment").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyEquipment", row._id),
  );
  // Affiliations first: their branch links point at this Company's branches.
  await drain(
    () => ctx.db.query("professionalCompanyAffiliations").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => deleteAffiliation(ctx, row._id),
  );
  await drain(
    () => ctx.db.query("companyBranches").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    async (branch) => {
      await drain(
        () => ctx.db.query("branchContactMethods").withIndex("by_branch", (q) => q.eq("branchId", branch._id)).take(BATCH),
        (row) => ctx.db.delete("branchContactMethods", row._id),
      );
      await drain(
        () => ctx.db.query("professionalAffiliationBranches").withIndex("by_branch_and_status", (q) => q.eq("branchId", branch._id)).take(BATCH),
        (row) => ctx.db.delete("professionalAffiliationBranches", row._id),
      );
      await ctx.db.delete("companyBranches", branch._id);
      await deleteOrphanLocation(ctx, branch.locationId);
    },
  );
  await drain(
    () => ctx.db.query("companyServiceAreas").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyServiceAreas", row._id),
  );
  await drain(
    () => ctx.db.query("companyContactMethods").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyContactMethods", row._id),
  );
  await drain(
    () => ctx.db.query("companyClaims").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyClaims", row._id),
  );
  await drain(
    () => ctx.db.query("companyVerificationRequests").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    async (request) => {
      await drain(
        () => ctx.db.query("companyVerificationEvidence").withIndex("by_request", (q) => q.eq("requestId", request._id)).take(BATCH),
        async (evidence) => {
          await ctx.db.delete("companyVerificationEvidence", evidence._id);
          await ctx.storage.delete(evidence.storageId);
        },
      );
      await ctx.db.delete("companyVerificationRequests", request._id);
    },
  );
  await drain(
    () => ctx.db.query("companyVerificationEvents").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyVerificationEvents", row._id),
  );
  await drain(
    () => ctx.db.query("companyStatusEvents").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("companyStatusEvents", row._id),
  );
  await drain(
    () => ctx.db.query("listingQualityIssues").withIndex("by_company", (q) => q.eq("companyId", companyId)).take(BATCH),
    (row) => ctx.db.delete("listingQualityIssues", row._id),
  );
  await ctx.db.delete("companies", companyId);
}
