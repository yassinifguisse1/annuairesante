import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { ProfessionalDashboard } from "@/components/workspace/professional-dashboard";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export default async function ProfessionalWorkspacePage({ params }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);
  return (
    <Suspense>
      <ProfessionalDashboard slug={slug} />
    </Suspense>
  );
}
