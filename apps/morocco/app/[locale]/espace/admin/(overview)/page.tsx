import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminOverviewDashboard } from "@/components/workspace/admin-overview-dashboard";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type AdminOverviewPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: AdminOverviewPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "workspace.admin" });
  return {
    title: t("metaTitle"),
    description: t("dashboard.description"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminOverviewPage({ params }: AdminOverviewPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const [overview, activity] = await Promise.all([
    fetchQuery(api.adminOverview.queries.getOverview, {}, { token }).catch(() => null),
    fetchQuery(api.adminOverview.queries.getRecentActivity, { preview: true }, { token }).catch(
      (error: unknown) => getConvexErrorCode(error) === "FORBIDDEN" ? null : undefined,
    ),
  ]);

  return <AdminOverviewDashboard activity={activity} locale={locale} overview={overview} />;
}
