import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import type { ReactNode } from "react";

import { ProviderGrowthAreaChart } from "@/components/workspace/provider-growth-area-chart";
import type {
  AdminAnalyticsOverview,
  AdminRecentLead,
  AnalyticsRange,
  LeadVolumeSeries,
  ProviderGrowthSeries,
} from "@/domain/admin-overview";
import { formatDate, formatTime } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";

type AdminOverviewCopy = {
  ranges: Record<AnalyticsRange, string>;
  kpis: {
    professionals: string;
    companies: string;
    leads: string;
    pendingVerification: string;
  };
  kpiCaptions: {
    professionals: string;
    companies: string;
    leads: string;
    pendingVerification: string;
  };
  providerGrowthTitle: string;
  providerGrowthDescription: string;
  totalProviders: string;
  createdInPeriod: (count: number) => string;
  providerCompositionTitle: string;
  publishedProviders: string;
  verifiedProviders: string;
  leadActivityTitle: string;
  leadActivityDescription: string;
  providerHealthTitle: string;
  providerHealthDescription: string;
  publishedRate: string;
  publishedRatio: string;
  pipelineTitle: string;
  pipelineDescription: string;
  recentLeadsTitle: string;
  recentLeadsDescription: string;
  leadsPrivacy: string;
  leadsEmpty: string;
  viewAllLeads: string;
  professionals: string;
  companies: string;
  leadStatus: Record<string, string>;
  leadType: Record<"professional" | "company", string>;
  leadSource: Record<string, string>;
  columns: {
    provider: string;
    type: string;
    status: string;
    source: string;
    received: string;
  };
};

type AdminOverviewDashboardProps = {
  copy: AdminOverviewCopy;
  locale: AppLocale;
  overview: AdminAnalyticsOverview;
  providerGrowth: ProviderGrowthSeries;
  leadVolume: LeadVolumeSeries;
  recentLeads: AdminRecentLead[];
  leadOversightHref?: string | undefined;
};

const cardClass =
  "min-w-0 rounded-[1.15rem] bg-white shadow-[0_1px_2px_rgba(20,45,50,0.035),0_12px_32px_rgba(20,45,50,0.045)] ring-1 ring-inset ring-[#142d3212]";

function formatNumber(value: number, locale: AppLocale) {
  return new Intl.NumberFormat(locale).format(value);
}

function formatPercent(value: number, locale: AppLocale) {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatMonth(timestamp: number, locale: AppLocale) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  }).format(timestamp);
}

