import { ConvexError } from "convex/values";

import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requireCompanyManageAccess } from "../companies/helpers";
import { requireProfessionalManageAccess } from "../professionals/helpers";
import type { ProfileImageTarget, PublicProfileImage, StoredProfileImage } from "./validators";

type DatabaseCtx = QueryCtx | MutationCtx;

/** Upload URLs one account may mint per hour for profile images. */
export const MAXIMUM_PROFILE_IMAGE_GRANTS_PER_HOUR = 20;
export const PROFILE_IMAGE_GRANT_WINDOW_MS = 60 * 60 * 1000;
export const PROFILE_IMAGE_GRANT_CLOCK_SKEW_MS = 60 * 1000;

export function listingMediaError(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export function targetListingRef(target: ProfileImageTarget) {
  return target.kind === "professional"
    ? { kind: "professional" as const, id: target.professionalId }
    : { kind: "company" as const, id: target.companyId };
}

export function sameTarget(a: ProfileImageTarget, b: ProfileImageTarget) {
  return a.kind === "professional"
    ? b.kind === "professional" && a.professionalId === b.professionalId
    : b.kind === "company" && a.companyId === b.companyId;
}

/**
 * Owners and managers of the listing, or administrators with
 * `professionals.manage` / `companies.manage`. Archived listings are read-only.
 */
export async function requireProfileImageAccess(ctx: DatabaseCtx, target: ProfileImageTarget) {
  if (target.kind === "professional") {
    const access = await requireProfessionalManageAccess(ctx, target.professionalId);
    const listing = (await ctx.db.get("professionals", target.professionalId))!;
    if (listing.profileStatus === "archived") {
      listingMediaError("LISTING_ARCHIVED", "Archived listings cannot be edited.");
    }
    return { countryUser: access.countryUser, via: access.via, listing };
  }
  const access = await requireCompanyManageAccess(ctx, target.companyId);
  if (access.company.profileStatus === "archived") {
    listingMediaError("LISTING_ARCHIVED", "Archived listings cannot be edited.");
  }
  return { countryUser: access.countryUser, via: access.via, listing: access.company as Doc<"professionals"> | Doc<"companies"> };
}

export async function readListingProfileImage(ctx: DatabaseCtx, target: ProfileImageTarget) {
  const listing = target.kind === "professional"
    ? await ctx.db.get("professionals", target.professionalId)
    : await ctx.db.get("companies", target.companyId);
  return listing?.profileImage;
}

export async function patchListingProfileImage(
  ctx: MutationCtx,
  target: ProfileImageTarget,
  listing: Doc<"professionals"> | Doc<"companies">,
  profileImage: StoredProfileImage | undefined,
) {
  const updatedAt = Math.max(Date.now(), listing.updatedAt + 1);
  if (target.kind === "professional") {
    await ctx.db.patch("professionals", target.professionalId, { profileImage, updatedAt });
  } else {
    await ctx.db.patch("companies", target.companyId, { profileImage, updatedAt });
  }
  // Internal mutations are not wrapped by the tracked builder; refresh quality explicitly.
  await ctx.scheduler.runAfter(0, internal.listingQuality.refresh.refreshListingQuality, {
    ref: targetListingRef(target),
    cascade: false,
  });
}

export async function recordListingMediaEvent(
  ctx: MutationCtx,
  target: ProfileImageTarget,
  action: "set" | "replaced" | "removed",
  actorCountryUserId: Id<"countryUsers">,
  via: "member" | "admin",
) {
  await ctx.db.insert("listingMediaEvents", {
    listingKind: target.kind,
    ...(target.kind === "professional" ? { professionalId: target.professionalId } : { companyId: target.companyId }),
    action,
    actorCountryUserId,
    actorKind: via === "admin" ? "administrator" : "provider",
    createdAt: Date.now(),
  });
}

/** Deletes a replaced or removed blob; a missing blob is not an error. */
export async function deleteStoredBlob(ctx: MutationCtx, storageId: Id<"_storage">) {
  if ((await ctx.db.system.get(storageId)) === null) return;
  await ctx.storage.delete(storageId);
}

/** The public URL and size of a stored image, or null when the blob is gone. */
export async function presentProfileImage(
  ctx: DatabaseCtx,
  image: Pick<StoredProfileImage, "storageId" | "width" | "height"> | undefined,
): Promise<PublicProfileImage | null> {
  if (image === undefined) return null;
  const url = await ctx.storage.getUrl(image.storageId);
  return url === null ? null : { url, width: image.width, height: image.height };
}

/** True when the blob is the current profile image of some listing. */
export async function isListingProfileImage(ctx: DatabaseCtx, storageId: Id<"_storage">) {
  const [professional, company] = await Promise.all([
    ctx.db.query("professionals").withIndex("by_profile_image_storage", (q) => q.eq("profileImage.storageId", storageId)).first(),
    ctx.db.query("companies").withIndex("by_profile_image_storage", (q) => q.eq("profileImage.storageId", storageId)).first(),
  ]);
  return professional !== null || company !== null;
}
