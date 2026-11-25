import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { CompaniesPublicationQueue } from "@/components/workspace/companies-publication-queue";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = Readonly<{
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "companyPublication" });
  return { title: t("title"), description: t("intro"), robots: { index: false, follow: false } };
}

export default async function AdminCompaniesPage({ params, searchParams }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const access = await fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch(
    (error: unknown) => {
      if (getConvexErrorCode(error) === "FORBIDDEN") return null;
      throw error;
    },
  );
  if (!access?.permissionKeys.includes("companies.publish")) {
    redirect(`/${locale}${pathnames.workspace.admin}` as Route);
  }

  const canBrowsePublished = access.permissionKeys.includes("companies.manage");
  const view = canBrowsePublished && (await searchParams).view === "published" ? "published" : "pending";
  return <CompaniesPublicationQueue canBrowsePublished={canBrowsePublished} view={view} />;
}
