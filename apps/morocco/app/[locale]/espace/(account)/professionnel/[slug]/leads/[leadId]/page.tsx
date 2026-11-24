import { setRequestLocale } from "next-intl/server";

import { ProfessionalLeadDetailPage } from "@/components/workspace/leads/lead-workspace-pages";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string; leadId: string }>;
};

export default async function ProfessionalLeadPage({ params }: Props) {
  const { locale: localeValue, slug, leadId } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);

  return <ProfessionalLeadDetailPage leadId={leadId} slug={slug} />;
}
