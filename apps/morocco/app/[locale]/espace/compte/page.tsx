import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AccountSettings } from "@/components/workspace/account-settings";
import { AccountWorkspaceShell } from "@/components/workspace/account-workspace-shell";
import { requireAppLocale } from "@/routing/resolve";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "account" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function AccountSettingsPage({ params }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <AccountWorkspaceShell>
      <AccountSettings />
    </AccountWorkspaceShell>
  );
}
