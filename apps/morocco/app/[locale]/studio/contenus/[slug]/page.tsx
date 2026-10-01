import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EditorialContentEditor } from "@/components/studio/editorial-content-editor";
import { resolveStudioRedirect } from "@/lib/studio-access";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "studio" });
  return {
    title: t("editor.editTitle"),
    description: t("editor.description"),
    robots: { index: false, follow: false },
  };
}

export default async function StudioEditorPage({ params }: PageProps) {
  const { locale: rawLocale, slug } = await params;
  const locale = requireAppLocale(rawLocale);
  setRequestLocale(locale);
  const redirectTo = await resolveStudioRedirect(locale);
  if (redirectTo) redirect(redirectTo as Route);
  return <EditorialContentEditor slug={decodeURIComponent(slug)} />;
}
