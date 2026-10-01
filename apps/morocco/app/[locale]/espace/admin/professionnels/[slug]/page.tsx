import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminProfessionalDetailPage } from "@/components/workspace/admin-provider-detail";
import { api } from "@/convex/_generated/api";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type PageProps = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminProviders" });
  return { title: t("professionalsMetaTitle"), description: t("professionalsMetaDescription"), robots: { index: false, follow: false } };
}

export default async function AdminProfessionalDetailRoute({ params }: PageProps) {
  const { locale: rawLocale, slug } = await params;
  const locale = requireAppLocale(rawLocale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);
  const access = await fetchQuery(api.adminProviders.queries.getAdminProviderAccess, {}, { token }).catch(() => null);
  if (access === null || !access.canReadInventory) redirect(`/${locale}${pathnames.workspaceAdminProfessionals}` as Route);
  return (
    <AdminProfessionalDetailPage
      canPublish={access.canPublishProfessionals}
      canReviewVerification={access.canReviewVerification}
      slug={slug}
    />
  );
}
