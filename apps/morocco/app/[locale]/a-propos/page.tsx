import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { SitePage } from "@/components/site-page/site-page";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";
import { buildSitePageMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

type AboutPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: AboutPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  return toNextMetadata(buildSitePageMetadata(locale, "about"));
}

export default async function AboutPage({ params }: AboutPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <SitePage
      breadcrumbs={buildSitePageMetadata(locale, "about").breadcrumbs}
      links={{
        find: pathnames.professionalsHub,
        trust: `${pathnames.home}#confiance`,
        providers: pathnames.workspaceOnboarding,
        contact: pathnames.contact,
      }}
      locale={locale}
      page="about"
    />
  );
}
