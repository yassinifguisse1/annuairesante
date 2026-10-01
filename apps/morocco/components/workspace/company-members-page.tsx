"use client";

import { useQuery } from "convex/react";
import {
  Archive,
  CheckCircle2,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { DashboardShell } from "@/components/workspace/dashboard-shell";
import { RequireAuth } from "@/components/workspace/require-auth";
import { useAccountWorkspace } from "@/components/workspace/account-workspace-shell";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

export type CompanyWorkspaceMember = {
  displayName: string;
  role: "owner" | "manager" | "sales" | "staff";
  status: "active" | "archived";
};

const SKELETON_ROWS = ["member-1", "member-2", "member-3"] as const;

function memberInitials(displayName: string) {
  return displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "–";
}

function crmAccessKey(member: CompanyWorkspaceMember) {
  if (member.status !== "active") return "inactive" as const;
  if (member.role === "owner" || member.role === "manager") {
    return "all" as const;
  }
  if (member.role === "sales") return "assigned" as const;
  return "none" as const;
}

export function CompanyMembersPage({ slug }: { slug: string }) {
  return (
    <RequireAuth>
      <CompanyMembersPageContent slug={slug} />
    </RequireAuth>
  );
}

function CompanyMembersPageContent({ slug }: { slug: string }) {
  const t = useTranslations("provider");
  const { activities } = useAccountWorkspace();
  const company = activities.find(
    (activity) => activity.type === "company" && activity.slug === slug,
  );
  const members = useQuery(
    api.companies.queries.listCompanyWorkspaceMembers,
    company?.companyId
      ? { companyId: company.companyId as Id<"companies"> }
      : "skip",
  );

  if (!company?.companyId) return <CompanyMembersAccessDenied />;
  if (members === undefined) {
    return <CompanyMembersLoading companyName={company.displayName} />;
  }

  return (
    <DashboardShell eyebrow={t("typeCompany")} title={company.displayName}>
      <CompanyMembersRoster members={members} />
    </DashboardShell>
  );
}

export function CompanyMembersRoster({
  members,
}: {
  members: readonly CompanyWorkspaceMember[];
}) {
  const t = useTranslations("provider");

  return (
    <div className="grid min-w-0 gap-4">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#142d3214] pb-4">
        <div className="min-w-0">
          <p className="text-[0.68rem] font-[760] tracking-[0.12em] text-[#087f78] uppercase">
            {t("companyTeam.eyebrow")}
          </p>
          <h2 className="mt-1 text-balance text-lg font-[740] tracking-[-0.02em] text-[#1b3034]">
            {t("companyTeam.title")}
          </h2>
          <p className="mt-1 max-w-[44rem] text-sm leading-6 text-[#60777b]">
            {t("companyTeam.description")}
          </p>
        </div>
        <span className="inline-flex min-h-8 items-center gap-2 rounded-full bg-[#eef5f3] px-3 text-xs font-[720] text-[#3f5e61]">
          <ShieldCheck aria-hidden="true" size={15} strokeWidth={2} />
          {t("companyTeam.readOnly")}
        </span>
      </header>

      {members.length === 0 ? (
        <CompanyMembersEmpty />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_rgba(20,45,50,0.08),0_1px_2px_-1px_rgba(20,45,50,0.08),0_2px_4px_rgba(20,45,50,0.04)]">
          <div className="hidden min-[720px]:block">
            <table className="w-full table-fixed border-collapse text-start">
              <caption className="sr-only">
                {t("companyTeam.tableCaption")}
              </caption>
              <thead>
                <tr className="border-b border-[#142d3214] bg-[#f8faf8] text-[0.66rem] font-[760] tracking-[0.1em] text-[#60777b] uppercase">
                  <th className="w-[38%] px-5 py-3 text-start" scope="col">
                    {t("companyTeam.columns.member")}
                  </th>
                  <th className="w-[18%] px-4 py-3 text-start" scope="col">
                    {t("companyTeam.columns.role")}
                  </th>
                  <th className="w-[18%] px-4 py-3 text-start" scope="col">
                    {t("companyTeam.columns.status")}
                  </th>
                  <th className="w-[26%] px-5 py-3 text-start" scope="col">
                    {t("companyTeam.columns.crmAccess")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {members.map((member, index) => (
                  <MemberTableRow
                    key={`${member.displayName}-${member.role}-${index}`}
                    member={member}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid divide-y divide-[#142d3214] min-[720px]:hidden">
            {members.map((member, index) => (
              <MemberCard
                key={`${member.displayName}-${member.role}-${index}`}
                member={member}
              />
            ))}
          </ul>
        </div>
      )}

      <aside className="flex items-start gap-3 rounded-xl border border-[#087f7820] bg-[#f3f9f7] p-4 text-sm leading-6 text-[#506b6f]">
        <ShieldCheck
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[#087f78]"
          size={18}
          strokeWidth={1.9}
        />
        <p>{t("companyTeam.managementNote")}</p>
      </aside>
    </div>
  );
}

function MemberTableRow({ member }: { member: CompanyWorkspaceMember }) {
  const t = useTranslations("provider");
  const archived = member.status !== "active";

  return (
    <tr
      className={cn(
        "border-b border-[#142d3210] last:border-b-0",
        archived && "bg-[#fafafa] text-[#6d7f82]",
      )}
    >
      <th className="px-5 py-3.5 text-start font-normal" scope="row">
        <MemberIdentity member={member} />
      </th>
      <td className="px-4 py-3.5 text-sm font-[650] text-[#334f53]">
        {t(`role.${member.role}`)}
      </td>
      <td className="px-4 py-3.5">
        <MembershipStatus status={member.status} />
      </td>
      <td className="px-5 py-3.5 text-sm font-[620] text-[#496468]">
        {t(`companyTeam.crmAccess.${crmAccessKey(member)}`)}
      </td>
    </tr>
  );
}

function MemberCard({ member }: { member: CompanyWorkspaceMember }) {
  const t = useTranslations("provider");
  const archived = member.status !== "active";

  return (
    <li className={cn("grid gap-3 p-4", archived && "bg-[#fafafa]")}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <MemberIdentity member={member} />
        <MembershipStatus status={member.status} />
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-[#142d3214] pt-3">
        <div className="min-w-0">
          <p className="text-[0.64rem] font-[740] tracking-[0.08em] text-[#60777b] uppercase">
            {t("companyTeam.columns.role")}
          </p>
          <p className="mt-1 break-words text-sm font-[680] text-[#334f53]">
            {t(`role.${member.role}`)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[0.64rem] font-[740] tracking-[0.08em] text-[#60777b] uppercase">
            {t("companyTeam.columns.crmAccess")}
          </p>
          <p className="mt-1 break-words text-sm font-[620] leading-5 text-[#496468]">
            {t(`companyTeam.crmAccess.${crmAccessKey(member)}`)}
          </p>
        </div>
      </div>
    </li>
  );
}

function MemberIdentity({ member }: { member: CompanyWorkspaceMember }) {
  const t = useTranslations("provider");
  const archived = member.status !== "active";

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg bg-[#e3f1ed] text-xs font-[780] text-[#09645f]",
          archived && "bg-[#ecefed] text-[#6b7b7e]",
        )}
      >
        {memberInitials(member.displayName)}
      </span>
      <span className="min-w-0">
        <span className="block break-words text-sm font-[720] text-[#1b3034]">
          {member.displayName}
        </span>
        {archived ? (
          <span className="mt-0.5 block text-xs text-[#60777b]">
            {t("companyTeam.formerMember")}
          </span>
        ) : null}
      </span>
    </div>
  );
}

function MembershipStatus({
  status,
}: {
  status: CompanyWorkspaceMember["status"];
}) {
  const t = useTranslations("provider");
  const active = status === "active";
  const Icon = active ? CheckCircle2 : Archive;

  return (
    <span
      className={cn(
        "inline-flex min-h-7 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-[720]",
        active
          ? "bg-[#eaf8f4] text-[#0f6b54]"
          : "bg-[#eef0ef] text-[#586d70]",
      )}
    >
      <Icon aria-hidden="true" size={13} strokeWidth={2.2} />
      {t(`companyTeam.status.${status}`)}
    </span>
  );
}

function CompanyMembersEmpty() {
  const t = useTranslations("provider");
  return (
    <section className="grid min-h-52 place-items-center rounded-xl bg-white p-6 text-center shadow-[0_0_0_1px_rgba(20,45,50,0.08),0_1px_2px_-1px_rgba(20,45,50,0.08),0_2px_4px_rgba(20,45,50,0.04)]">
      <div className="grid max-w-sm justify-items-center gap-2">
        <span className="grid size-10 place-items-center rounded-xl bg-[#eef5f3] text-[#547074]">
          <UsersRound aria-hidden="true" size={20} />
        </span>
        <h3 className="text-base font-[720] text-[#1b3034]">
          {t("companyTeam.emptyTitle")}
        </h3>
        <p className="text-sm leading-6 text-[#60777b]">
          {t("companyTeam.emptyDescription")}
        </p>
      </div>
    </section>
  );
}

export function CompanyMembersLoading({
  companyName,
}: {
  companyName?: string | undefined;
}) {
  const t = useTranslations("provider");
  const skeleton = (
    <div
      aria-label={t("companyTeam.loading")}
      className="overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_rgba(20,45,50,0.08)]"
      role="status"
    >
      <span className="sr-only">{t("companyTeam.loading")}</span>
      <div className="hidden min-[720px]:block">
        <div className="h-10 border-b border-[#142d3214] bg-[#f8faf8]" />
        {SKELETON_ROWS.map((row) => (
          <div className="grid grid-cols-[38%_18%_18%_26%] border-b border-[#142d3210] p-4 last:border-b-0" key={row}>
            <SkeletonBar className="w-2/3" />
            <SkeletonBar className="w-1/2" />
            <SkeletonBar className="w-2/3" />
            <SkeletonBar className="w-3/4" />
          </div>
        ))}
      </div>
      <div className="grid divide-y divide-[#142d3214] min-[720px]:hidden">
        {SKELETON_ROWS.map((row) => (
          <div className="grid gap-4 p-4" key={row}>
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-lg bg-[#e8edeb] motion-safe:animate-pulse" />
              <SkeletonBar className="w-1/2" />
            </div>
            <SkeletonBar className="w-full" />
          </div>
        ))}
      </div>
    </div>
  );

  return companyName ? (
    <DashboardShell eyebrow={t("typeCompany")} title={companyName}>
      <div className="grid gap-4">
        <div className="grid gap-2 border-b border-[#142d3214] pb-4">
          <SkeletonBar className="h-3 w-16" />
          <SkeletonBar className="h-5 w-40" />
          <SkeletonBar className="w-full max-w-md" />
        </div>
        {skeleton}
      </div>
    </DashboardShell>
  ) : (
    <div className="mx-auto w-full max-w-[64rem]">{skeleton}</div>
  );
}

function SkeletonBar({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block h-3 rounded-full bg-[#e8edeb] motion-safe:animate-pulse",
        className,
      )}
    />
  );
}

export function CompanyMembersAccessDenied() {
  const t = useTranslations("provider");
  return (
    <div className="mx-auto max-w-[36rem] rounded-xl bg-white p-5 shadow-[0_0_0_1px_rgba(20,45,50,0.08),0_1px_2px_-1px_rgba(20,45,50,0.08)]">
      <span className="grid size-10 place-items-center rounded-xl bg-[#f2f5f4] text-[#60777b]">
        <UserRound aria-hidden="true" size={20} />
      </span>
      <h1 className="mt-4 text-balance text-2xl font-[650] tracking-[-0.03em] text-[#171d1f]">
        {t("companyTeam.accessDeniedTitle")}
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#567176]">
        {t("companyTeam.accessDeniedDescription")}
      </p>
    </div>
  );
}

export function CompanyMembersError({ reset }: { reset: () => void }) {
  const t = useTranslations("provider");
  return (
    <div className="mx-auto max-w-[36rem] rounded-xl bg-white p-5 shadow-[0_0_0_1px_rgba(20,45,50,0.08),0_1px_2px_-1px_rgba(20,45,50,0.08)]" role="alert">
      <h1 className="text-balance text-2xl font-[650] tracking-[-0.03em] text-[#171d1f]">
        {t("companyTeam.errorTitle")}
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#567176]">
        {t("companyTeam.errorDescription")}
      </p>
      <button
        className="mt-5 inline-flex min-h-11 touch-manipulation items-center justify-center rounded-lg border border-[#142d3220] bg-white px-4 text-sm font-bold text-[#29464b] transition-[border-color,background-color,color,transform] duration-150 hover:border-[#087f7859] hover:bg-[#eefaf7] hover:text-[#09645f] active:scale-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none motion-reduce:active:scale-100"
        onClick={reset}
        type="button"
      >
        {t("companyTeam.tryAgain")}
      </button>
    </div>
  );
}
