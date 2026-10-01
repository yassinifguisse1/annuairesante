import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminLeadOversight } from "@/components/workspace/leads/admin-lead-oversight";
import { api } from "@/convex/_generated/api";
import type { LeadStatus, LeadTargetType } from "@/convex/leads/validators";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type AdminLeadsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TARGET_TYPES = new Set<LeadTargetType>(["professional", "company"]);
const STATUSES = new Set<LeadStatus>([
  "new",
  "contacted",
  "qualified",
  "in_progress",
  "won",
  "lost",
]);

function firstString(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export async function generateMetadata({
  params,
}: AdminLeadsPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminLeads" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminLeadsPage({
  params,
  searchParams,
}: AdminLeadsPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const access = await fetchQuery(
    api.leads.adminQueries.getAdminLeadOversightAccess,
    {},
    { token },
  ).catch(() => null);
  if (access === null) {
    redirect(`/${locale}${pathnames.workspace.admin}` as Route);
  }

  const raw = await searchParams;
  const rawTargetType = firstString(raw.targetType);
  const rawStatus = firstString(raw.status);
  const targetType = TARGET_TYPES.has(rawTargetType as LeadTargetType)
    ? (rawTargetType as LeadTargetType)
    : undefined;
  const status = STATUSES.has(rawStatus as LeadStatus)
    ? (rawStatus as LeadStatus)
    : undefined;

  return (
    <AdminLeadOversight status={status} targetType={targetType} />
  );
}
