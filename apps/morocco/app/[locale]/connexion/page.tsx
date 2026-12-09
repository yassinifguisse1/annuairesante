import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { AuthPanel } from "@/components/auth/auth-panel";
import { requireAppLocale } from "@/routing/resolve";

type SignInPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: SignInPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "auth" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function SignInPage({ params }: SignInPageProps) {
  const { locale: localeValue } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);

  return (
    <AuthPageShell>
      <AuthPanel />
    </AuthPageShell>
  );
}
