import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { LegalFactList } from "@/components/legal/legal-facts";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL_NOTICE_FACT_KEYS } from "@/config/legal";
import { requireAppLocale } from "@/routing/resolve";
import { buildLegalPageMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

type LegalNoticePageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: LegalNoticePageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return toNextMetadata(buildLegalPageMetadata(locale, "legalNotice"));
}

export default async function LegalNoticePage({ params }: LegalNoticePageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const document = buildLegalPageMetadata(locale, "legalNotice");
  return (
    <LegalPage
      breadcrumbs={document.breadcrumbs}
      locale={locale}
      page="legalNotice"
      slots={{
        publisher: {
          node: (
            <LegalFactList
              keys={LEGAL_NOTICE_FACT_KEYS.filter((key) => key !== "hostingProvider")}
            />
          ),
        },
        hosting: { node: <LegalFactList keys={["hostingProvider"]} /> },
      }}
    />
  );
}
