import { v } from "convex/values";

import { internal } from "../_generated/api";
import { action } from "../_generated/server";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

/** Streams a request attachment to an authorized reviewer without a public storage URL. */
export const downloadListingRequestAttachment = action({
  args: { requestId: v.id("listingRequests") },
  returns: v.object({ fileName: v.string(), contentType: v.string(), dataBase64: v.string() }),
  handler: async (ctx, args): Promise<{ fileName: string; contentType: string; dataBase64: string }> => {
    const authorized = await ctx.runQuery(
      internal.listingRequests.queries.authorizeListingRequestAttachmentDownload,
      { requestId: args.requestId },
    );
    const blob = await ctx.storage.get(authorized.storageId);
    if (blob === null) throw new Error("Attachment is no longer available.");
    return {
      fileName: authorized.fileName,
      contentType: authorized.contentType,
      dataBase64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())),
    };
  },
});
