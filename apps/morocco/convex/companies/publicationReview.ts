import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { AppLocale } from "../localization";
import { loadPublicCompanyProfile } from "../publicDirectory/present";

export async function loadCompanyPublicationReview(
  ctx: MutationCtx | QueryCtx,
  company: Doc<"companies">,
  locale: AppLocale,
) {
  const profile = await loadPublicCompanyProfile(ctx, company, locale);
  const reviewedData = JSON.stringify([
    company._id,
    company.updatedAt,
    company.profileStatus,
    company.verificationStatus,
    company.headlineFr,
    company.headlineAr,
    company.headlineEn,
    company.descriptionFr,
    company.descriptionAr,
    company.descriptionEn,
    locale,
    profile,
  ]);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(reviewedData),
  );
  const revision = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return { profile, revision };
}
