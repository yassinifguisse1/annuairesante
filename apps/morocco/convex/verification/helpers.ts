import { ConvexError } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requirePermission } from "../authorization/helpers";
import {
  requireCompanyOwner,
  findActingCompanyMembership,
} from "../companies/helpers";
import {
  findActingMembership,
  requireProfessionalOwner,
} from "../professionals/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import type {
  CompanyVerificationLevel,
  ProfessionalVerificationLevel,
  VerificationRequestStatus,
} from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

export const MAXIMUM_VERIFICATION_STATEMENT_LENGTH = 2_000;
export const MAXIMUM_VERIFICATION_MESSAGE_LENGTH = 2_000;
export const MAXIMUM_EVIDENCE_FILE_NAME_LENGTH = 180;
export const MAXIMUM_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const MAXIMUM_EVIDENCE_FILES_PER_REQUEST = 6;
export const MAXIMUM_REQUESTS_PER_TARGET = 40;
export const MAXIMUM_VERIFICATION_EVENTS_PER_TARGET = 80;
export const MAXIMUM_ADMIN_REVOCATION_EVENTS = 8;
export const ALLOWED_EVIDENCE_CONTENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export function verificationError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export function isOpenVerificationStatus(
  status: VerificationRequestStatus,
): status is "draft" | "pending_review" | "needs_more_information" {
  return (
    status === "draft" ||
    status === "pending_review" ||
    status === "needs_more_information"
  );
}

export function isMutableEvidenceStatus(
  status: VerificationRequestStatus,
): status is "draft" | "needs_more_information" {
  return status === "draft" || status === "needs_more_information";
}

export async function requireVerificationReviewer(ctx: DatabaseCtx) {
  return await requirePermission(ctx, "admin.verification.review");
}

function sanitizeText(
  value: string,
  field: string,
  minimumLength: number,
  maximumLength: number,
): string {
  const text = value.trim();
  if (
    text.length < minimumLength ||
    text.length > maximumLength ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(text)
  ) {
    verificationError(
      "INVALID_VERIFICATION_TEXT",
      `${field} must contain between ${minimumLength} and ${maximumLength} valid characters.`,
    );
  }
  return text;
}

export function sanitizeVerificationStatement(value: string): string {
  return sanitizeText(
    value,
    "applicantStatement",
    20,
    MAXIMUM_VERIFICATION_STATEMENT_LENGTH,
  );
}

export function sanitizeVerificationMessage(value: string, field: string): string {
  return sanitizeText(value, field, 5, MAXIMUM_VERIFICATION_MESSAGE_LENGTH);
}

export function sanitizeVerificationResponse(value: string): string {
  return sanitizeText(value, "applicantResponse", 1, MAXIMUM_VERIFICATION_MESSAGE_LENGTH);
}

export function sanitizeEvidenceFileName(value: string): string {
  const base = value.replaceAll(/[/\\]/g, "").trim();
  const name = base.replaceAll(/[\u0000-\u001F\u007F]/gu, "");
  if (name.length < 1 || name.length > MAXIMUM_EVIDENCE_FILE_NAME_LENGTH) {
    verificationError(
      "INVALID_EVIDENCE_FILE",
      `fileName must contain between 1 and ${MAXIMUM_EVIDENCE_FILE_NAME_LENGTH} valid characters.`,
    );
  }
  return name;
}

export function assertAllowedEvidenceContentType(contentType: string): string {
  if (
    !ALLOWED_EVIDENCE_CONTENT_TYPES.includes(
      contentType as (typeof ALLOWED_EVIDENCE_CONTENT_TYPES)[number],
    )
  ) {
    verificationError(
      "INVALID_EVIDENCE_FILE",
      "Only PDF, JPEG, PNG, or WebP evidence files are accepted.",
    );
  }
  return contentType;
}

export function professionalStatusRank(
  status: Doc<"professionals">["verificationStatus"],
): number {
  if (status === "professional_verified") return 2;
  if (status === "identity_verified") return 1;
  return 0;
}

export function companyStatusRank(
  status: Doc<"companies">["verificationStatus"],
): number {
  if (status === "company_verified") return 2;
  if (status === "identity_verified") return 1;
  return 0;
}