function SectionHeader({
  title,
  description,
  id,
  action,
}: {
  title: string;
  description: string;
  id: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-4">
      <div className="min-w-0">
        <h2
          className="text-pretty text-[0.98rem] font-[760] tracking-[-0.022em] text-[#183438]"
          id={id}
        >
          {title}
        </h2>
        <p className="mt-1 max-w-[48rem] text-pretty text-[0.72rem] leading-[1.15rem] text-[#60777b]">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}

function AdminKpiCard({
  caption,
  icon: Icon,
  label,
  locale,
  value,
}: {
  caption: string;
  icon: typeof Stethoscope;
  label: string;
  locale: AppLocale;
  value: number;
}) {
  return (
    <div className={`${cardClass} relative min-h-[9.25rem] overflow-hidden p-4 sm:p-[1.15rem]`}>
      <dt className="max-w-[80%] text-[0.68rem] font-[760] tracking-[0.085em] text-[#60777b] uppercase">
        {label}
      </dt>
      <span
        aria-hidden="true"
        className="absolute top-4 grid size-9 place-items-center rounded-[0.78rem] bg-[#e8f4f0] text-[#087f78] end-4"
      >
        <Icon size={17} strokeWidth={1.8} />
      </span>
      <dd className="mt-5 text-[clamp(1.8rem,4vw,2.45rem)] leading-none font-[690] tracking-[-0.05em] tabular-nums text-[#17383a]">
        {formatNumber(value, locale)}
      </dd>
      <p className="mt-2 text-[0.72rem] leading-5 text-[#73868a]">{caption}</p>
    </div>
  );
}

function ProviderComposition({ copy, locale, overview }: { copy: AdminOverviewCopy; locale: AppLocale; overview: AdminAnalyticsOverview }) {
  const professionals = overview.providers.professionals;
  const companies = overview.providers.companies;
  const items = [
    { label: copy.professionals, value: professionals.total, color: "bg-[#087f78]" },
    { label: copy.companies, value: companies.total, color: "bg-[#c88743]" },
    { label: copy.publishedProviders, value: professionals.published + companies.published, color: "bg-[#4f9f72]" },
    { label: copy.verifiedProviders, value: professionals.verification.fullyVerified + companies.verification.fullyVerified, color: "bg-[#6a7f96]" },
  ];
  return <div className="mt-4 rounded-[0.95rem] bg-[#f8faf9] p-3 ring-1 ring-inset ring-[#142d320f]">
    <p className="px-1 text-[0.65rem] font-[760] tracking-[0.1em] text-[#60777b] uppercase">{copy.providerCompositionTitle}</p>
    <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[0.72rem] bg-[#dfe9e6] sm:grid-cols-4">
      {items.map((item) => <div className="relative min-w-0 bg-white px-3 py-3.5" key={item.label}><dt className="truncate text-[0.67rem] font-[650] text-[#60777b]" title={item.label}>{item.label}</dt><dd className="mt-1 text-lg font-[760] tabular-nums text-[#1b3034]">{formatNumber(item.value, locale)}</dd><span aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-[3px] ${item.color}`} /></div>)}
    </dl>
  </div>;
}

function LeadActivityChart({ locale, series }: { locale: AppLocale; series: LeadVolumeSeries }) {
  const maximum = Math.max(1, ...series.buckets.map((bucket) => bucket.leads));
  return <>
    <div className="mt-5 flex h-48 items-end gap-1.5 border-b border-[#dfe9e6] px-1" dir="ltr" aria-hidden="true">
      {series.buckets.map((bucket) => <div className="group flex h-full min-w-0 flex-1 flex-col justify-end" key={bucket.period} title={`${formatMonth(bucket.startAt, locale)}: ${formatNumber(bucket.leads, locale)}`}><div className="relative flex flex-1 items-end"><span className="absolute inset-x-0 -top-0.5 truncate text-center text-[0.58rem] font-[700] tabular-nums text-[#526b6f] opacity-0 transition-opacity duration-150 group-hover:opacity-100">{formatNumber(bucket.leads, locale)}</span><div className="w-full min-w-1.5 rounded-t-[0.45rem] bg-[#80bdb4] transition-[background-color] duration-150 group-hover:bg-[#087f78]" style={{ height: bucket.leads === 0 ? "2px" : `${Math.max(4, (bucket.leads / maximum) * 100)}%` }} /></div><span className="mt-2 truncate pb-2 text-center text-[0.58rem] text-[#6b8185]">{formatMonth(bucket.startAt, locale)}</span></div>)}
    </div>
    <ul className="sr-only">{series.buckets.map((bucket) => <li key={bucket.period}>{`${formatMonth(bucket.startAt, locale)}: ${formatNumber(bucket.leads, locale)}`}</li>)}</ul>
  </>;
}

function PlatformHealthGauge({ copy, locale, overview }: { copy: AdminOverviewCopy; locale: AppLocale; overview: AdminAnalyticsOverview }) {
  const total = overview.providers.professionals.total + overview.providers.companies.total;
  const published = overview.providers.professionals.published + overview.providers.companies.published;
  const ratio = total === 0 ? 0 : published / total;
  const circumference = 2 * Math.PI * 54;
  const progress = circumference * Math.min(1, ratio);
  return <div className="mt-4 grid justify-items-center"><div className="relative size-44" role="img" aria-label={`${copy.publishedRate}: ${formatPercent(ratio, locale)}. ${copy.publishedRatio}`}><svg aria-hidden="true" className="size-full -rotate-90" viewBox="0 0 128 128"><circle cx="64" cy="64" fill="none" r="54" stroke="#e5eeeb" strokeWidth="11" /><circle cx="64" cy="64" fill="none" r="54" stroke="#38a27d" strokeDasharray={`${progress} ${circumference - progress}`} strokeLinecap="round" strokeWidth="11" /></svg><div className="absolute inset-0 grid place-content-center text-center"><strong className="text-[2rem] leading-none font-[710] tracking-[-0.05em] tabular-nums text-[#17383a]">{formatPercent(ratio, locale)}</strong><span className="mt-2 max-w-24 text-[0.68rem] font-[680] leading-4 text-[#60777b]">{copy.publishedRate}</span></div></div><p className="mt-1 text-center text-[0.72rem] tabular-nums text-[#73868a]">{copy.publishedRatio}</p></div>;
}

function LeadPipelineWidget({ copy, locale, overview }: { copy: AdminOverviewCopy; locale: AppLocale; overview: AdminAnalyticsOverview }) {
  const pipeline = [["new", overview.leads.new], ["contacted", overview.leads.contacted], ["qualified", overview.leads.qualified], ["in_progress", overview.leads.inProgress], ["won", overview.leads.won], ["lost", overview.leads.lost]] as const;
  const maximum = Math.max(1, ...pipeline.map(([, value]) => value));
  return <dl className="mt-5 grid gap-3.5">{pipeline.map(([status, value]) => <div key={status}><div className="mb-1.5 flex justify-between gap-3 text-[0.7rem]"><dt className="min-w-0 truncate font-[680] text-[#526b6f]">{copy.leadStatus[status] ?? status}</dt><dd className="font-[760] tabular-nums text-[#1b3034]">{formatNumber(value, locale)}</dd></div><div className="h-1.5 overflow-hidden rounded-full bg-[#e7efed]"><div className="h-full rounded-full bg-[#087f78]" style={{ width: `${(value / maximum) * 100}%` }} /></div></div>)}</dl>;
}

function RecentLeadActivity({ copy, locale, recentLeads, leadOversightHref }: { copy: AdminOverviewCopy; locale: AppLocale; recentLeads: AdminRecentLead[]; leadOversightHref?: string | undefined }) {
  const action = leadOversightHref ? <Link className="inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-1.5 rounded-[0.7rem] px-2.5 text-[0.7rem] font-[740] text-[#09645f] no-underline transition-[background-color,color,scale] duration-150 hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96]" href={leadOversightHref}>{copy.viewAllLeads}<ArrowUpRight aria-hidden="true" className="rtl:-rotate-90" size={14} strokeWidth={2} /></Link> : undefined;
  return <section aria-labelledby="recent-leads-title" className={`${cardClass} overflow-hidden md:col-start-1 md:row-start-3 md:row-span-2`}>
    <div className="border-b border-[#142d3212] p-4 sm:px-5 sm:py-[1.15rem]"><SectionHeader action={action} description={copy.recentLeadsDescription} id="recent-leads-title" title={copy.recentLeadsTitle} /></div>
    {recentLeads.length === 0 ? <p className="px-5 py-10 text-sm text-[#60777b]">{copy.leadsEmpty}</p> : <>
      <ul className="divide-y divide-[#142d3212] xl:hidden">{recentLeads.map((lead) => <li className="p-4" key={lead.id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-[720] text-[#1b3034]">{lead.provider.displayName}</p><p className="mt-1 text-xs text-[#60777b]">{copy.leadType[lead.targetType]} · {copy.leadSource[lead.source] ?? lead.source}</p></div><span className="shrink-0 rounded-full bg-[#eefaf7] px-2 py-1 text-[0.66rem] font-[740] text-[#09645f] ring-1 ring-inset ring-[#087f7829]">{copy.leadStatus[lead.status] ?? lead.status}</span></div><time className="mt-3 block text-xs text-[#60777b]" dateTime={new Date(lead.createdAt).toISOString()}>{formatDate(lead.createdAt, locale, { day: "numeric", month: "short", timeZone: "Africa/Casablanca" })} · {formatTime(lead.createdAt, locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" })}</time></li>)}</ul>
      <div className="hidden overflow-x-auto xl:block"><table className="w-full border-collapse text-start text-[0.78rem]"><caption className="sr-only">{copy.recentLeadsDescription}</caption><thead><tr className="border-b border-[#142d3212] text-[0.61rem] font-[760] tracking-[0.08em] text-[#60777b] uppercase"><th className="px-5 py-3 text-start" scope="col">{copy.columns.provider}</th><th className="px-3 py-3 text-start" scope="col">{copy.columns.type}</th><th className="px-3 py-3 text-start" scope="col">{copy.columns.status}</th><th className="px-3 py-3 text-start" scope="col">{copy.columns.source}</th><th className="px-5 py-3 text-start" scope="col">{copy.columns.received}</th></tr></thead><tbody>{recentLeads.map((lead) => <tr className="border-b border-[#142d320d] last:border-b-0 hover:bg-[#f9fbfa]" key={lead.id}><th className="max-w-52 px-5 py-3.5 text-start font-[690] text-[#1b3034]" scope="row"><span className="block truncate">{lead.provider.displayName}</span></th><td className="px-3 py-3.5 text-[#526b6f]">{copy.leadType[lead.targetType]}</td><td className="px-3 py-3.5"><span className="inline-flex rounded-full bg-[#eefaf7] px-2 py-1 text-[0.64rem] font-[740] text-[#09645f] ring-1 ring-inset ring-[#087f7829]">{copy.leadStatus[lead.status] ?? lead.status}</span></td><td className="px-3 py-3.5 text-[#526b6f]">{copy.leadSource[lead.source] ?? lead.source}</td><td className="whitespace-nowrap px-5 py-3.5 text-[#526b6f]"><time dateTime={new Date(lead.createdAt).toISOString()}>{formatDate(lead.createdAt, locale, { day: "numeric", month: "short", timeZone: "Africa/Casablanca" })} · {formatTime(lead.createdAt, locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" })}</time></td></tr>)}</tbody></table></div>
    </>}
    <p className="border-t border-[#142d3212] bg-[#fbfcfa] px-4 py-3 text-[0.68rem] leading-5 text-[#60777b] sm:px-5"><ShieldCheck aria-hidden="true" className="me-1.5 inline text-[#087f78]" size={13} strokeWidth={1.8} />{copy.leadsPrivacy}</p>
  </section>;
}

export function AdminOverviewDashboard({ copy, locale, overview, providerGrowth, leadVolume, recentLeads, leadOversightHref }: AdminOverviewDashboardProps) {
  const totalProviders = overview.providers.professionals.total + overview.providers.companies.total;
  const createdInPeriod = providerGrowth.buckets.reduce((total, bucket) => total + bucket.professionals + bucket.companies, 0);
  const kpis = [
    { key: "professionals", label: copy.kpis.professionals, caption: copy.kpiCaptions.professionals, value: overview.providers.professionals.total, icon: Stethoscope },
    { key: "companies", label: copy.kpis.companies, caption: copy.kpiCaptions.companies, value: overview.providers.companies.total, icon: Building2 },
    { key: "leads", label: copy.kpis.leads, caption: copy.kpiCaptions.leads, value: overview.leads.total, icon: UsersRound },
    { key: "pendingVerification", label: copy.kpis.pendingVerification, caption: copy.kpiCaptions.pendingVerification, value: overview.operations.pendingVerification.total, icon: BadgeCheck },
  ] as const;
  return <div className="grid min-w-0 gap-4">
    <dl className="grid gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">{kpis.map((kpi) => <AdminKpiCard {...kpi} locale={locale} key={kpi.key} />)}</dl>
    <div className="grid min-w-0 items-start gap-4 md:grid-cols-[minmax(0,1.55fr)_minmax(15.5rem,0.75fr)]">
      <section aria-labelledby="provider-growth-title" className={`${cardClass} p-4 sm:p-5 md:col-start-1 md:row-span-2`}><SectionHeader description={copy.providerGrowthDescription} id="provider-growth-title" title={copy.providerGrowthTitle} /><div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[9.5rem_minmax(0,1fr)] xl:items-end"><div className="rounded-[0.95rem] bg-[#f3f8f6] p-4 ring-1 ring-inset ring-[#142d320f]"><TrendingUp aria-hidden="true" className="text-[#087f78]" size={19} strokeWidth={1.8} /><p className="mt-7 text-[0.66rem] font-[750] tracking-[0.08em] text-[#60777b] uppercase">{copy.totalProviders}</p><p className="mt-1 text-[2.2rem] leading-none font-[700] tracking-[-0.055em] tabular-nums text-[#17383a]">{formatNumber(totalProviders, locale)}</p><p className="mt-3 text-[0.7rem] leading-5 text-[#60777b]">{copy.createdInPeriod(createdInPeriod)}</p></div><ProviderGrowthAreaChart companyLabel={copy.companies} description={copy.providerGrowthDescription} locale={locale} professionalLabel={copy.professionals} series={providerGrowth} title={copy.providerGrowthTitle} /></div><ProviderComposition copy={copy} locale={locale} overview={overview} /></section>
      <section aria-labelledby="lead-activity-title" className={`${cardClass} p-4 sm:p-5 md:col-start-2`}><SectionHeader description={copy.leadActivityDescription} id="lead-activity-title" title={copy.leadActivityTitle} /><LeadActivityChart locale={locale} series={leadVolume} /></section>
      <section aria-labelledby="provider-health-title" className={`${cardClass} p-4 sm:p-5 md:col-start-2`}><SectionHeader description={copy.providerHealthDescription} id="provider-health-title" title={copy.providerHealthTitle} /><PlatformHealthGauge copy={copy} locale={locale} overview={overview} /></section>
      <RecentLeadActivity copy={copy} leadOversightHref={leadOversightHref} locale={locale} recentLeads={recentLeads} />
      <section aria-labelledby="lead-pipeline-title" className={`${cardClass} p-4 sm:p-5 md:col-start-2 md:row-start-3`}><SectionHeader description={copy.pipelineDescription} id="lead-pipeline-title" title={copy.pipelineTitle} /><LeadPipelineWidget copy={copy} locale={locale} overview={overview} /></section>
    </div>
  </div>;
}

export type { AdminOverviewCopy };
