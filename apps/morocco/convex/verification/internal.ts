import { v } from "convex/values";

import { internalQuery } from "../_generated/server";
import { hasPermission } from "../authorization/helpers";
import { requireActiveCountryUser } from "../users/helpers";
import {
  canViewCompanyVerification,
  canViewProfessionalVerification,
  verificationError,
} from "./helpers";

const authorizedDownload = v.object({
  storageId: v.id("_storage"),
  fileName: v.string(),
  contentType: v.string(),
});

export const authorizeProfessionalEvidenceDownload = internalQuery({
  args: { evidenceId: v.id("professionalVerificationEvidence") },
  returns: authorizedDownload,
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const evidence = await ctx.db.get(
      "professionalVerificationEvidence",
      args.evidenceId,
    );
    if (evidence === null) {
      verificationError("VERIFICATION_ACTION_FORBIDDEN", "Evidence not found.");
    }
    const request = await ctx.db.get(
      "professionalVerificationRequests",
      evidence.requestId,
    );
    if (request === null) {
      verificationError("VERIFICATION_ACTION_FORBIDDEN", "Evidence not found.");
    }
    // Reviewers see evidence only once the owner has submitted the request.
    if (
      request.status !== "draft" &&
      (await hasPermission(ctx, countryUser._id, "admin.verification.review"))
    ) {
      return {
        storageId: evidence.storageId,
        fileName: evidence.fileName,
        contentType: evidence.contentType,
      };
    }
    const access = await canViewProfessionalVerification(
      ctx,
      request.professionalId,
    );
    if (!access.isOwner) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "You cannot access this verification evidence.",
      );
    }
    return {
      storageId: evidence.storageId,
      fileName: evidence.fileName,
      contentType: evidence.contentType,
    };
  },
});

export const authorizeCompanyEvidenceDownload = internalQuery({
  args: { evidenceId: v.id("companyVerificationEvidence") },
  returns: authorizedDownload,
  handler: async (ctx, args) => {
    const countryUser = await requireActiveCountryUser(ctx);
    const evidence = await ctx.db.get(
      "companyVerificationEvidence",
      args.evidenceId,
    );
    if (evidence === null) {
      verificationError("VERIFICATION_ACTION_FORBIDDEN", "Evidence not found.");
    }
    const request = await ctx.db.get(
      "companyVerificationRequests",
      evidence.requestId,
    );
    if (request === null) {
      verificationError("VERIFICATION_ACTION_FORBIDDEN", "Evidence not found.");
    }
    // Reviewers see evidence only once the owner has submitted the request.
    if (
      request.status !== "draft" &&
      (await hasPermission(ctx, countryUser._id, "admin.verification.review"))
    ) {
      return {
        storageId: evidence.storageId,
        fileName: evidence.fileName,
        contentType: evidence.contentType,
      };
    }
    const access = await canViewCompanyVerification(ctx, request.companyId);
    if (!access.isOwner) {
      verificationError(
        "VERIFICATION_ACTION_FORBIDDEN",
        "You cannot access this verification evidence.",
      );
    }
    return {
      storageId: evidence.storageId,
      fileName: evidence.fileName,
      contentType: evidence.contentType,
    };
  },
});