export function professionalLevelRank(
  level: ProfessionalVerificationLevel,
): number {
  return level === "professional" ? 2 : 1;
}

export function companyLevelRank(level: CompanyVerificationLevel): number {
  return level === "company" ? 2 : 1;
}

export function professionalStatusForLevel(
  level: ProfessionalVerificationLevel,
): Doc<"professionals">["verificationStatus"] {
  return level === "professional" ? "professional_verified" : "identity_verified";
}

export function companyStatusForLevel(
  level: CompanyVerificationLevel,
): Doc<"companies">["verificationStatus"] {
  return level === "company" ? "company_verified" : "identity_verified";
}

export function nextProfessionalVerificationStatus(
  current: Doc<"professionals">["verificationStatus"],
  level: ProfessionalVerificationLevel,
): Doc<"professionals">["verificationStatus"] {
  const requested = professionalStatusForLevel(level);
  return professionalStatusRank(requested) > professionalStatusRank(current)
    ? requested
    : current;
}

export function nextCompanyVerificationStatus(
  current: Doc<"companies">["verificationStatus"],
  level: CompanyVerificationLevel,
): Doc<"companies">["verificationStatus"] {
  const requested = companyStatusForLevel(level);
  return companyStatusRank(requested) > companyStatusRank(current)
    ? requested
    : current;
}

export async function requireProfessionalVerificationOwner(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const professional = await ctx.db.get("professionals", professionalId);
  if (professional === null) {
    verificationError("VERIFICATION_TARGET_NOT_FOUND", "Professional not found.");
  }
  if (professional.profileStatus === "archived") {
    verificationError(
      "VERIFICATION_TARGET_UNAVAILABLE",
      "An archived Professional cannot be verified.",
    );
  }
  const { countryUser } = await requireProfessionalOwner(ctx, professionalId);
  return { professional, countryUser };
}

export async function requireCompanyVerificationOwner(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const company = await ctx.db.get("companies", companyId);
  if (company === null) {
    verificationError("VERIFICATION_TARGET_NOT_FOUND", "Company not found.");
  }
  if (company.profileStatus === "archived") {
    verificationError(
      "VERIFICATION_TARGET_UNAVAILABLE",
      "An archived Company cannot be verified.",
    );
  }
  const { countryUser } = await requireCompanyOwner(ctx, companyId);
  return { company, countryUser };
}

export async function canViewProfessionalVerification(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findActingMembership(ctx, professionalId, countryUser._id);
  if (membership !== null && membership.status === "active") {
    return { countryUser, membership, isOwner: membership.role === "owner" };
  }
  verificationError(
    "VERIFICATION_ACTION_FORBIDDEN",
    "An active Professional membership is required.",
  );
}

export async function canViewCompanyVerification(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const countryUser = await requireActiveCountryUser(ctx);
  const membership = await findActingCompanyMembership(ctx, companyId, countryUser._id);
  if (membership !== null && membership.status === "active") {
    return { countryUser, membership, isOwner: membership.role === "owner" };
  }
  verificationError(
    "VERIFICATION_ACTION_FORBIDDEN",
    "An active Company membership is required.",
  );
}

export async function findOpenProfessionalVerificationRequest(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const [drafts, pending, needsInformation] = await Promise.all([
    ctx.db
      .query("professionalVerificationRequests")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professionalId).eq("status", "draft"),
      )
      .take(2),
    ctx.db
      .query("professionalVerificationRequests")
      .withIndex("by_professional_and_status", (index) =>
        index.eq("professionalId", professionalId).eq("status", "pending_review"),
      )
      .take(2),
    ctx.db
      .query("professionalVerificationRequests")
      .withIndex("by_professional_and_status", (index) =>
        index
          .eq("professionalId", professionalId)
          .eq("status", "needs_more_information"),
      )
      .take(2),
  ]);
  const rows = [...drafts, ...pending, ...needsInformation];
  if (rows.length > 1) {
    verificationError(
      "VERIFICATION_REQUEST_LIMIT",
      "This Professional already has an open verification request.",
    );
  }
  return rows[0] ?? null;
}

