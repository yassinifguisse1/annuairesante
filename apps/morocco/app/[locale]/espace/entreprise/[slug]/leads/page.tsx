import { setRequestLocale } from "next-intl/server";

import { CompanyLeadInboxPage } from "@/components/workspace/leads/lead-workspace-pages";
import { resolveLeadStatusFilter } from "@/domain/lead-display";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ status?: string | string[] }>;
};

export default async function CompanyLeadsPage({ params, searchParams }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);
  const statusFilter = resolveLeadStatusFilter((await searchParams).status);

  return <CompanyLeadInboxPage slug={slug} statusFilter={statusFilter} />;
}
