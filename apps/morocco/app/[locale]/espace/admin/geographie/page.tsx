import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminGeographyManager } from "@/components/workspace/admin-geography-manager";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ section?: string | string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminGeography" });
  return { title: t("title"), description: t("description"), robots: { index: false, follow: false } };
}

export default async function AdminGeographyPage({ params, searchParams }: PageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) {
    const returnTo = encodeURIComponent(`/${locale}${pathnames.workspaceAdminGeography}`);
    redirect(`/${locale}${pathnames.signIn}?returnTo=${returnTo}` as Route);
  }

  const access = await fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch((error: unknown) => {
    if (getConvexErrorCode(error) === "FORBIDDEN") return null;
    throw error;
  });
  if (!access?.permissionKeys.includes("geography.manage")) {
    redirect(`/${locale}${access ? pathnames.workspace.admin : pathnames.workspaceHome}` as Route);
  }

  const { section } = await searchParams;
  const kind = section === "provinces" || section === "cities" ? section : "regions";
  return <AdminGeographyManager key={kind} kind={kind} locale={locale} />;
}
