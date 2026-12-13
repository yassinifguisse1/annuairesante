import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { ContactEmail } from "@/components/legal/legal-facts";
import { SitePage } from "@/components/site-page/site-page";
import { getLegalDisplayMode, legalConfig, resolveLegalFact } from "@/config/legal";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";
import { buildSitePageMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

type ContactPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return toNextMetadata(buildSitePageMetadata(locale, "contact"));
}

export default async function ContactPage({ params }: ContactPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  // Until the owner provides an address, production leaves this card out.
  const hasEmail =
    resolveLegalFact(legalConfig.contactEmail, getLegalDisplayMode()).kind !== "omitted";
  return (
    <SitePage
      breadcrumbs={buildSitePageMetadata(locale, "contact").breadcrumbs}
      hidden={hasEmail ? [] : ["email"]}
      links={{
        provider: pathnames.search,
        correction: pathnames.search,
        listing: pathnames.workspaceOnboarding,
      }}
      locale={locale}
      page="contact"
      slots={{ email: <ContactEmail /> }}
    />
  );
}
