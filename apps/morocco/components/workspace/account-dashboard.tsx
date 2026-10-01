"use client";

import {
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  CircleCheck,
  FileCheck2,
  Plus,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import {
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import type { Id } from "@/convex/_generated/dataModel";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

export type AccountDashboardActivity = {
  type: "professional" | "company";
  membershipId: string;
  professionalId?: Id<"professionals">;
  companyId?: Id<"companies">;
  slug: string;
  displayName: string;
  profileStatus: ProviderProfileStatus;
  role: string;
};

export type AccountDashboardUser = {
  displayName: string;
  email: string;
};

export type AccountDashboardContext = {
  hasAdminAccess: boolean;
  providerActivityCount: number;
};

export type AccountDashboardClaim = {
  claimId: string;
  type: "professional" | "company";
  displayName: string;
  status:
    | "pending_review"
    | "needs_more_information"
    | "approved"
    | "rejected"
    | "withdrawn"
    | "superseded";
};

const ACTIVE_CLAIM_STATUSES = new Set<AccountDashboardClaim["status"]>([
  "pending_review",
  "needs_more_information",
]);

const surfaceClassName =
  "rounded-xl border border-[#142d3214] bg-white shadow-[0_1px_2px_rgba(20,45,50,0.025)]";

/** Personal control center for every authenticated account. */
export function AccountDashboard({
  currentUser,
  activities,
  accountContext,
  claims,
}: {
  currentUser: AccountDashboardUser;
  activities: readonly AccountDashboardActivity[];
  accountContext: AccountDashboardContext;
  claims: readonly AccountDashboardClaim[] | undefined;
}) {
  const t = useTranslations("provider");
  const activeClaims = claims?.filter((claim) =>
    ACTIVE_CLAIM_STATUSES.has(claim.status),
  );

  return (
    <div className="mx-auto grid w-full max-w-[90rem] gap-6 min-[1024px]:gap-7">
      <header className="grid gap-2">
        <p className="text-[0.72rem] font-[740] tracking-[0.12em] text-[#087f78] uppercase">
          {t("hubGreeting", { name: currentUser.displayName })}
        </p>
        <h1 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.75rem,3vw,2.35rem)] leading-[1.08] font-[560] tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]">
          {t("hubTitle")}
        </h1>
        <p className="max-w-[44rem] text-[0.95rem] leading-6 text-[#567176] [text-wrap:pretty]">
          {t("hubLead")}
        </p>
      </header>

      <section aria-label={t("summaryLabel")}>
        <dl className="grid gap-3 min-[640px]:grid-cols-2 min-[1280px]:grid-cols-4">
          <SummaryItem
            icon={<CircleCheck />}
            label={t("summaryAccount")}
            value={t("active")}
          />
          <SummaryItem
            icon={<BriefcaseBusiness />}
            label={t("summaryWorkspaces")}
            numeric
            value={String(activities.length)}
          />
          <SummaryItem
            busy={claims === undefined}
            icon={<FileCheck2 />}
            label={t("summaryClaims")}
            value={
              activeClaims === undefined
                ? t("summaryLoading")
                : t("activeClaims", { count: activeClaims.length })
            }
          />
          <SummaryItem
            icon={<ShieldCheck />}
            label={t("summaryAdminAccess")}
            value={t(
              accountContext.hasAdminAccess
                ? "adminAccessAvailable"
                : "noAdminAccess",
            )}
          />
        </dl>
      </section>

      <section aria-labelledby="workspaces-title" className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[0.67rem] font-[760] tracking-[0.13em] text-[#087f78] uppercase">
              {t("workspaceSectionEyebrow")}
            </p>
            <h2
              className="mt-1 text-xl font-[730] tracking-[-0.025em] text-[#171d1f]"
              id="workspaces-title"
            >
              {t("myWorkspaces")}
            </h2>
          </div>
          <p className="text-sm text-[#6b8185]">
            {t("workspaceCount", { count: activities.length })}
          </p>
        </div>

        {activities.length > 0 ? (
          <ul
            aria-label={t("workspaceListLabel")}
            className="grid gap-3"
            role="list"
          >
            {activities.map((activity) => (
              <li key={activity.membershipId}>
                <WorkspaceRow activity={activity} />
              </li>
            ))}
          </ul>
        ) : (
          <div className={cn(surfaceClassName, "px-4 py-5 min-[640px]:px-5")}>
            <p className="font-[680] text-[#1b3034]">
              {t("activitiesEmptyLead")}
            </p>
            <p className="mt-1 text-sm leading-6 text-[#60777b]">
              {t("activitiesOptional")}
            </p>
          </div>
        )}
      </section>

      <div className="grid items-start gap-4 min-[900px]:grid-cols-2">
        <ClaimsPanel claims={claims} />
        <section
          aria-labelledby="account-title"
          className={cn(surfaceClassName, "p-4 min-[640px]:p-5")}
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e8f4f0] text-[#087f78]"
            >
              <UserRound size={18} />
            </span>
            <div>
              <h2 className="font-[730] text-[#171d1f]" id="account-title">
                {t("accountTitle")}
              </h2>
              <p className="text-xs font-[680] text-[#0f6b54]">{t("active")}</p>
            </div>
          </div>
          <div className="mt-4 min-w-0 border-t border-[#142d3210] pt-4">
            <p className="break-words text-sm font-[690] text-[#1b3034]">
              {currentUser.displayName}
            </p>
            <p className="mt-1 break-all text-sm text-[#60777b]" dir="auto">
              {currentUser.email}
            </p>
          </div>
          <Link
            className={cn(
              secondaryButtonClassName,
              "mt-4 w-full min-[480px]:w-fit",
            )}
            href={pathnames.workspaceAccount}
          >
            {t("accountSettings")}
          </Link>
        </section>
      </div>

      <section
        aria-labelledby="add-workspace-title"
        className={cn(surfaceClassName, "p-4 min-[640px]:p-5")}
      >
        <div>
          <p className="text-[0.67rem] font-[760] tracking-[0.13em] text-[#60777b] uppercase">
            {t("secondaryAction")}
          </p>
          <h2
            className="mt-1 text-lg font-[730] tracking-[-0.02em] text-[#171d1f]"
            id="add-workspace-title"
          >
            {t("addWorkspace")}
          </h2>
          <p className="mt-1 max-w-[48rem] text-sm leading-6 text-[#60777b]">
            {t("addWorkspaceLead")}
          </p>
        </div>
        <div className="mt-4 grid gap-2 min-[720px]:grid-cols-3">
          <WorkspaceAction
            href={`${pathnames.workspaceOnboarding}?type=professional`}
            icon={<Stethoscope />}
            label={t("createProfessionalWorkspace")}
          />
          <WorkspaceAction
            href={`${pathnames.workspaceOnboarding}?type=company`}
            icon={<Building2 />}
            label={t("createCompanyWorkspace")}
          />
          <WorkspaceAction
            href={pathnames.workspaceClaims}
            icon={<FileCheck2 />}
            label={t("claimExisting")}
          />
        </div>
      </section>
    </div>
  );
}

