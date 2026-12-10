import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminListingQuality } from "@/components/workspace/admin-listing-quality";
import { api } from "@/convex/_generated/api";
import { resolveListingQualityKind, resolveListingQualityView, resolveStaleDays } from "@/domain/listing-quality";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string | string[]; kind?: string | string[]; days?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminQuality" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function AdminListingQualityPage({ params, searchParams }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);
  let access: { professional: boolean; company: boolean };
  try {
    access = (await fetchQuery(api.listingQuality.queries.getListingQualityOverview, {}, { token })).access;
  } catch (error) {
    if (getConvexErrorCode(error) === "FORBIDDEN") redirect(`/${locale}${pathnames.workspace.admin}` as Route);
    throw error;
  }
  const query = await searchParams;
  return (
    <AdminListingQuality
      days={resolveStaleDays(query.days)}
      kind={resolveListingQualityKind(query.kind, access)}
      view={resolveListingQualityView(query.view)}
    />
  );
}
