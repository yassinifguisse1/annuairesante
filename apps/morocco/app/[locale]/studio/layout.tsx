import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { StudioShell } from "@/components/studio/studio-shell";
import { requireAppLocale } from "@/routing/resolve";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "studio" });
  return {
    title: t("shell.metaTitle"),
    description: t("shell.metaDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function StudioLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return <StudioShell>{children}</StudioShell>;
}
