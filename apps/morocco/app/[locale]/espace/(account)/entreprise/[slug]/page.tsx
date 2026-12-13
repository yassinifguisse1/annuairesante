import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { CompanyDashboard } from "@/components/workspace/company-dashboard";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

export default async function CompanyWorkspacePage({ params }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);
  return (
    <Suspense>
      <CompanyDashboard slug={slug} />
    </Suspense>
  );
}
