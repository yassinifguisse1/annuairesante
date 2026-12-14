import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminListingImport } from "@/components/workspace/admin-listing-import";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminImport" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function AdminListingImportPage({ params, searchParams }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);
  let access: { professional: boolean; company: boolean };
  try {
    access = await fetchQuery(api.listingImports.queries.getListingImportAccess, {}, { token });
  } catch (error) {
    if (getConvexErrorCode(error) === "FORBIDDEN") redirect(`/${locale}${pathnames.workspace.admin}` as Route);
    throw error;
  }
  const requested = [(await searchParams).type].flat()[0];
  const kind = requested === "company" && access.company
    ? "company"
    : access.professional ? "professional" : "company";
  return <AdminListingImport access={access} kind={kind} />;
}
