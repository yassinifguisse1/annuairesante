import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { DataRightsContact, LegalFactList } from "@/components/legal/legal-facts";
import { LegalPage } from "@/components/legal/legal-page";
import { requireAppLocale } from "@/routing/resolve";
import { buildLegalPageMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

type PrivacyNoticePageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: PrivacyNoticePageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return toNextMetadata(buildLegalPageMetadata(locale, "privacyNotice"));
}

export default async function PrivacyNoticePage({
  params,
}: PrivacyNoticePageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const document = buildLegalPageMetadata(locale, "privacyNotice");
  return (
    <LegalPage
      breadcrumbs={document.breadcrumbs}
      locale={locale}
      page="privacyNotice"
      slots={{
        controller: {
          node: (
            <LegalFactList
              keys={["publisherName", "legalForm", "registeredAddress"]}
            />
          ),
        },
        law: { node: <LegalFactList keys={["cndpFiling"]} /> },
        rights: { after: "p3", node: <DataRightsContact /> },
      }}
    />
  );
}
