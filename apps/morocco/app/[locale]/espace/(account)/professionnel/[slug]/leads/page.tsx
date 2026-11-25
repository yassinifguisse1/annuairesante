import { setRequestLocale } from "next-intl/server";

import { ProfessionalLeadInboxPage } from "@/components/workspace/leads/lead-workspace-pages";
import { resolveLeadRouteSelection, type LeadRouteSearchParams } from "@/domain/lead-display";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<LeadRouteSearchParams>;
};

export default async function ProfessionalLeadsPage({ params, searchParams }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);
  const selection = resolveLeadRouteSelection(await searchParams);

  return <ProfessionalLeadInboxPage selection={selection} slug={slug} />;
}
