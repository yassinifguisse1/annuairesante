import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { AdminListingDetailSkeleton } from "@/components/loading/admin-skeletons";
import { ProfessionalAdminDetail } from "@/components/workspace/professional-admin-detail";
import { api } from "@/convex/_generated/api";
import { resolveAdminListingSection } from "@/domain/admin-listing";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = Readonly<{
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ section?: string | string[] }>;
}>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "professionalAdminDetail" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ProfessionalAdminDetailPage({ params, searchParams }: Props) {
  const { locale: language, slug } = await params;
  const locale = requireAppLocale(language);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const professional = await fetchQuery(api.professionals.queries.getProfessionalOverviewAdmin, { slug, locale }, { token })
    .catch((error: unknown) => {
      if (getConvexErrorCode(error) === "FORBIDDEN") return null;
      throw error;
    });
  if (!professional) notFound();
  const section = resolveAdminListingSection("professional", (await searchParams).section);
  return (
    <Suspense fallback={<AdminListingDetailSkeleton />}>
      <ProfessionalAdminDetail locale={locale} professional={professional} section={section} />
    </Suspense>
  );
}
