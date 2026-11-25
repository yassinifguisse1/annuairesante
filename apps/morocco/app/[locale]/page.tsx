import type { Metadata } from "next";
import { Suspense } from "react";

import { CategorySection } from "@/components/home/category-section";
import { GuidesSection } from "@/components/home/guides-section";
import { HomeHero } from "@/components/home/hero";
import { HowItWorksSection } from "@/components/home/how-it-works-section";
import { PopularCitiesSection } from "@/components/home/popular-cities-section";
import { ProviderGrowthSection } from "@/components/home/provider-growth-section";
import { TrustSection } from "@/components/home/trust-section";
import { VerifiedCompaniesSection } from "@/components/home/verified-companies-section";
import { VerifiedProfessionalsSection } from "@/components/home/verified-professionals-section";
import { HomeSkeleton } from "@/components/loading/public-skeletons";
import type { AppLocale } from "@/i18n/locales";
import { EMPTY_PUBLIC_COMPANY_FILTERS } from "@/domain/public-directory";
import {
  getPublishedCompanyCards,
  getPublishedProfessionalCards,
} from "@/lib/public-directory";
import { requirePublishedLocale } from "@/routing/resolve";
import { buildHomeMetadata } from "@/seo/builders";
import { toNextMetadata } from "@/seo/to-next-metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  return toNextMetadata(buildHomeMetadata(requirePublishedLocale(locale)));
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = requirePublishedLocale((await params).locale) as AppLocale;
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent locale={locale} />
    </Suspense>
  );
}

async function HomeContent({ locale }: { locale: AppLocale }) {
  const [professionals, companies] = await Promise.all([
    getPublishedProfessionalCards({
      locale,
      filters: { verified: true },
      pageSize: 4,
    }),
    getPublishedCompanyCards({
      locale,
      filters: { ...EMPTY_PUBLIC_COMPANY_FILTERS, verified: true },
      pageSize: 4,
    }),
  ]);

  return (
    <main id="contenu-principal">
      <HomeHero />
      <CategorySection />
      <VerifiedProfessionalsSection professionals={professionals.items} />
      <VerifiedCompaniesSection companies={companies.items} />
      <PopularCitiesSection />
      <HowItWorksSection />
      <GuidesSection />
      <ProviderGrowthSection />
      <TrustSection />
    </main>
  );
}
