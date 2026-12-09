import { setRequestLocale } from "next-intl/server";

import { CompanyLeadDetailPage } from "@/components/workspace/leads/lead-workspace-pages";
import { resolveLeadRouteSelection, type LeadRouteSearchParams } from "@/domain/lead-display";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string; leadId: string }>;
  searchParams: Promise<LeadRouteSearchParams>;
};

export default async function CompanyLeadPage({ params, searchParams }: Props) {
  const { locale: localeValue, slug, leadId } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);

  const selection = resolveLeadRouteSelection(await searchParams);

  return <CompanyLeadDetailPage leadId={leadId} selection={selection} slug={slug} />;
}