export async function findOpenCompanyVerificationRequest(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const [drafts, pending, needsInformation] = await Promise.all([
    ctx.db
      .query("companyVerificationRequests")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", companyId).eq("status", "draft"),
      )
      .take(2),
    ctx.db
      .query("companyVerificationRequests")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", companyId).eq("status", "pending_review"),
      )
      .take(2),
    ctx.db
      .query("companyVerificationRequests")
      .withIndex("by_company_and_status", (index) =>
        index.eq("companyId", companyId).eq("status", "needs_more_information"),
      )
      .take(2),
  ]);
  const rows = [...drafts, ...pending, ...needsInformation];
  if (rows.length > 1) {
    verificationError(
      "VERIFICATION_REQUEST_LIMIT",
      "This Company already has an open verification request.",
    );
  }
  return rows[0] ?? null;
}

export async function listProfessionalVerificationRequests(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const rows = await ctx.db
    .query("professionalVerificationRequests")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_REQUESTS_PER_TARGET + 1);
  if (rows.length > MAXIMUM_REQUESTS_PER_TARGET) {
    verificationError(
      "VERIFICATION_REQUEST_LIMIT",
      "This Professional has too many retained verification requests.",
    );
  }
  return rows;
}

export async function listCompanyVerificationRequests(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const rows = await ctx.db
    .query("companyVerificationRequests")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_REQUESTS_PER_TARGET + 1);
  if (rows.length > MAXIMUM_REQUESTS_PER_TARGET) {
    verificationError(
      "VERIFICATION_REQUEST_LIMIT",
      "This Company has too many retained verification requests.",
    );
  }
  return rows;
}

export async function listProfessionalEvidence(
  ctx: DatabaseCtx,
  requestId: Id<"professionalVerificationRequests">,
) {
  const rows = await ctx.db
    .query("professionalVerificationEvidence")
    .withIndex("by_request", (index) => index.eq("requestId", requestId))
    .take(MAXIMUM_EVIDENCE_FILES_PER_REQUEST + 1);
  if (rows.length > MAXIMUM_EVIDENCE_FILES_PER_REQUEST) {
    verificationError(
      "VERIFICATION_EVIDENCE_LIMIT",
      "This request has too many evidence files.",
    );
  }
  return rows;
}

export async function listCompanyEvidence(
  ctx: DatabaseCtx,
  requestId: Id<"companyVerificationRequests">,
) {
  const rows = await ctx.db
    .query("companyVerificationEvidence")
    .withIndex("by_request", (index) => index.eq("requestId", requestId))
    .take(MAXIMUM_EVIDENCE_FILES_PER_REQUEST + 1);
  if (rows.length > MAXIMUM_EVIDENCE_FILES_PER_REQUEST) {
    verificationError(
      "VERIFICATION_EVIDENCE_LIMIT",
      "This request has too many evidence files.",
    );
  }
  return rows;
}

export async function assertStorageIdUnused(
  ctx: DatabaseCtx,
  storageId: Id<"_storage">,
) {
  const [professionalHit, companyHit, equipmentImageHit] = await Promise.all([
    ctx.db
      .query("professionalVerificationEvidence")
      .withIndex("by_storage", (index) => index.eq("storageId", storageId))
      .unique(),
    ctx.db
      .query("companyVerificationEvidence")
      .withIndex("by_storage", (index) => index.eq("storageId", storageId))
      .unique(),
    ctx.db
      .query("companyEquipmentImages")
      .withIndex("by_storage", (index) => index.eq("storageId", storageId))
      .first(),
  ]);
  if (professionalHit !== null || companyHit !== null) {
    verificationError(
      "INVALID_EVIDENCE_FILE",
      "This file is already attached to a verification request.",
    );
  }
  if (equipmentImageHit !== null) {
    verificationError("INVALID_EVIDENCE_FILE", "This file is already an equipment photo.");
  }
}

export const MAXIMUM_UPLOAD_GRANTS_PER_HOUR = 30;
export const UPLOAD_GRANT_WINDOW_MS = 60 * 60 * 1000;
export const UPLOAD_GRANT_CLOCK_SKEW_MS = 60 * 1000;
export const UNATTACHED_UPLOAD_RETENTION_MS = 2 * 60 * 60 * 1000;
export const UPLOAD_GRANT_RETENTION_MS = 24 * 60 * 60 * 1000;

