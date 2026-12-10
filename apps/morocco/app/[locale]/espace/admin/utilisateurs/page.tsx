import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminAccountSuspension } from "@/components/workspace/admin-account-suspension";
import { api } from "@/convex/_generated/api";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ account?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminAccounts" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function AdminAccountsPage({ params, searchParams }: Props) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) {
    const returnTo = encodeURIComponent(`/${locale}${pathnames.workspaceAdminUsers}`);
    redirect(`/${locale}${pathnames.signIn}?returnTo=${returnTo}` as Route);
  }
  const access = await fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch((error: unknown) => {
    const code = getConvexErrorCode(error);
    if (code === "FORBIDDEN") return null;
    // The admin layout renders the suspended-account screen.
    if (code === "ACCOUNT_SUSPENDED") return "suspended" as const;
    throw error;
  });
  if (access === "suspended") return null;
  if (!access?.permissionKeys.includes("accounts.suspend")) {
    redirect(`/${locale}${access ? pathnames.workspace.admin : pathnames.workspaceHome}` as Route);
  }
  const { account } = await searchParams;
  const initialReference = (typeof account === "string" ? account : "").slice(0, 128);
  return <AdminAccountSuspension initialReference={initialReference} />;
}
