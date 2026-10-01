"use client";

import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronRight,
  CircleAlert,
  MapPinned,
  PackageOpen,
  Settings2,
  Shapes,
  Stethoscope,
  UsersRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ProfileCompletion } from "@/components/workspace/profile-completion";
import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import {
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import {
  buildCompanyOverviewModel,
  type CompanyMembershipRole,
  type CompanyOverviewSection,
  type CompanyPresenceCounts,
  type CompanyVerificationStatus,
} from "@/domain/company-overview";
import type {
  CompletenessItem,
  ProviderProfileStatus,
} from "@/domain/provider-completeness";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const PRESENCE_ICONS = {
  categories: Shapes,
  services: Stethoscope,
  equipment: PackageOpen,
  branches: Building2,
  serviceAreas: MapPinned,
  contacts: UsersRound,
} as const;

type OverviewModel = ReturnType<typeof buildCompanyOverviewModel>;

export function CompanyOverviewDashboard({
  checklist,
  counts,
  profileStatus,
  verificationStatus,
  membershipRole,
  leadsHref,
  pipelineHref,
  busy,
  buildSectionHref,
  onSubmitForReview,
  onWithdrawFromReview,
}: {
  checklist: CompletenessItem[];
  counts: CompanyPresenceCounts;
  profileStatus: ProviderProfileStatus;
  verificationStatus: CompanyVerificationStatus;
  membershipRole: CompanyMembershipRole;
  leadsHref: string;
  pipelineHref: string;
  busy: boolean;
  buildSectionHref: (section: CompanyOverviewSection) => string;
  onSubmitForReview: () => void;
  onWithdrawFromReview: () => void;
}) {
  const t = useTranslations("provider");
  const verification = useTranslations("verification");
  const model = buildCompanyOverviewModel({
    checklist,
    counts,
    profileStatus,
    verificationStatus,
    membershipRole,
  });
  const operationalFirst = model.profileStatus === "published" && model.isComplete;
  const setup = (
    <SetupRegion
      buildSectionHref={buildSectionHref}
      busy={busy}
      checklist={checklist}
      model={model}
      onSubmitForReview={onSubmitForReview}
      onWithdrawFromReview={onWithdrawFromReview}
    />
  );
  const operations = (
    <OperationsRegion
      buildSectionHref={buildSectionHref}
      leadsHref={leadsHref}
      model={model}
      pipelineHref={pipelineHref}
    />
  );

  return (
    <div className="grid min-w-0 gap-4 min-[960px]:gap-5">
      <section
        aria-label={t("companyOverview.summaryLabel")}
        className="grid overflow-hidden rounded-xl border border-[#142d3214] bg-white min-[680px]:grid-cols-2 min-[1120px]:grid-cols-4"
      >
        <SummaryItem label={t("overviewProfileStatus")}>
          <ProviderStatusBadge status={model.profileStatus} />
        </SummaryItem>
        <SummaryItem label={t("nav.verification")}>
          <span className="text-sm font-[720] text-[#263f43]">
            {verification(`listingStatus.${model.verificationStatus}`)}
          </span>
        </SummaryItem>
        <SummaryItem label={t("companyOverview.presence.services")}>
          <strong className="text-xl font-[720] tabular-nums text-[#1b3034]">
            {counts.services}
          </strong>
        </SummaryItem>
        <SummaryItem label={t("completion")}>
          <div className="flex items-center gap-3">
            <strong className="text-xl font-[720] tabular-nums text-[#087f78]">
              {model.completionPercent}%
            </strong>
            <span className="text-xs text-[#60777b]">
              {t("companyOverview.completedCount", {
                done: model.completedItems,
                total: model.totalItems,
              })}
            </span>
          </div>
        </SummaryItem>
      </section>

      {operationalFirst ? operations : setup}
      {operationalFirst ? setup : operations}
    </div>
  );
}

function SetupRegion({
  checklist,
  model,
  busy,
  buildSectionHref,
  onSubmitForReview,
  onWithdrawFromReview,
}: {
  checklist: CompletenessItem[];
  model: OverviewModel;
  busy: boolean;
  buildSectionHref: (section: CompanyOverviewSection) => string;
  onSubmitForReview: () => void;
  onWithdrawFromReview: () => void;
}) {
  const t = useTranslations("provider");

  if (model.profileStatus === "published" && model.isComplete) {
    return (
      <section
        aria-labelledby="listing-ready-title"
        className="flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-xl border border-[#142d3214] bg-[#fbfcfa] p-4 min-[640px]:px-5"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eaf8f4] text-[#0f6b54]">
            <Check aria-hidden="true" size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[1rem] font-[720] text-[#1b3034]" id="listing-ready-title">
              {t("companyOverview.readyTitle")}
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#60777b]">
              {t("companyOverview.readyDescription")}
            </p>
          </div>
        </div>
        <Link className={secondaryButtonClassName} href={buildSectionHref("profile")}>
          {t("companyOverview.reviewProfile")}
          <ChevronRight aria-hidden="true" className="rtl:-scale-x-100" size={16} />
        </Link>
      </section>
    );
  }

  return (
    <div className="grid min-w-0 gap-4 min-[960px]:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)] min-[960px]:gap-5">
      <section
        aria-labelledby="profile-completion-title"
        className="min-w-0 rounded-xl border border-[#142d3214] bg-white p-4 min-[640px]:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.64rem] font-[760] tracking-[0.12em] text-[#087f78] uppercase">
              {t("companyOverview.setupEyebrow")}
            </p>
            <h2
              className="mt-1 text-balance text-[1.08rem] font-[720] tracking-[-0.02em] text-[#1b3034]"
              id="profile-completion-title"
            >
              {t("companyOverview.completionTitle")}
            </h2>
            <p className="mt-1 max-w-[44rem] text-sm leading-6 text-[#60777b]">
              {t(`statusHelp.${model.profileStatus}`)}
            </p>
          </div>
          <Settings2 aria-hidden="true" className="text-[#789094]" size={20} />
        </div>

        <div className="mt-5">
          <ProfileCompletion items={checklist} namespace="companyChecklist" />
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#142d3214] pt-4">
          {model.nextSection && model.canManageCompany ? (
            <Link className={primaryButtonClassName} href={buildSectionHref(model.nextSection)}>
              {t("continueSetup")}
              <ChevronRight aria-hidden="true" className="rtl:-scale-x-100" size={16} />
            </Link>
          ) : null}
          {model.canSubmitForReview ? (
            <button
              aria-busy={busy || undefined}
              className={secondaryButtonClassName}
              disabled={busy}
              onClick={onSubmitForReview}
              type="button"
            >
              {t("submitForReview")}
            </button>
          ) : null}
          {model.canWithdrawFromReview ? (
            <button
              aria-busy={busy || undefined}
              className={secondaryButtonClassName}
              disabled={busy}
              onClick={onWithdrawFromReview}
              type="button"
            >
              {t("withdrawReview")}
            </button>
          ) : null}
        </div>
      </section>

      <AttentionPanel buildSectionHref={buildSectionHref} model={model} />
    </div>
  );
}

function AttentionPanel({
  model,
  buildSectionHref,
}: {
  model: OverviewModel;
  buildSectionHref: (section: CompanyOverviewSection) => string;
}) {
  const t = useTranslations("provider");
  return (
    <section
      aria-labelledby="attention-needed-title"
      className="min-w-0 rounded-xl border border-[#142d3214] bg-[#fbfcfa] p-4 min-[640px]:p-5"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg",
            model.isComplete ? "bg-[#eaf8f4] text-[#0f6b54]" : "bg-[#fff6e8] text-[#8a5a12]",
          )}
        >
          {model.isComplete ? (
            <Check aria-hidden="true" size={18} />
          ) : (
            <CircleAlert aria-hidden="true" size={18} />
          )}
        </span>
        <div className="min-w-0">
          <h2 className="text-[1rem] font-[720] text-[#1b3034]" id="attention-needed-title">
            {model.isComplete
              ? t("companyOverview.readyTitle")
              : t("companyOverview.attentionTitle")}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#60777b]">
            {model.isComplete
              ? t("companyOverview.readyDescription")
              : t("companyOverview.attentionDescription")}
          </p>
        </div>
      </div>
      {!model.isComplete ? (
        <ul className="mt-4 grid divide-y divide-[#142d3214] border-y border-[#142d3214]">
          {model.incompleteItems.map((item) => (
            <li key={item.id}>
              {model.canManageCompany ? (
                <Link
                  className="flex min-h-11 w-full touch-manipulation items-center justify-between gap-3 py-2.5 text-start text-sm font-[650] text-[#405b60] no-underline transition-colors hover:text-[#087f78] focus-visible:outline-3 focus-visible:outline-[#087f7875] motion-reduce:transition-none"
                  href={buildSectionHref(item.section)}
                >
                  <span className="min-w-0 break-words">
                    {t(`companyChecklist.${item.id as "profile" | "category" | "offer" | "contact" | "place"}`)}
                  </span>
                  <ChevronRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
                </Link>
              ) : (
                <p className="flex min-h-11 items-center py-2.5 text-sm font-[650] text-[#405b60]">
                  {t(`companyChecklist.${item.id as "profile" | "category" | "offer" | "contact" | "place"}`)}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function OperationsRegion({
  model,
  leadsHref,
  pipelineHref,
  buildSectionHref,
}: {
  model: OverviewModel;
  leadsHref: string;
  pipelineHref: string;
  buildSectionHref: (section: CompanyOverviewSection) => string;
}) {
  const t = useTranslations("provider");
  return (
    <div
      className={cn(
        "grid min-w-0 gap-4 min-[960px]:gap-5",
        model.canAccessCrm && "min-[960px]:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]",
      )}
    >
      <section
        aria-labelledby="business-presence-title"
        className="min-w-0 rounded-xl border border-[#142d3214] bg-white p-4 min-[640px]:p-5"
      >
        <p className="text-[0.64rem] font-[760] tracking-[0.12em] text-[#087f78] uppercase">
          {t("companyOverview.presenceEyebrow")}
        </p>
        <h2
          className="mt-1 text-[1.08rem] font-[720] tracking-[-0.02em] text-[#1b3034]"
          id="business-presence-title"
        >
          {t("companyOverview.presenceTitle")}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#142d3214] bg-[#142d3214] min-[680px]:grid-cols-3">
          {model.presence.map((item) => {
            const Icon = PRESENCE_ICONS[item.id];
            const content = (
              <>
                <div className="flex items-center justify-between gap-2">
                  <Icon aria-hidden="true" className="text-[#789094] transition-colors group-hover:text-[#087f78] motion-reduce:transition-none" size={17} />
                  <strong className="text-lg font-[720] tabular-nums text-[#1b3034]">{item.count}</strong>
                </div>
                <p className="mt-3 break-words text-xs font-[680] text-[#567176]">
                  {t(`companyOverview.presence.${item.id}`)}
                </p>
              </>
            );
            return model.canManageCompany ? (
              <Link
                className="group min-w-0 bg-white p-3.5 text-start no-underline transition-colors hover:bg-[#f1faf7] focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-[#087f7875] motion-reduce:transition-none min-[640px]:p-4"
                href={buildSectionHref(item.section)}
                key={item.id}
              >
                {content}
              </Link>
            ) : (
              <div className="min-w-0 bg-white p-3.5 text-start min-[640px]:p-4" key={item.id}>
                {content}
              </div>
            );
          })}
        </div>
      </section>

      {model.canAccessCrm ? (
        <section
          aria-labelledby="crm-access-title"
          className="min-w-0 rounded-xl border border-[#087f7830] bg-white p-4 min-[640px]:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eaf8f4] text-[#087f78]">
              <UsersRound aria-hidden="true" size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-[0.64rem] font-[760] tracking-[0.12em] text-[#087f78] uppercase">
                {t("companyOverview.crmEyebrow")}
              </p>
              <h2 className="mt-1 text-[1.08rem] font-[720] tracking-[-0.02em] text-[#1b3034]" id="crm-access-title">
                {t("companyOverview.crmTitle")}
              </h2>
            </div>
          </div>
          <p className="mt-3 text-sm leading-6 text-[#60777b]">
            {model.membershipRole === "sales"
              ? t("companyOverview.crmSalesDescription")
              : t("companyOverview.crmManagerDescription")}
          </p>
          <div className="mt-5 grid gap-2">
            <Link className={primaryButtonClassName} href={leadsHref}>
              {t("companyOverview.openInbox")}
              <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" size={16} />
            </Link>
            <Link className={secondaryButtonClassName} href={pipelineHref}>
              {t("companyOverview.openPipeline")}
              <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" size={16} />
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SummaryItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-b border-[#142d3214] px-4 py-3.5 last:border-b-0 min-[680px]:[&:nth-child(odd)]:border-e min-[680px]:[&:nth-child(3)]:border-b-0 min-[1120px]:border-e min-[1120px]:border-b-0 min-[1120px]:last:border-e-0">
      <p className="text-[0.62rem] font-[760] tracking-[0.1em] text-[#60777b] uppercase">{label}</p>
      <div className="mt-2 min-h-8 min-w-0">{children}</div>
    </div>
  );
}