export type VerificationUploadTarget = Doc<"verificationUploadGrants">["target"];

/** Records a verification upload grant, refusing callers over the hourly limit. */
export async function recordVerificationUploadGrant(
  ctx: MutationCtx,
  countryUserId: Id<"countryUsers">,
  target: VerificationUploadTarget,
) {
  const now = Date.now();
  const recent = await ctx.db
    .query("verificationUploadGrants")
    .withIndex("by_user_and_created", (index) =>
      index
        .eq("countryUserId", countryUserId)
        .gt("createdAt", now - UPLOAD_GRANT_WINDOW_MS),
    )
    .take(MAXIMUM_UPLOAD_GRANTS_PER_HOUR);
  if (recent.length >= MAXIMUM_UPLOAD_GRANTS_PER_HOUR) {
    verificationError(
      "VERIFICATION_UPLOAD_RATE_LIMITED",
      "Too many evidence uploads. Try again later.",
    );
  }
  await ctx.db.insert("verificationUploadGrants", {
    countryUserId,
    target,
    createdAt: now,
  });
}

/**
 * Checks an uploaded blob before any request or ownership work: it must be
 * unattached, exist, and have been uploaded through an unused grant the
 * caller minted for this request. Never deletes the blob; rejected uploads
 * are removed later by the scheduled sweep.
 */
export async function claimVerificationUpload(
  ctx: MutationCtx,
  storageId: Id<"_storage">,
  target: VerificationUploadTarget,
) {
  await assertStorageIdUnused(ctx, storageId);
  const countryUser = await requireActiveCountryUser(ctx);
  const blob = await ctx.db.system.get(storageId);
  if (blob === null) {
    verificationError("INVALID_EVIDENCE_FILE", "Uploaded file was not found.");
  }
  const grants = await ctx.db
    .query("verificationUploadGrants")
    .withIndex("by_user_and_created", (index) =>
      index
        .eq("countryUserId", countryUser._id)
        .gte("createdAt", blob._creationTime - UPLOAD_GRANT_WINDOW_MS)
        .lte("createdAt", blob._creationTime + UPLOAD_GRANT_CLOCK_SKEW_MS),
    )
    .take(MAXIMUM_UPLOAD_GRANTS_PER_HOUR * 2);
  const grant = grants.find(
    (row) =>
      row.consumedStorageId === undefined &&
      row.target.kind === target.kind &&
      row.target.requestId === target.requestId,
  );
  if (grant === undefined) {
    verificationError(
      "INVALID_EVIDENCE_FILE",
      "This file was not uploaded for this verification request.",
    );
  }
  return { grant, blob };
}

export function readStorageMetadata(
  blob: { size: number; contentType?: string },
  claimedContentType: string,
) {
  if (blob.size > MAXIMUM_EVIDENCE_BYTES) {
    verificationError(
      "INVALID_EVIDENCE_FILE",
      `Evidence files must be at most ${MAXIMUM_EVIDENCE_BYTES} bytes.`,
    );
  }
  const storedType = blob.contentType ?? "";
  const contentType = storedType.length > 0 ? storedType : claimedContentType;
  assertAllowedEvidenceContentType(claimedContentType);
  assertAllowedEvidenceContentType(contentType);
  if (storedType.length > 0 && storedType !== claimedContentType) {
    verificationError(
      "INVALID_EVIDENCE_FILE",
      "The uploaded file type does not match the declared type.",
    );
  }
  return { contentType, byteSize: blob.size };
}

function omitApplicantResponse<
  T extends
    | Doc<"professionalVerificationRequests">
    | Doc<"companyVerificationRequests">,
>(request: T) {
  return Object.fromEntries(
    Object.entries(request).filter(
      ([key]) =>
        key !== "_id" &&
        key !== "_creationTime" &&
        key !== "applicantResponse" &&
        key !== "applicantRespondedAt",
    ),
  ) as Omit<
    T,
    "_id" | "_creationTime" | "applicantResponse" | "applicantRespondedAt"
  >;
}

