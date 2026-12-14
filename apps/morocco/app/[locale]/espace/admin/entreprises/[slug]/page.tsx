import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { AdminListingDetailSkeleton } from "@/components/loading/admin-skeletons";
import { CompanyPublicationDetail } from "@/components/workspace/company-publication-detail";
import { api } from "@/convex/_generated/api";
import { resolveAdminListingSection } from "@/domain/admin-listing";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = Readonly<{
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ view?: string | string[]; section?: string | string[] }>;
}>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "companyPublication" });
  return { title: t("detailTitle"), robots: { index: false, follow: false } };
}

export default async function AdminCompanyDetailPage({ params, searchParams }: Props) {
  const { locale: language, slug } = await params;
  const locale = requireAppLocale(language);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const company = await fetchQuery(
    api.companies.queries.getCompanyPublicationReviewBySlug,
    { slug, locale },
    { token },
  ).catch((error: unknown) => {
    if (getConvexErrorCode(error) === "FORBIDDEN") {
      redirect(`/${locale}${pathnames.workspace.admin}` as Route);
    }
    throw error;
  });
  if (!company) notFound();

  const query = await searchParams;
  const returnToPublished = query.view === "published";
  const section = resolveAdminListingSection("company", query.section);
  return (
    <Suspense fallback={<AdminListingDetailSkeleton company />}>
      <CompanyPublicationDetail company={company} locale={locale} returnToPublished={returnToPublished} section={section} />
    </Suspense>
  );
}
