import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { LegalPage } from "@/components/legal/legal-page";
import { requireAppLocale } from "@/routing/resolve";
import { buildLegalPageMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

type CookiePolicyPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: CookiePolicyPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return toNextMetadata(buildLegalPageMetadata(locale, "cookiePolicy"));
}

export default async function CookiePolicyPage({
  params,
}: CookiePolicyPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const document = buildLegalPageMetadata(locale, "cookiePolicy");
  return (
    <LegalPage
      breadcrumbs={document.breadcrumbs}
      locale={locale}
      page="cookiePolicy"
    />
  );
}
