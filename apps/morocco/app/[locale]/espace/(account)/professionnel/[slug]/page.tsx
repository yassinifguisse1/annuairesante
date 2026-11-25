import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { ProfessionalDashboard } from "@/components/workspace/professional-dashboard";
import { providerEditorHref, resolveProviderEditorSection } from "@/domain/account-navigation";
import { redirect } from "@/i18n/navigation";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ section?: string | string[] }>;
};

export default async function ProfessionalWorkspacePage({ params, searchParams }: Props) {
  const { locale: localeValue, slug } = await params;
  const locale = requireAppLocale(localeValue);
  const { section } = await searchParams;
  const editorSection = resolveProviderEditorSection("professional", typeof section === "string" ? section : section?.[0]);
  if (editorSection) redirect({ href: providerEditorHref("professional", slug, editorSection), locale });
  setRequestLocale(locale);
  return (
    <Suspense>
      <ProfessionalDashboard slug={slug} />
    </Suspense>
  );
}
