"use client";

import { useQuery } from "convex/react";
import { useTranslations } from "next-intl";

import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import { OverviewRow } from "@/components/workspace/provider-overview-cards";
import { api } from "@/convex/_generated/api";
import type { ProfileImageTarget } from "@/convex/listingMedia/validators";
import { providerEditorHref } from "@/domain/account-navigation";

/** The listing's photo or logo for the workspace header; initials when there is none. */
export function ManagedListingAvatar({ target }: Readonly<{ target: ProfileImageTarget }>) {
  const data = useQuery(api.listingMedia.queries.getManagedProfileImage, { target });
  if (!data) return null;
  return (
    <ProviderMonogram
      image={data.image}
      name={data.displayName}
      seed={data.slug}
      shape={target.kind === "company" ? "organization" : "person"}
      size="lg"
    />
  );
}

/**
 * Recommended checklist items (photo or logo, opening hours). They are shown
 * under the required checklist and never count toward its percentage.
 */
export function RecommendedChecklist({ target, slug }: Readonly<{ target: ProfileImageTarget; slug: string }>) {
  const t = useTranslations("provider");
  const status = useQuery(api.listingMedia.queries.getListingPresentationStatus, { target });
  if (!status) return null;
  const isCompany = target.kind === "company";
  // The photo or logo and the opening hours are edited in Practical details.
  const href = () =>
    isCompany ? providerEditorHref("company", slug, "practical") : providerEditorHref("professional", slug, "practical");
  return (
    <>
      <h3 className="mt-4 border-t border-[#e6edeb] pt-4 text-sm font-semibold">{t("listingOverview.recommended")}</h3>
      <ul className="-mx-2 mt-1 divide-y divide-[#e6edeb]">
        <li>
          <OverviewRow
            detail={t(status.hasProfileImage ? "listingOverview.imageAdded" : isCompany ? "listingOverview.addLogo" : "listingOverview.addPhoto")}
            done={status.hasProfileImage}
            href={href()}
            label={t(isCompany ? "media.logoTitle" : "media.photoTitle")}
          />
        </li>
        <li>
          <OverviewRow
            detail={t(status.hasOpeningHours ? "listingOverview.hoursAdded" : "listingOverview.addHours")}
            done={status.hasOpeningHours}
            href={href()}
            label={t("hours.title")}
          />
        </li>
      </ul>
    </>
  );
}
