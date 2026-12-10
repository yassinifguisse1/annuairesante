import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { LegalPage } from "@/components/legal/legal-page";
import { requireAppLocale } from "@/routing/resolve";
import { buildLegalPageMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

type TermsOfUsePageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: TermsOfUsePageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return toNextMetadata(buildLegalPageMetadata(locale, "termsOfUse"));
}

export default async function TermsOfUsePage({ params }: TermsOfUsePageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const document = buildLegalPageMetadata(locale, "termsOfUse");
  return (
    <LegalPage
      breadcrumbs={document.breadcrumbs}
      locale={locale}
      page="termsOfUse"
    />
  );
}
