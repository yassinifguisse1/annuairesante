import { isValidSlug } from "@annuaire-sante/seo/slug";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ListingRequestPage } from "@/components/listing-requests/listing-request-page";
import { getPublishedProfessional } from "@/lib/public-directory";
import { requireAppLocale } from "@/routing/resolve";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function loadListing({ params }: Props) {
  const { locale: rawLocale, slug } = await params;
  const locale = requireAppLocale(rawLocale);
  if (!isValidSlug(slug)) notFound();
  const listing = await getPublishedProfessional(slug, locale);
  if (listing === null) notFound();
  return { locale, listing };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, listing } = await loadListing(props);
  const t = await getTranslations({ locale, namespace: "listingRequest" });
  return {
    title: t("metaTitle", { name: listing.displayName }),
    robots: { index: false, follow: false },
  };
}

export default async function ProfessionalRequestPage(props: Props) {
  const { locale, listing } = await loadListing(props);
  setRequestLocale(locale);
  return <ListingRequestPage displayName={listing.displayName} kind="professional" slug={listing.slug} />;
}
