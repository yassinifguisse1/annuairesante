"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { BadgeCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { api } from "@/convex/_generated/api";
import { Link } from "@/i18n/navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { claimListingHref, type ClaimListingKind } from "@/lib/claim-links";
import { buildLocalizedPath, buildSignInHref } from "@/lib/safe-return-to";

/**
 * "Claim this listing" call to action on a public profile. It renders only
 * when the server says the listing is a Claimable Listing (published, zero
 * active memberships); the answer is a single boolean, so no membership data
 * reaches the public page. Signed-out visitors go through sign-in and come
 * back to the claims workspace with the listing preselected.
 */
export function ClaimListingCta({
  kind,
  slug,
}: {
  kind: ClaimListingKind;
  slug: string;
}) {
  const configured = useIsConvexConfigured();
  if (!configured) return null;
  return <ClaimListingCtaContent kind={kind} slug={slug} />;
}

function ClaimListingCtaContent({
  kind,
  slug,
}: {
  kind: ClaimListingKind;
  slug: string;
}) {
  const t = useTranslations("claimFlow");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const { isAuthenticated, isLoading } = useConvexAuth();
  const claimable = useQuery(api.claims.publicClaimability.isPublicListingClaimable, {
    type: kind,
    slug,
  });

  if (claimable !== true || isLoading) return null;

  const claimHref = claimListingHref(kind, slug);
  const href = isAuthenticated
    ? claimHref
    : buildSignInHref({
        locale,
        returnTo: buildLocalizedPath(locale, claimHref),
      });

  return (
    <aside
      aria-labelledby={`claim-listing-${slug}`}
      className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[1.25rem] border border-[#087f7833] bg-[#f1f8f6] px-5 py-5 min-[768px]:px-7"
    >
      <div className="flex min-w-0 max-w-[60ch] items-start gap-3">
        <BadgeCheck
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[#087f78]"
          size={20}
        />
        <div className="min-w-0">
          <h2
            className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.03em] text-[#171d1f]"
            id={`claim-listing-${slug}`}
          >
            {t("profileCtaTitle")}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#29464b]">
            {t(kind === "professional" ? "profileCtaProfessional" : "profileCtaCompany")}
          </p>
        </div>
      </div>
      <Link
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#087f78] px-5 text-sm font-bold text-white transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href={href}
        prefetch={false}
        rel="nofollow"
      >
        {t("profileCta")}
      </Link>
    </aside>
  );
}
