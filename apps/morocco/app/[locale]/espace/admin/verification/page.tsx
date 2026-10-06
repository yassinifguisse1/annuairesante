import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

import { VerificationAdmin } from "@/components/workspace/verification-admin";
import { api } from "@/convex/_generated/api";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type VerificationAdminPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: VerificationAdminPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "verification.admin" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function VerificationAdminPage({
  params,
}: VerificationAdminPageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) {
    redirect(`/${locale}${pathnames.signIn}` as Route);
  }
  const access = await fetchQuery(
    api.verification.queries.getMyVerificationAdminAccess,
    {},
    { token },
  ).catch(() => null);
  if (access === null) {
    redirect(`/${locale}${pathnames.workspace.admin}` as Route);
  }
  return (
    <Suspense fallback={null}>
      <VerificationAdmin reviewerName={access.displayName} />
    </Suspense>
  );
}
