import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { ClaimsSkeleton } from "@/components/loading/account-skeletons";
import { ClaimsWorkspace } from "@/components/workspace/claims-workspace";
import { requireAppLocale } from "@/routing/resolve";

type ClaimsPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: ClaimsPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "claims" });
  return {
    title: t("title"),
    description: t("lead"),
    robots: { index: false, follow: false },
  };
}

export default async function ClaimsPage({ params }: ClaimsPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  // ClaimsWorkspace reads the `?type=&slug=` prefill with useSearchParams.
  return (
    <Suspense fallback={<ClaimsSkeleton />}>
      <ClaimsWorkspace />
    </Suspense>
  );
}
