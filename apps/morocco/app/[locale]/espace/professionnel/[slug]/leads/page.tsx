import { setRequestLocale } from "next-intl/server";

import { ProfessionalLeadInboxPage } from "@/components/workspace/leads/lead-workspace-pages";
import {
  resolveLeadStatusFilter,
  resolveLeadWorkspaceView,
} from "@/domain/lead-display";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ status?: string | string[]; view?: string | string[] }>;
};

export default async function ProfessionalLeadsPage({ params, searchParams }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);
  const query = await searchParams;
  const statusFilter = resolveLeadStatusFilter(query.status);
  const view = resolveLeadWorkspaceView(query.view);

  return <ProfessionalLeadInboxPage slug={slug} statusFilter={statusFilter} view={view} />;
}
