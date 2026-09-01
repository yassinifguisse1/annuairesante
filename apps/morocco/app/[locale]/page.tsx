import type { Metadata } from "next";

import { CategorySection } from "@/components/home/category-section";
import { GuidesSection } from "@/components/home/guides-section";
import { HomeHero } from "@/components/home/hero";
import { HowItWorksSection } from "@/components/home/how-it-works-section";
import { PopularCitiesSection } from "@/components/home/popular-cities-section";
import { ProviderGrowthSection } from "@/components/home/provider-growth-section";
import { TrustSection } from "@/components/home/trust-section";
import { VerifiedCompaniesSection } from "@/components/home/verified-companies-section";
import { VerifiedProfessionalsSection } from "@/components/home/verified-professionals-section";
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
  requirePublishedLocale((await params).locale);

  return (
    <main id="contenu-principal">
      <HomeHero />
      <CategorySection />
      <VerifiedProfessionalsSection />
      <VerifiedCompaniesSection />
      <PopularCitiesSection />
      <HowItWorksSection />
      <GuidesSection />
      <ProviderGrowthSection />
      <TrustSection />
    </main>
  );
}
