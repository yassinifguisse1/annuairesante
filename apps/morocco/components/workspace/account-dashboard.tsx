"use client";

import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import {
  cardClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { deriveAccountDashboard } from "@/domain/account-activity";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export type AccountDashboardActivity = {
  type: "professional" | "company";
  membershipId: string;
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

/**
 * Universal personal dashboard for `/{locale}/espace`.
 *
 * Renders for every authenticated account — Authenticated Visitor, Provider
 * member, admin, or any combination — from the same composition. It never
 * treats the account as a "Professional" or "Company" account; those are
 * memberships surfaced in the activities section. Extension point: future
 * client modules (saved listings, requests, messages, appointments) slot in as
 * additional sections between the personal account section and the activities
 * section once real backends exist.
 */
export function AccountDashboard({
  currentUser,
  activities,
  accountContext,
}: {
  currentUser: AccountDashboardUser;
  activities: readonly AccountDashboardActivity[];
  accountContext: AccountDashboardContext;
}) {
  const t = useTranslations("provider");
  const sections = deriveAccountDashboard(accountContext);

  const professionals = activities.filter(
    (activity) => activity.type === "professional",
  );
  const companies = activities.filter(
    (activity) => activity.type === "company",
  );

  const discoverCards = [
    { key: "professionals", href: pathnames.professionalsHub, label: t("findProfessional") },
    { key: "companies", href: pathnames.companiesHub, label: t("findCompany") },
    { key: "equipment", href: pathnames.equipmentHub, label: t("findEquipment") },
    { key: "homeCare", href: pathnames.homeCareHub, label: t("findHomeCare") },
  ];

  return (
    <div className="grid w-full max-w-[60rem] gap-6">
      {/* A. Header */}
      <header>
        <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
          {t("hubGreeting", { name: currentUser.displayName })}
        </p>
        <h1 className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,4vw,2.6rem)] font-medium tracking-[-0.045em] text-[#171d1f]">
          {t("hubTitle")}
        </h1>
      </header>

      {/* B. Personal account */}
      <section
        aria-labelledby="account-section-title"
        className={`${cardClassName} border-[#087f7830] bg-[#f4fbf9]`}
      >
        <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
          {t("accountSectionEyebrow")}
        </p>
        <h2
          className="mt-2 flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.4rem] font-medium text-[#171d1f]"
          id="account-section-title"
        >
          <span
            aria-hidden="true"
            className="inline-block size-2.5 rounded-full bg-[#0f6b54]"
          />
          {t("accountReady")}
        </h2>
        <div className="mt-4 grid gap-1">
          <p className="break-words text-base font-semibold text-[#171d1f]">
            {currentUser.displayName}
          </p>
          <p className="break-all text-sm text-[#567176]" dir="auto">{currentUser.email}</p>
        </div>
        <p className="mt-3 max-w-[44rem] text-sm leading-6 text-[#567176]">
          {t("accountReadyLead")}
        </p>
        <Link className={`${secondaryButtonClassName} mt-5 w-fit`} href={pathnames.workspaceAccount}>
          {t("accountSettings")}
        </Link>
      </section>

      {/* B2. Quick access / Discover */}
      <section aria-labelledby="quick-access-title" className="grid gap-4">
        <div>
          <h2
            className="text-lg font-[740] text-[#171d1f]"
            id="quick-access-title"
          >
            {t("quickAccess")}
          </h2>
          <p className="mt-1 text-sm text-[#567176]">{t("quickAccessLead")}</p>
        </div>
        <div className="grid gap-3 min-[560px]:grid-cols-2">
          {discoverCards.map((card) => (
            <Link
              className={`${cardClassName} flex items-center justify-between gap-3 no-underline transition-colors hover:border-[#087f7859] hover:bg-[#f4fbf9] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]`}
              href={card.href}
              key={card.key}
            >
              <span className="font-semibold text-[#171d1f]">{card.label}</span>
              <ArrowUpRight
                aria-hidden="true"
                className="shrink-0 text-[#087f78] rtl:-scale-x-100"
                size={18}
              />
            </Link>
          ))}
        </div>
      </section>

      {/* C. Administration */}
      {sections.showAdministration ? (
        <section
          aria-labelledby="administration-title"
          className={`${cardClassName} border-[#087f7830] bg-[#f4fbf9]`}
        >
          <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
            {t("administrationEyebrow")}
          </p>
          <h2
            className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.4rem] font-medium text-[#171d1f]"
            id="administration-title"
          >
            {t("administrationTitle")}
          </h2>
          <p className="mt-2 max-w-[44rem] text-sm leading-6 text-[#567176]">
            {t("administrationDescription")}
          </p>
          <Link
            className={`${primaryButtonClassName} mt-5 w-fit`}
            href={pathnames.workspace.admin}
          >
            {t("openAdministration")}
          </Link>
        </section>
      ) : null}

      {/* D. My activities */}
      <section aria-labelledby="activities-title" className="grid gap-4">
        <h2
          className="text-lg font-[740] text-[#171d1f]"
          id="activities-title"
        >
          {t("myActivities")}
        </h2>

        {sections.hasActivities ? (
          <div className="grid gap-6">
            {professionals.length > 0 ? (
              <section className="grid gap-3">
                <h3 className="text-sm font-[740] tracking-[0.04em] text-[#567176] uppercase">
                  {t("professionalProfiles")}
                </h3>
                <div className="grid gap-3">
                  {professionals.map((activity) => (
                    <ActivityCard activity={activity} key={activity.membershipId} />
                  ))}
                </div>
              </section>
            ) : null}

            {companies.length > 0 ? (
              <section className="grid gap-3">
                <h3 className="text-sm font-[740] tracking-[0.04em] text-[#567176] uppercase">
                  {t("companyProfiles")}
                </h3>
                <div className="grid gap-3">
                  {companies.map((activity) => (
                    <ActivityCard activity={activity} key={activity.membershipId} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : (
          <div className={cardClassName}>
            <p className="text-[1.02rem] leading-7 text-[#29464b]">
              {t("activitiesEmptyLead")}
            </p>
            <p className="mt-2 text-sm leading-6 text-[#567176]">
              {t("activitiesOptional")}
            </p>
          </div>
        )}

        {/* E. Add / manage a healthcare activity */}
        <div className={cardClassName}>
          {sections.hasActivities ? (
            <p className="text-sm font-[740] text-[#171d1f]">
              {t("addAnotherActivity")}
            </p>
          ) : null}
          <div
            className={`grid gap-3 min-[560px]:grid-cols-2${sections.hasActivities ? " mt-3" : ""}`}
          >
            <Link
              className={`${primaryButtonClassName} w-full`}
              href="/espace/onboarding?type=professional"
            >
              {t("addProfessionalActivity")}
            </Link>
            <Link
              className={`${secondaryButtonClassName} w-full`}
              href="/espace/onboarding?type=company"
            >
              {t("addCompanyActivity")}
            </Link>
          </div>
        </div>
      </section>

      {/* F. Claim an existing listing */}
      <section
        aria-labelledby="claim-title"
        className={`${cardClassName} flex flex-wrap items-center justify-between gap-3`}
      >
        <h2
          className="text-base font-[740] text-[#171d1f]"
          id="claim-title"
        >
          {t("alreadyListed")}
        </h2>
        <Link className={secondaryButtonClassName} href={pathnames.workspaceClaims}>
          {t("claimExisting")}
        </Link>
      </section>
    </div>
  );
}

function ActivityCard({ activity }: { activity: AccountDashboardActivity }) {
  const t = useTranslations("provider");
  const href =
    activity.type === "professional"
      ? pathnames.workspaceProfessional(activity.slug)
      : pathnames.workspaceCompany(activity.slug);
  const typeLabel =
    activity.type === "professional" ? t("typeProfessional") : t("typeCompany");

  return (
    <article className={cardClassName}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-medium text-[#171d1f]">
            {activity.displayName}
          </p>
          <p className="mt-1 text-sm text-[#567176]">
            {typeLabel} · {t(`role.${activity.role}` as never)}
          </p>
        </div>
        <ProviderStatusBadge status={activity.profileStatus} />
      </div>
      <Link className={`${primaryButtonClassName} mt-5 w-fit`} href={href}>
        {t("manage")}
      </Link>
    </article>
  );
}
