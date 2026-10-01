import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EditorialMediaLibrary } from "@/components/studio/editorial-media-library";
import { resolveStudioRedirect } from "@/lib/studio-access";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "studio" });
  return {
    title: t("media.title"),
    description: t("media.description"),
    robots: { index: false, follow: false },
  };
}

export default async function StudioMediaPage({ params }: PageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const redirectTo = await resolveStudioRedirect(locale);
  if (redirectTo) redirect(redirectTo as Route);
  return <EditorialMediaLibrary />;
}
