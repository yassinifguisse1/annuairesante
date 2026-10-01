import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import {
  AdminOverviewDashboard,
  type AdminOverviewCopy,
} from "@/components/workspace/admin-overview-dashboard";
import { DashboardShell } from "@/components/workspace/dashboard-shell";
import { api } from "@/convex/_generated/api";
import { buildAdminNavigation } from "@/domain/admin-navigation";
import { type AnalyticsRange, projectRecentAdminLeads } from "@/domain/admin-overview";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type WorkspacePageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ range?: string }>;
};

export async function generateMetadata({ params }: WorkspacePageProps): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "workspace" });
  return {
    title: t("admin.metaTitle"),
    description: t("admin.description"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminWorkspacePage({ params, searchParams }: WorkspacePageProps) {
  const locale = requireAppLocale((await params).locale);
  setRequestLocale(locale);
  const requestedRange = (await searchParams).range;
  const range: AnalyticsRange = requestedRange === "6_months" ? "6_months" : "12_months";
  const token = await convexAuthNextjsToken();

  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const [adminAccess, authorization] = await Promise.all([
    fetchQuery(api.authorization.queries.getMyAdminAccess, {}, { token }).catch(() => null),
    fetchQuery(api.authorization.queries.getMyAuthorization, {}, { token }).catch(() => null),
  ]);
  const t = await getTranslations({ locale, namespace: "workspace" });
  const permissionKeys = authorization?.permissionKeys ?? [];

  if (adminAccess === null || !permissionKeys.includes("admin.analytics.read")) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#9b2c2c24] bg-white p-6 shadow-[0_1px_2px_rgba(20,45,50,0.04)] min-[640px]:p-8">
        <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#9b2c2c] uppercase">{t("admin.deniedEyebrow")}</p>
        <h1 className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,4vw,2.5rem)] leading-[1.05] font-medium tracking-[-0.045em] text-[#171d1f] [text-wrap:balance]">{t("admin.deniedTitle")}</h1>
        <p className="mt-3 max-w-[42rem] text-[1.02rem] leading-7 text-[#29464b] [text-wrap:pretty]">{t("admin.deniedDescription")}</p>
        <Link className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full border border-[#142d3220] bg-white px-5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]" href={pathnames.workspaceHome}>{t("admin.returnToAccount")}</Link>
      </div>
    );
  }

  const permissions = new Set(permissionKeys);
  const leadOversightHref = buildAdminNavigation(permissionKeys)
    .flatMap((group) => group.items)
    .find((item) => item.key === "leads")?.href;

  const [overview, providerGrowth, leadVolume, leads] = await Promise.all([
    fetchQuery(api.adminAnalytics.queries.getOverview, {}, { token }),
    fetchQuery(api.adminAnalytics.queries.getProviderGrowth, { range }, { token }),
    fetchQuery(api.adminAnalytics.queries.getLeadVolume, { range }, { token }),
    permissions.has("admin.leads.review")
      ? fetchQuery(api.leads.adminQueries.listAdminLeadOversight, { paginationOpts: { cursor: null, numItems: 5 } }, { token })
      : undefined,
  ]);

  const leadT = await getTranslations({ locale, namespace: "adminLeads" });
  const leadStatuses = ["new", "contacted", "qualified", "in_progress", "won", "lost"] as const;
  const leadSources = ["professional_profile", "company_profile", "professional_directory", "company_directory", "home_care_service", "medical_equipment", "city", "other"] as const;
  const copy: AdminOverviewCopy = {
    ranges: { "6_months": t("admin.dashboard.ranges.6_months"), "12_months": t("admin.dashboard.ranges.12_months") },
    kpis: {
      professionals: t("admin.dashboard.kpis.professionals"),
      companies: t("admin.dashboard.kpis.companies"),
      leads: t("admin.dashboard.kpis.leads"),
      pendingVerification: t("admin.dashboard.kpis.pendingVerification"),
    },
    kpiCaptions: {
      professionals: t("admin.dashboard.kpiCaptions.professionals"),
      companies: t("admin.dashboard.kpiCaptions.companies"),
      leads: t("admin.dashboard.kpiCaptions.leads"),
      pendingVerification: t("admin.dashboard.kpiCaptions.pendingVerification"),
    },
    providerGrowthTitle: t("admin.dashboard.providerGrowthTitle"),
    providerGrowthDescription: t("admin.dashboard.providerGrowthDescription"),
    totalProviders: t("admin.dashboard.totalProviders"),
    createdInPeriod: (count) => t("admin.dashboard.createdInPeriod", { count }),
    providerCompositionTitle: t("admin.dashboard.providerCompositionTitle"),
    publishedProviders: t("admin.dashboard.publishedProviders"),
    verifiedProviders: t("admin.dashboard.verifiedProviders"),
    leadActivityTitle: t("admin.dashboard.leadActivityTitle"),
    leadActivityDescription: t("admin.dashboard.leadActivityDescription"),
    providerHealthTitle: t("admin.dashboard.providerHealthTitle"),
    providerHealthDescription: t("admin.dashboard.providerHealthDescription"),
    publishedRate: t("admin.dashboard.publishedRate"),
    publishedRatio: t("admin.dashboard.publishedRatio", {
      published: overview.providers.professionals.published + overview.providers.companies.published,
      total: overview.providers.professionals.total + overview.providers.companies.total,
    }),
    pipelineTitle: t("admin.dashboard.pipelineTitle"),
    pipelineDescription: t("admin.dashboard.pipelineDescription"),
    recentLeadsTitle: t("admin.dashboard.leadsTitle"),
    recentLeadsDescription: t("admin.dashboard.leadsDescription"),
    leadsPrivacy: t("admin.dashboard.leadsPrivacy"),
    leadsEmpty: t("admin.dashboard.leadsEmpty"),
    viewAllLeads: t("admin.dashboard.viewAllLeads"),
    professionals: t("admin.dashboard.scope.professional"),
    companies: t("admin.dashboard.scope.company"),
    leadType: { professional: leadT("targetType.professional"), company: leadT("targetType.company") },
    leadStatus: Object.fromEntries(leadStatuses.map((status) => [status, leadT(`status.${status}`)])),
    leadSource: Object.fromEntries(leadSources.map((source) => [source, leadT(`source.${source}`)])),
    columns: {
      provider: t("admin.dashboard.columns.provider"), type: t("admin.dashboard.columns.type"), status: t("admin.dashboard.columns.status"), source: t("admin.dashboard.columns.source"), received: t("admin.dashboard.columns.received"),
    },
  };

  return (
    <DashboardShell
      actions={
        <nav aria-label={t("admin.dashboard.rangeLabel")} className="inline-flex rounded-[0.85rem] bg-white p-1 shadow-[0_1px_2px_rgba(20,45,50,0.04)] ring-1 ring-inset ring-[#142d3218]">
          {(["6_months", "12_months"] as const).map((option) => (
            <Link
              aria-current={range === option ? "page" : undefined}
              className={`inline-flex min-h-11 touch-manipulation items-center rounded-[0.65rem] px-3 text-xs font-[740] no-underline transition-[background-color,color,scale] duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96] ${range === option ? "bg-[#087f78] text-white" : "text-[#526b6f] hover:bg-[#eefaf7]"}`}
              href={`?range=${option}`}
              key={option}
            >
              {copy.ranges[option]}
            </Link>
          ))}
        </nav>
      }
      description={t("admin.overviewDescription")}
      eyebrow={t("admin.eyebrow")}
      title={t("admin.overviewTitle")}
    >
      <AdminOverviewDashboard
        copy={copy}
        leadVolume={leadVolume}
        leadOversightHref={leadOversightHref}
        locale={locale}
        overview={overview}
        providerGrowth={providerGrowth}
        recentLeads={projectRecentAdminLeads(leads)}
      />
    </DashboardShell>
  );
}
