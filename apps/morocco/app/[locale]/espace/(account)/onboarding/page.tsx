import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { OnboardingSkeleton } from "@/components/loading/account-skeletons";
import { OnboardingFlow } from "@/components/workspace/onboarding-flow";
import { requireAppLocale } from "@/routing/resolve";

type OnboardingPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function OnboardingPage({ params }: OnboardingPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <OnboardingFlow />
    </Suspense>
  );
}
