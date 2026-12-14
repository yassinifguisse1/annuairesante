import { fetchQuery } from "convex/nextjs";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { AuthPanel } from "@/components/auth/auth-panel";
import { api } from "@/convex/_generated/api";
import { requireAppLocale } from "@/routing/resolve";

type SignInPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ mode?: string | string[] }>;
};

export async function generateMetadata({
  params,
  searchParams,
}: SignInPageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "auth" });
  const isRegister = (await searchParams).mode === "register";

  return {
    title: t(isRegister ? "registerMetaTitle" : "metaTitle"),
    description: t("metaDescription"),
    robots: {
      index: false,
      follow: false,
    },
  };
}

/** The sign-in page must still render when Convex cannot be reached. */
async function isGoogleAvailable() {
  try {
    return await fetchQuery(api.users.google.isAvailable);
  } catch {
    return false;
  }
}

export default async function SignInPage({ params }: Pick<SignInPageProps, "params">) {
  const { locale: localeValue } = await params;
  const locale = requireAppLocale(localeValue);
  setRequestLocale(locale);

  return (
    <AuthPageShell>
      <AuthPanel googleAvailable={await isGoogleAvailable()} />
    </AuthPageShell>
  );
}
