import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { api } from "@/convex/_generated/api";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type WorkspacePageProps = {
  params: Promise<{ locale: string }>;
};

const ADMIN_SECTION_KEYS = [
  "overview",
  "professionals",
  "companies",
  "verification",
  "crm",
  "content",
  "teamAccess",
  "audit",
  "claims",
] as const;

export async function generateMetadata({
  params,
}: WorkspacePageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "workspace" });

  return {
    title: t("admin.metaTitle"),
    description: t("admin.description"),
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function AdminWorkspacePage({
  params,
}: WorkspacePageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();

  if (!token) {
    redirect(`/${locale}${pathnames.signIn}` as Route);
  }

  const [adminAccess, authorization] = await Promise.all([
    fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch(
      () => null,
    ),
    fetchQuery(
      api.authorization.queries.getMyAuthorization,
      {},
      { token },
    ).catch(() => null),
  ]);
  const t = await getTranslations({ locale, namespace: "workspace" });

  if (adminAccess === null) {
    return (
      <AdminFrame>
        <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#9b2c2c] uppercase">
          {t("admin.deniedEyebrow")}
        </p>
        <h1 className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,4vw,2.5rem)] leading-[1.05] font-medium tracking-[-0.045em] text-[#171d1f] [text-wrap:balance]">
          {t("admin.deniedTitle")}
        </h1>
        <p className="mt-3 max-w-[42rem] text-[1.02rem] leading-7 text-[#29464b] [text-wrap:pretty]">
          {t("admin.deniedDescription")}
        </p>
        <Link
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full border border-[#142d3220] bg-white px-5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
          href={pathnames.workspaceHome}
        >
          {t("admin.returnToAccount")}
        </Link>
      </AdminFrame>
    );
  }

  return (
    <AdminFrame>
      <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
        {t("admin.eyebrow")}
      </p>
      <h1 className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,5vw,3rem)] leading-[1.02] font-medium tracking-[-0.05em] text-[#171d1f] [text-wrap:balance]">
        {t("admin.title")}
      </h1>
      <p className="mt-3 max-w-[46rem] text-[1.02rem] leading-7 text-[#29464b] [text-wrap:pretty]">
        {t("admin.description")}
      </p>

      <dl className="mt-7 grid gap-4 rounded-2xl border border-[#087f7818] bg-[#f4fbf9] px-5 py-5 min-[560px]:grid-cols-2">
        <div>
          <dt className="text-[0.72rem] font-bold tracking-[0.11em] text-[#567176] uppercase">
            {t("admin.authenticatedAs")}
          </dt>
          <dd className="mt-1.5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold text-[#171d1f]">
            {adminAccess.displayName}
          </dd>
        </div>
        <div>
          <dt className="text-[0.72rem] font-bold tracking-[0.11em] text-[#567176] uppercase">
            {t("admin.accessLabel")}
          </dt>
          <dd className="mt-1.5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold text-[#09645f]">
            {adminAccess.accessLevel === "platform_owner"
              ? t("admin.accessPlatformOwner")
              : t("admin.accessAdminWorker")}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="admin-sections" className="mt-9">
        <h2
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold tracking-[-0.025em] text-[#171d1f]"
          id="admin-sections"
        >
          {t("admin.navigationTitle")}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#567176]">
          {t("admin.navigationDescription")}
        </p>
        <ul className="mt-5 grid gap-3 min-[560px]:grid-cols-2">
          {ADMIN_SECTION_KEYS.filter((section) => {
            if (section === "claims") {
              return authorization?.permissionKeys.includes("claims.manage");
            }
            if (section === "verification") {
              return authorization?.permissionKeys.includes(
                "admin.verification.review",
              );
            }
            return true;
          }).map((section) => (
            <li
              className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#142d3212] bg-[#fcfcfa] px-4 py-3"
              key={section}
            >
              <span className="text-sm font-bold text-[#29464b]">
                {t(`admin.sections.${section}`)}
              </span>
              {section === "claims" ? (
                <Link
                  className="shrink-0 text-[0.68rem] font-bold tracking-[0.08em] text-[#09645f] uppercase underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href={pathnames.workspaceAdminClaims}
                >
                  {t("admin.open")}
                </Link>
              ) : section === "verification" ? (
                <Link
                  className="shrink-0 text-[0.68rem] font-bold tracking-[0.08em] text-[#09645f] uppercase underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href={pathnames.workspaceAdminVerification}
                >
                  {t("admin.open")}
                </Link>
              ) : section === "professionals" &&
                authorization?.permissionKeys.includes(
                  "professionals.publish",
                ) ? (
                <Link
                  className="shrink-0 text-[0.68rem] font-bold tracking-[0.08em] text-[#09645f] uppercase underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                  href={pathnames.workspaceAdminProfessionals}
                >
                  {t("admin.open")}
                </Link>
              ) : (
                <span className="shrink-0 text-[0.68rem] font-bold tracking-[0.08em] text-[#6b8185] uppercase">
                  {t("admin.comingSoon")}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <Link
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full border border-[#142d3220] bg-white px-5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href={pathnames.workspaceHome}
      >
        {t("admin.returnToAccount")}
      </Link>
    </AdminFrame>
  );
}

function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <main
      className="relative isolate overflow-hidden px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)] pb-[clamp(3rem,6vw,5rem)]"
      id="contenu-principal"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(circle_at_12%_0%,rgba(8,127,120,0.12),transparent_34%),linear-gradient(180deg,#fff8f1_0%,#fcfcfa_68%)]"
      />
      <div className="mx-auto w-full max-w-[52rem] overflow-hidden rounded-[1.6rem] border border-[#142d3212] bg-white/95 px-5 py-8 shadow-[0_24px_70px_rgba(35,65,67,0.1)] min-[640px]:px-8 min-[640px]:py-10">
        {children}
      </div>
    </main>
  );
}
