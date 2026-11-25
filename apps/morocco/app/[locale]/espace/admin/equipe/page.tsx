import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminTeam } from "@/components/workspace/admin-team";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminTeam" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function AdminTeamPage({ params }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) {
    const returnTo = encodeURIComponent(`/${locale}${pathnames.workspaceAdminTeam}`);
    redirect(`/${locale}${pathnames.signIn}?returnTo=${returnTo}` as Route);
  }
  const access = await fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch((error: unknown) => {
    if (getConvexErrorCode(error) === "FORBIDDEN") return null;
    throw error;
  });
  if (access?.accessLevel !== "platform_owner") {
    redirect(`/${locale}${access ? pathnames.workspace.admin : pathnames.workspaceHome}` as Route);
  }
  return <AdminTeam />;
}
