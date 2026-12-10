import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminListingRequests } from "@/components/workspace/admin-listing-requests";
import { api } from "@/convex/_generated/api";
import { resolveListingRequestStatusFilter, resolveListingRequestTypeFilter } from "@/domain/listing-requests";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string | string[]; type?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminRequests" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function AdminListingRequestsPage({ params, searchParams }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);
  try {
    await fetchQuery(api.listingRequests.queries.getListingRequestAccess, {}, { token });
  } catch (error) {
    if (getConvexErrorCode(error) === "FORBIDDEN") redirect(`/${locale}${pathnames.workspace.admin}` as Route);
    throw error;
  }
  const query = await searchParams;
  return (
    <AdminListingRequests
      status={resolveListingRequestStatusFilter(query.status)}
      type={resolveListingRequestTypeFilter(query.type)}
    />
  );
}
