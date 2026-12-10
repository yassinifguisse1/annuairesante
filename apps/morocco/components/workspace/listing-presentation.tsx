"use client";

import { useQuery } from "convex/react";
import { useTranslations } from "next-intl";

import { ListingAvatar } from "@/components/public-profile/listing-avatar";
import { OverviewRow } from "@/components/workspace/provider-overview-cards";
import { api } from "@/convex/_generated/api";
import type { ProfileImageTarget } from "@/convex/listingMedia/validators";
import { providerEditorHref } from "@/domain/account-navigation";

/** The listing's photo or logo for the workspace header; initials when there is none. */
export function ManagedListingAvatar({ target }: Readonly<{ target: ProfileImageTarget }>) {
  const t = useTranslations("provider.media");
  const data = useQuery(api.listingMedia.queries.getManagedProfileImage, { target });
  if (!data) return null;
  const isCompany = target.kind === "company";
  return (
    <ListingAvatar
      alt={t(isCompany ? "logoAlt" : "photoAlt", { name: data.displayName })}
      image={data.image}
      name={data.displayName}
      shape={isCompany ? "logo" : "photo"}
      size="md"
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
  const href = (section: "media" | "hours") =>
    isCompany ? providerEditorHref("company", slug, section) : providerEditorHref("professional", slug, section);
  return (
    <>
      <h3 className="mt-4 border-t border-[#e6edeb] pt-4 text-sm font-semibold">{t("listingOverview.recommended")}</h3>
      <ul className="-mx-2 mt-1 divide-y divide-[#e6edeb]">
        <li>
          <OverviewRow
            detail={t(status.hasProfileImage ? "listingOverview.imageAdded" : isCompany ? "listingOverview.addLogo" : "listingOverview.addPhoto")}
            done={status.hasProfileImage}
            href={href("media")}
            label={t(isCompany ? "nav.companyMedia" : "nav.media")}
          />
        </li>
        <li>
          <OverviewRow
            detail={t(status.hasOpeningHours ? "listingOverview.hoursAdded" : "listingOverview.addHours")}
            done={status.hasOpeningHours}
            href={href("hours")}
            label={t("nav.hours")}
          />
        </li>
      </ul>
    </>
  );
}
