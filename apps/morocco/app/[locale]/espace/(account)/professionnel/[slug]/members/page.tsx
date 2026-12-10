import { setRequestLocale } from "next-intl/server";

import { ProfessionalTeamPage } from "@/components/workspace/professional-team-page";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export default async function ProfessionalTeamRoute({ params }: Props) {
  const { locale: localeValue, slug } = await params;
  setRequestLocale(requireAppLocale(localeValue));

  return <ProfessionalTeamPage slug={slug} />;
}
