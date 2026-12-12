import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { requireAppLocale } from "@/routing/resolve";

type WorkspaceLayoutProps = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "provider" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function WorkspaceLayout({
  children,
  params,
}: WorkspaceLayoutProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <main
      className="relative isolate min-h-[calc(100dvh-4.65rem-1px)] scroll-mt-20 overflow-x-clip px-[clamp(0.75rem,2vw,1.8rem)] pt-[var(--workspace-padding-top)] pb-[var(--workspace-padding-bottom)] [--workspace-padding-top:clamp(1.5rem,3vw,2.5rem)] [--workspace-padding-bottom:clamp(2rem,4vw,3.5rem)] [--workspace-content-height:calc(100dvh-4.65rem-1px-var(--workspace-padding-top)-var(--workspace-padding-bottom))] min-[960px]:[&:has(>[data-workspace-sidebar])]:px-3"
      id="contenu-principal"
      tabIndex={-1}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[22rem] bg-[radial-gradient(circle_at_12%_0%,rgba(8,127,120,0.1),transparent_34%),linear-gradient(180deg,#fff8f1_0%,#fcfcfa_62%)]"
      />
      {children}
    </main>
  );
}