export async function requestMoreProfessionalVerificationInformation(
  ctx: MutationCtx,
  request: Doc<"professionalVerificationRequests">,
  reviewerId: Id<"countryUsers">,
  message: string,
  now: number,
) {
  await ctx.db.replace("professionalVerificationRequests", request._id, {
    ...omitApplicantResponse(request),
    status: "needs_more_information",
    requestedInfoMessage: sanitizeVerificationMessage(message, "message"),
    requestedInfoAt: now,
    requestedInfoByCountryUserId: reviewerId,
    updatedAt: now,
  });
}

export async function requestMoreCompanyVerificationInformation(
  ctx: MutationCtx,
  request: Doc<"companyVerificationRequests">,
  reviewerId: Id<"countryUsers">,
  message: string,
  now: number,
) {
  await ctx.db.replace("companyVerificationRequests", request._id, {
    ...omitApplicantResponse(request),
    status: "needs_more_information",
    requestedInfoMessage: sanitizeVerificationMessage(message, "message"),
    requestedInfoAt: now,
    requestedInfoByCountryUserId: reviewerId,
    updatedAt: now,
  });
}

export function requiredEvidenceKindForProfessionalLevel(
  level: ProfessionalVerificationLevel,
) {
  return level === "professional" ? "professional_license" : "identity_document";
}

export function requiredEvidenceKindForCompanyLevel(
  level: CompanyVerificationLevel,
) {
  return level === "company" ? "company_registration" : "identity_document";
}

export function assertProfessionalVerificationRevocable(
  status: Doc<"professionals">["verificationStatus"],
): asserts status is "identity_verified" | "professional_verified" {
  if (status === "unverified") {
    verificationError(
      "INVALID_VERIFICATION_STATUS_TRANSITION",
      "An unverified Professional cannot be revoked.",
    );
  }
}

export function assertCompanyVerificationRevocable(
  status: Doc<"companies">["verificationStatus"],
): asserts status is "identity_verified" | "company_verified" {
  if (status === "unverified") {
    verificationError(
      "INVALID_VERIFICATION_STATUS_TRANSITION",
      "An unverified Company cannot be revoked.",
    );
  }
}

async function assertProfessionalEventCapacity(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
) {
  const rows = await ctx.db
    .query("professionalVerificationEvents")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .take(MAXIMUM_VERIFICATION_EVENTS_PER_TARGET + 1);
  if (rows.length >= MAXIMUM_VERIFICATION_EVENTS_PER_TARGET) {
    verificationError(
      "VERIFICATION_REQUEST_LIMIT",
      "This Professional has too many retained verification events.",
    );
  }
}

async function assertCompanyEventCapacity(
  ctx: MutationCtx,
  companyId: Id<"companies">,
) {
  const rows = await ctx.db
    .query("companyVerificationEvents")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .take(MAXIMUM_VERIFICATION_EVENTS_PER_TARGET + 1);
  if (rows.length >= MAXIMUM_VERIFICATION_EVENTS_PER_TARGET) {
    verificationError(
      "VERIFICATION_REQUEST_LIMIT",
      "This Company has too many retained verification events.",
    );
  }
}

export async function revokeProfessionalListingVerification(
  ctx: MutationCtx,
  professionalId: Id<"professionals">,
  actorCountryUserId: Id<"countryUsers">,
  reason: string,
) {
  const professional = await ctx.db.get("professionals", professionalId);
  if (professional === null) {
    verificationError("VERIFICATION_TARGET_NOT_FOUND", "Professional not found.");
  }
  assertProfessionalVerificationRevocable(professional.verificationStatus);
  const sanitizedReason = sanitizeVerificationMessage(reason, "reason");
  await assertProfessionalEventCapacity(ctx, professional._id);

  const now = Date.now();
  await ctx.db.patch("professionals", professional._id, { updatedAt: now });
  const locked = await ctx.db.get("professionals", professional._id);
  if (locked === null) {
    verificationError("VERIFICATION_TARGET_NOT_FOUND", "Professional not found.");
  }
  assertProfessionalVerificationRevocable(locked.verificationStatus);
  const previousStatus = locked.verificationStatus;

  await ctx.db.patch("professionals", locked._id, {
    verificationStatus: "unverified",
    updatedAt: now,
  });
  await ctx.db.insert("professionalVerificationEvents", {
    professionalId: locked._id,
    eventType: "revocation",
    previousStatus,
    newStatus: "unverified",
    actorCountryUserId,
    reason: sanitizedReason,
    createdAt: now,
  });
  return { previousStatus, verificationStatus: "unverified" as const };
}