function SummaryItem({
  label,
  value,
  icon,
  numeric = false,
  busy = false,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  numeric?: boolean;
  busy?: boolean;
}) {
  return (
    <div
      aria-busy={busy || undefined}
      className={cn(
        surfaceClassName,
        "flex min-h-[6.25rem] items-start gap-3 p-4",
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e8f4f0] text-[#087f78] [&>svg]:size-[1.05rem]"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-[0.69rem] font-[740] tracking-[0.09em] text-[#60777b] uppercase">
          {label}
        </dt>
        <dd
          className={cn(
            "mt-2 break-words font-[730] text-[#173d3d]",
            numeric ? "text-2xl tabular-nums" : "text-[0.95rem]",
          )}
        >
          {value}
        </dd>
      </div>
    </div>
  );
}

function WorkspaceRow({ activity }: { activity: AccountDashboardActivity }) {
  const t = useTranslations("provider");
  const href =
    activity.type === "professional"
      ? pathnames.workspaceProfessional(activity.slug)
      : activity.role === "sales"
        ? pathnames.workspaceCompanyLeads(activity.slug)
        : pathnames.workspaceCompany(activity.slug);
  const ActivityIcon =
    activity.type === "professional" ? Stethoscope : Building2;

  return (
    <article
      className={cn(
        surfaceClassName,
        "grid min-w-0 gap-4 p-4 min-[640px]:grid-cols-[minmax(0,1fr)_auto] min-[640px]:items-center min-[640px]:p-5",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#087f7818] bg-[#f1f8f6] text-[#087f78]"
        >
          <ActivityIcon size={19} />
        </span>
        <div className="min-w-0">
          <h3 className="break-words text-[1.02rem] font-[730] text-[#171d1f]">
            {activity.displayName}
          </h3>
          <p className="mt-1 text-sm leading-5 text-[#60777b]">
            {t(
              activity.type === "professional"
                ? "typeProfessional"
                : "typeCompany",
            )}{" "}
            <span aria-hidden="true">·</span>{" "}
            {t(`role.${activity.role}` as never)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 min-[640px]:justify-end">
        <ProviderStatusBadge status={activity.profileStatus} />
        <Link
          className={cn(primaryButtonClassName, "w-full min-[480px]:w-auto")}
          href={href}
        >
          {t("openWorkspace")}
          <ArrowUpRight
            aria-hidden="true"
            className="rtl:-scale-x-100"
            size={15}
          />
        </Link>
      </div>
    </article>
  );
}

function ClaimsPanel({
  claims,
}: {
  claims: readonly AccountDashboardClaim[] | undefined;
}) {
  const t = useTranslations("provider");
  const claimsT = useTranslations("claims");
  const activeClaims = claims?.filter((claim) =>
    ACTIVE_CLAIM_STATUSES.has(claim.status),
  );
  const latestClaim = activeClaims?.[0];

  return (
    <section
      aria-labelledby="claims-title"
      className={cn(surfaceClassName, "p-4 min-[640px]:p-5")}
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e8f4f0] text-[#087f78]"
        >
          <FileCheck2 size={18} />
        </span>
        <h2 className="font-[730] text-[#171d1f]" id="claims-title">
          {t("myClaims")}
        </h2>
      </div>
      <div
        aria-live="polite"
        className="mt-4 min-h-11 border-t border-[#142d3210] pt-4"
      >
        {claims === undefined ? (
          <p className="text-sm text-[#60777b]">{claimsT("loadingClaims")}</p>
        ) : latestClaim ? (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-[690] text-[#1b3034]">
                {latestClaim.displayName}
              </p>
              <p className="mt-1 text-xs text-[#60777b]">
                {claimsT(`type.${latestClaim.type}`)}
              </p>
            </div>
            <span className="rounded-full border border-[#b7d0f0] bg-[#eef6ff] px-2.5 py-1 text-xs font-[700] text-[#1d4f91]">
              {claimsT(`status.${latestClaim.status}`)}
            </span>
          </div>
        ) : (
          <p className="text-sm leading-6 text-[#60777b]">
            {t("noActiveClaims")}
          </p>
        )}
      </div>
      <Link
        className={cn(
          secondaryButtonClassName,
          "mt-4 w-full min-[480px]:w-fit",
        )}
        href={pathnames.workspaceClaims}
      >
        {t("viewClaims")}
      </Link>
    </section>
  );
}

function WorkspaceAction({
  href,
  icon,
  label,
}: {
  href: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <Link
      className="group flex min-h-12 touch-manipulation items-center gap-3 rounded-lg border border-[#142d3218] bg-[#fbfcfa] px-3.5 py-3 text-sm font-[680] text-[#29464b] no-underline transition-[border-color,background-color,color] duration-150 hover:border-[#087f7850] hover:bg-[#f1f8f6] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none"
      href={href}
    >
      <span
        aria-hidden="true"
        className="shrink-0 text-[#087f78] [&>svg]:size-[1.05rem]"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 break-words">{label}</span>
      <Plus aria-hidden="true" className="shrink-0" size={15} />
    </Link>
  );
}
