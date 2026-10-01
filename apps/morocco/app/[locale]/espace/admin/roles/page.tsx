import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import {
  AdminSecurityRoles,
  type SecurityCatalog,
} from "@/components/workspace/admin-security-roles";
import { api } from "@/convex/_generated/api";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string; role?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminSecurity.roles" });
  return {
    title: t("metaTitle"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminRolesPage({ params, searchParams }: PageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const catalog = await fetchQuery(
    api.authorization.queries.getSecurityCatalog,
    {},
    { token },
  ).catch(() => null);
  if (!catalog) {
    redirect(`/${locale}${pathnames.workspace.admin}` as Route);
  }

  const query = await searchParams;
  return (
    <AdminSecurityRoles
      catalog={catalog as SecurityCatalog}
      locale={locale}
      {...(query.role === undefined ? {} : { requestedRole: query.role })}
      {...(query.view === undefined ? {} : { requestedView: query.view })}
    />
  );
}
