import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminListingRequestDetail } from "@/components/workspace/admin-listing-request-detail";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = { params: Promise<{ locale: string; requestId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminRequests" });
  return { title: t("detail.metaTitle"), robots: { index: false, follow: false } };
}

export default async function AdminListingRequestPage({ params }: Props) {
  const { locale: language, requestId } = await params;
  const locale = requireAppLocale(language);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);
  let access: { canPublishProfessionals: boolean; canPublishCompanies: boolean };
  try {
    access = await fetchQuery(api.listingRequests.queries.getListingRequestAccess, {}, { token });
  } catch (error) {
    if (getConvexErrorCode(error) === "FORBIDDEN") redirect(`/${locale}${pathnames.workspace.admin}` as Route);
    throw error;
  }
  return (
    <AdminListingRequestDetail
      canPublishCompanies={access.canPublishCompanies}
      canPublishProfessionals={access.canPublishProfessionals}
      requestId={decodeURIComponent(requestId)}
    />
  );
}
