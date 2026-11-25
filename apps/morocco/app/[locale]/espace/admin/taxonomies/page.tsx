import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminTaxonomyManager } from "@/components/workspace/admin-taxonomy-manager";
import { api } from "@/convex/_generated/api";
import { parseTaxonomySection } from "@/domain/taxonomy-admin";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ section?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminConfiguration.taxonomies" });
  return { title: t("title"), description: t("description"), robots: { index: false, follow: false } };
}

export default async function AdminTaxonomiesPage({ params, searchParams }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) {
    const returnTo = encodeURIComponent(`/${locale}${pathnames.workspaceAdminTaxonomies}`);
    redirect(`/${locale}${pathnames.signIn}?returnTo=${returnTo}` as Route);
  }

  const access = await fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch((error: unknown) => {
    if (getConvexErrorCode(error) === "FORBIDDEN") return null;
    throw error;
  });
  if (!access?.permissionKeys.includes("taxonomy.manage")) {
    redirect(`/${locale}${access ? pathnames.workspace.admin : pathnames.workspaceHome}` as Route);
  }

  const section = parseTaxonomySection((await searchParams).section);
  return <AdminTaxonomyManager section={section} />;
}
