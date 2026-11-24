import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { OnboardingFlow } from "@/components/workspace/onboarding-flow";
import { requireAppLocale } from "@/routing/resolve";

type OnboardingPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function OnboardingPage({ params }: OnboardingPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <Suspense>
      <OnboardingFlow />
    </Suspense>
  );
}
