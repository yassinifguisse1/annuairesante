import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EditorialContentInventory } from "@/components/studio/editorial-content-inventory";
import { resolveStudioRedirect } from "@/lib/studio-access";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "studio" });
  return {
    title: t("inventory.title"),
    description: t("inventory.description"),
    robots: { index: false, follow: false },
  };
}

export default async function StudioContentPage({ params }: PageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const redirectTo = await resolveStudioRedirect(locale);
  if (redirectTo) redirect(redirectTo as Route);
  return <EditorialContentInventory />;
}
