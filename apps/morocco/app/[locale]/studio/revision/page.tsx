import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EditorialReviewQueue } from "@/components/studio/editorial-review-queue";
import { resolveStudioRedirect } from "@/lib/studio-access";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "studio" });
  return {
    title: t("review.title"),
    description: t("review.description"),
    robots: { index: false, follow: false },
  };
}

export default async function StudioReviewPage({ params }: PageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const redirectTo = await resolveStudioRedirect(locale);
  if (redirectTo) redirect(redirectTo as Route);
  return <EditorialReviewQueue />;
}
