import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { ProfessionalsPublishAdmin } from "@/components/workspace/professionals-publish-admin";
import { api } from "@/convex/_generated/api";
import { resolveAdminListingStatusFilter } from "@/domain/admin-listing";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type ProfessionalsAdminPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string | string[]; status?: string | string[] }>;
};

export async function generateMetadata({
  params,
}: ProfessionalsAdminPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "professionals.admin" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function ProfessionalsAdminPage({
  params,
  searchParams,
}: ProfessionalsAdminPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) {
    redirect(`/${locale}${pathnames.signIn}` as Route);
  }
  const access = await fetchQuery(
    api.professionals.queries.getMyProfessionalPublishAdminAccess,
    {},
    { token },
  ).catch(() => null);
  if (access === null) {
    redirect(`/${locale}${pathnames.workspace.admin}` as Route);
  }
  const query = await searchParams;
  const view = access.canBrowsePublished && query.view === "published" ? "published" : "pending";
  return (
    <Suspense fallback={null}>
      <ProfessionalsPublishAdmin
        canBrowsePublished={access.canBrowsePublished}
        status={resolveAdminListingStatusFilter(query.status)}
        view={view}
      />
    </Suspense>
  );
}
