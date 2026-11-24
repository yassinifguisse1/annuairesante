import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import { formatDate } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";

export function AdminListingFact({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-sm font-semibold text-[#50676b]">{label}</dt>
      <dd className="text-sm text-[#172e32] wrap-anywhere">{children}</dd>
    </div>
  );
}

function ListingDate({ value, locale }: Readonly<{ value: number; locale: AppLocale }>) {
  return (
    <time dateTime={new Date(value).toISOString()}>
      <bdi>{formatDate(value, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" })}</bdi>
    </time>
  );
}

export async function AdminListingSummary({ listing, locale }: Readonly<{
  listing: {
    slug: string;
    profileStatus: ProviderProfileStatus;
    verificationStatus: "unverified" | "identity_verified" | "professional_verified" | "company_verified";
    createdAt: number;
    updatedAt: number;
    publishedAt?: number;
  };
  locale: AppLocale;
}>) {
  const [t, table, verification] = await Promise.all([
    getTranslations({ locale, namespace: "adminListingDetail" }),
    getTranslations({ locale, namespace: "adminListingsTable" }),
    getTranslations({ locale, namespace: "verification.listingStatus" }),
  ]);

  return (
    <section aria-labelledby="admin-listing-summary" className={`${adminReviewPanelClass} grid gap-4 p-4 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#172e32]" id="admin-listing-summary">{t("listing")}</h2>
        <ProviderStatusBadge status={listing.profileStatus} />
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 @4xl/admin:grid-cols-5">
        <AdminListingFact label={table("verification")}>{verification(listing.verificationStatus)}</AdminListingFact>
        <AdminListingFact label={table("slug")}><bdi>{listing.slug}</bdi></AdminListingFact>
        <AdminListingFact label={t("created")}><ListingDate locale={locale} value={listing.createdAt} /></AdminListingFact>
        <AdminListingFact label={table("publishedAt")}>{listing.publishedAt === undefined ? table("notRecorded") : <ListingDate locale={locale} value={listing.publishedAt} />}</AdminListingFact>
        <AdminListingFact label={table("updated")}><ListingDate locale={locale} value={listing.updatedAt} /></AdminListingFact>
      </dl>
    </section>
  );
}
