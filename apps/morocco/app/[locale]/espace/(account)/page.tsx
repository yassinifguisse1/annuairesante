import { setRequestLocale } from "next-intl/server";

import { ProviderWorkspaceHome } from "@/components/workspace/provider-workspace-home";
import { requireAppLocale } from "@/routing/resolve";

type WorkspacePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ProviderWorkspacePage({
  params,
}: WorkspacePageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  return <ProviderWorkspaceHome locale={locale} />;
}
