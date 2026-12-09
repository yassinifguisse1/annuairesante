import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getNow, getTranslations, setRequestLocale } from "next-intl/server";

import { AdminLeadOversight } from "@/components/workspace/leads/admin-lead-oversight";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminLeads" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function AdminLeadsPage({ params }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);
  try {
    await fetchQuery(api.leads.adminQueries.getAdminLeadOversightAccess, {}, { token });
  } catch (error) {
    if (getConvexErrorCode(error) === "FORBIDDEN") {
      redirect(`/${locale}${pathnames.workspace.admin}` as Route);
    }
    throw error;
  }
  const observedAt = await getNow({ locale });
  return <AdminLeadOversight locale={locale} initialObservedAt={observedAt.getTime()} />;
}
