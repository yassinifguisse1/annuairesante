import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { AdminAuditLog } from "@/components/workspace/admin-audit-log";
import { api } from "@/convex/_generated/api";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminSecurity.audit" });
  return {
    title: t("metaTitle"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminAuditPage({ params }: PageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const authorization = await fetchQuery(
    api.authorization.queries.getMyAuthorization,
    {},
    { token },
  ).catch(() => null);
  if (!authorization?.permissionKeys.includes("platform.audit.read")) {
    redirect(`/${locale}${pathnames.workspace.admin}` as Route);
  }

  return (
    <Suspense fallback={null}>
      <AdminAuditLog />
    </Suspense>
  );
}
