"use client";

import { useAccountWorkspace } from "@/components/workspace/account-workspace-shell";
import type { AppLocale } from "@/i18n/locales";
import { redirect } from "@/i18n/navigation";

export function ProviderWorkspaceHome({ locale }: Readonly<{ locale: AppLocale }>) {
  const { landingHref } = useAccountWorkspace();
  return redirect({ href: landingHref, locale });
}
