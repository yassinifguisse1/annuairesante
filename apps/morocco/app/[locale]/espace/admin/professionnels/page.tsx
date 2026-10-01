import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AdminProfessionalInventory } from "@/components/workspace/admin-provider-inventory";
import { api } from "@/convex/_generated/api";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

const PROFILE_STATUSES = new Set(["draft", "pending_review", "published", "suspended", "archived"]);
const VERIFICATIONS = new Set(["unverified", "identity_verified", "professional_verified"]);

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstString(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "adminProviders" });
  return { title: t("professionalsMetaTitle"), description: t("professionalsMetaDescription"), robots: { index: false, follow: false } };
}

export default async function AdminProfessionalsPage({ params, searchParams }: PageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);
  const access = await fetchQuery(api.adminProviders.queries.getAdminProviderAccess, {}, { token }).catch(() => null);
  if (access === null) redirect(`/${locale}${pathnames.workspace.admin}` as Route);
  const raw = await searchParams;
  const profileStatus = firstString(raw.profileStatus);
  const verificationStatus = firstString(raw.verificationStatus);
  const search = firstString(raw.search)?.trim();
  const professionSlug = firstString(raw.professionSlug);
  return (
    <AdminProfessionalInventory
      access={access}
      filters={{
        ...(search && search.length >= 2 ? { search } : {}),
        ...(profileStatus && PROFILE_STATUSES.has(profileStatus)
          ? { profileStatus: profileStatus as "draft" | "pending_review" | "published" | "suspended" | "archived" }
          : {}),
        ...(verificationStatus && VERIFICATIONS.has(verificationStatus) ? { verificationStatus } : {}),
        ...(professionSlug ? { catalogSlug: professionSlug } : {}),
      }}
    />
  );
}