export async function revokeCompanyListingVerification(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  actorCountryUserId: Id<"countryUsers">,
  reason: string,
) {
  const company = await ctx.db.get("companies", companyId);
  if (company === null) {
    verificationError("VERIFICATION_TARGET_NOT_FOUND", "Company not found.");
  }
  assertCompanyVerificationRevocable(company.verificationStatus);
  const sanitizedReason = sanitizeVerificationMessage(reason, "reason");
  await assertCompanyEventCapacity(ctx, company._id);

  const now = Date.now();
  await ctx.db.patch("companies", company._id, { updatedAt: now });
  const locked = await ctx.db.get("companies", company._id);
  if (locked === null) {
    verificationError("VERIFICATION_TARGET_NOT_FOUND", "Company not found.");
  }
  assertCompanyVerificationRevocable(locked.verificationStatus);
  const previousStatus = locked.verificationStatus;

  await ctx.db.patch("companies", locked._id, {
    verificationStatus: "unverified",
    updatedAt: now,
  });
  await ctx.db.insert("companyVerificationEvents", {
    companyId: locked._id,
    eventType: "revocation",
    previousStatus,
    newStatus: "unverified",
    actorCountryUserId,
    reason: sanitizedReason,
    createdAt: now,
  });
  return { previousStatus, verificationStatus: "unverified" as const };
}

async function presentRevocationEvent<
  TStatus extends
    | "identity_verified"
    | "professional_verified"
    | "company_verified",
>(
  ctx: DatabaseCtx,
  row: {
    previousStatus: TStatus;
    newStatus: "unverified" | "identity_verified";
    reason: string;
    createdAt: number;
    actorCountryUserId: Id<"countryUsers">;
  },
) {
  const actor = await ctx.db.get("countryUsers", row.actorCountryUserId);
  return {
    previousStatus: row.previousStatus,
    newStatus: row.newStatus,
    reason: row.reason,
    createdAt: row.createdAt,
    ...(actor === null || actor.displayName.length === 0
      ? {}
      : { actorDisplayName: actor.displayName }),
  };
}

export async function listProfessionalRevocationEvents(
  ctx: DatabaseCtx,
  professionalId: Id<"professionals">,
) {
  const rows = await ctx.db
    .query("professionalVerificationEvents")
    .withIndex("by_professional", (index) =>
      index.eq("professionalId", professionalId),
    )
    .order("desc")
    .take(MAXIMUM_ADMIN_REVOCATION_EVENTS);
  return await Promise.all(
    rows.map((row) => presentRevocationEvent(ctx, row)),
  );
}

export async function listCompanyRevocationEvents(
  ctx: DatabaseCtx,
  companyId: Id<"companies">,
) {
  const rows = await ctx.db
    .query("companyVerificationEvents")
    .withIndex("by_company", (index) => index.eq("companyId", companyId))
    .order("desc")
    .take(MAXIMUM_ADMIN_REVOCATION_EVENTS);
  return await Promise.all(
    rows.map((row) => presentRevocationEvent(ctx, row)),
  );
}

export function presentEvidence<
  TId extends
    | Id<"professionalVerificationEvidence">
    | Id<"companyVerificationEvidence">,
  TKind extends string,
>(row: {
  _id: TId;
  kind: TKind;
  fileName: string;
  contentType: string;
  byteSize: number;
  uploadedAt: number;
}) {
  return {
    evidenceId: row._id,
    kind: row.kind,
    fileName: row.fileName,
    contentType: row.contentType,
    byteSize: row.byteSize,
    uploadedAt: row.uploadedAt,
  };
}
