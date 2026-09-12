import { v } from "convex/values";

import { action } from "../_generated/server";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";

const downloadResult = v.object({
  fileName: v.string(),
  contentType: v.string(),
  dataBase64: v.string(),
});

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

export const downloadProfessionalVerificationEvidence = action({
  args: { evidenceId: v.id("professionalVerificationEvidence") },
  returns: downloadResult,
  handler: async (
    ctx,
    args,
  ): Promise<{
    fileName: string;
    contentType: string;
    dataBase64: string;
  }> => {
    const authorized = await ctx.runQuery(
      internal.verification.internal.authorizeProfessionalEvidenceDownload,
      { evidenceId: args.evidenceId },
    );
    const blob = await ctx.storage.get(authorized.storageId as Id<"_storage">);
    if (blob === null) {
      throw new Error("Evidence file is no longer available.");
    }
    const buffer = await blob.arrayBuffer();
    return {
      fileName: authorized.fileName,
      contentType: authorized.contentType,
      dataBase64: bytesToBase64(new Uint8Array(buffer)),
    };
  },
});

export const downloadCompanyVerificationEvidence = action({
  args: { evidenceId: v.id("companyVerificationEvidence") },
  returns: downloadResult,
  handler: async (
    ctx,
    args,
  ): Promise<{
    fileName: string;
    contentType: string;
    dataBase64: string;
  }> => {
    const authorized = await ctx.runQuery(
      internal.verification.internal.authorizeCompanyEvidenceDownload,
      { evidenceId: args.evidenceId },
    );
    const blob = await ctx.storage.get(authorized.storageId as Id<"_storage">);
    if (blob === null) {
      throw new Error("Evidence file is no longer available.");
    }
    const buffer = await blob.arrayBuffer();
    return {
      fileName: authorized.fileName,
      contentType: authorized.contentType,
      dataBase64: bytesToBase64(new Uint8Array(buffer)),
    };
  },
});
