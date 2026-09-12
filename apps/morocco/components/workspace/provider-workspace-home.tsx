"use client";

import { useQuery } from "convex/react";
import { LoaderCircle, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { AddActivityLink } from "@/components/workspace/add-activity-link";
import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import { RequireAuth } from "@/components/workspace/require-auth";
import {
  cardClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import {
  deriveAccountActivityContext,
  deriveWorkspaceVisibility,
} from "@/domain/account-activity";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export function ProviderWorkspaceHome() {
  return (
    <RequireAuth>
      <WorkspaceHomeContent />
    </RequireAuth>
  );
}

function WorkspaceHomeContent() {
  const t = useTranslations("provider");
  const auth = useTranslations("auth");
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const currentUser = useQuery(api.users.queries.getCurrentUser, {});
  const activities = useQuery(
    api.workspace.queries.getMyProviderActivities,
    {},
  );
  const accountContext = useQuery(
    api.workspace.queries.getMyAccountContext,
    {},
  );

  if (
    currentUser === undefined ||
    currentUser === null ||
    activities === undefined ||
    accountContext === undefined
  ) {
    return null;
  }

  const professionals = activities.filter(
    (activity) => activity.type === "professional",
  );
  const companies = activities.filter(
    (activity) => activity.type === "company",
  );
  const accountActivity = deriveAccountActivityContext(activities);
  const visibility = deriveWorkspaceVisibility(accountContext);

  return (
    <div className="mx-auto grid w-full max-w-[56rem] gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
            {t("hubGreeting", { name: currentUser.displayName })}
          </p>
          <h1 className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,4vw,2.6rem)] font-medium tracking-[-0.045em] text-[#171d1f]">
            {t("hubTitle")}
          </h1>
          <p className="mt-2 max-w-[38rem] text-[1.02rem] leading-7 text-[#29464b]">
            {accountActivity.state === "none"
              ? accountContext.hasAdminAccess
                ? t("adminEmptyLead")
                : t("emptyLead")
              : t("hubLead")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            className={secondaryButtonClassName}
            href={pathnames.workspaceClaims}
          >
            {t("claimExisting")}
          </Link>
          <button
            aria-busy={isSigningOut || undefined}
            className={secondaryButtonClassName}
            disabled={isSigningOut}
            onClick={() => void signOut()}
            type="button"
          >
            {isSigningOut ? (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
                size={16}
              />
            ) : (
              <LogOut aria-hidden="true" size={16} />
            )}
            {isSigningOut ? auth("signingOut") : t("signOut")}
          </button>
        </div>
      </header>

      {visibility.showAdministration ? (
        <section
          aria-labelledby="workspace-administration"
          className={`${cardClassName} border-[#087f7830] bg-[#f4fbf9]`}
        >
          <p className="text-[0.72rem] font-[740] tracking-[0.14em] text-[#087f78] uppercase">
            {t("administrationEyebrow")}
          </p>
          <h2
            className="mt-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.4rem] font-medium text-[#171d1f]"
            id="workspace-administration"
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

      {visibility.showProviderOnboarding ? (
        <section aria-labelledby="available-activities" className="grid gap-4">
          <div className={cardClassName}>
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.4rem] font-medium text-[#171d1f]"
              id="available-activities"
            >
              {t("emptyTitle")}
            </h2>
            <p className="mt-2 max-w-[44rem] text-sm leading-6 text-[#567176]">
              {t("emptyDescription")}
            </p>
          </div>
          <div className="grid gap-4 min-[640px]:grid-cols-2">
            <article className={`${cardClassName} flex min-w-0 flex-col`}>
              <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.25rem] font-medium text-[#171d1f]">
                {t("professionalCardTitle")}
              </h3>
              <p className="mt-2 grow text-sm leading-6 text-[#567176]">
                {t("professionalCardBody")}
              </p>
              <Link
                className={`${primaryButtonClassName} mt-6 w-full`}
                href="/espace/onboarding?type=professional"
              >
                {t("addProfessionalProfile")}
              </Link>
            </article>
            <article className={`${cardClassName} flex min-w-0 flex-col`}>
              <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.25rem] font-medium text-[#171d1f]">
                {t("companyCardTitle")}
              </h3>
              <p className="mt-2 grow text-sm leading-6 text-[#567176]">
                {t("companyCardBody")}
              </p>
              <Link
                className={`${secondaryButtonClassName} mt-6 w-full`}
                href="/espace/onboarding?type=company"
              >
                {t("addCompany")}
              </Link>
            </article>
          </div>
          <div className={`${cardClassName} text-center`}>
            <p className="text-sm leading-6 text-[#567176]">
              {t("claimExistingHelp")}
            </p>
            <Link
              className={`${secondaryButtonClassName} mt-4`}
              href={pathnames.workspaceClaims}
            >
              {t("claimExisting")}
            </Link>
          </div>
        </section>
      ) : visibility.showProviderActivities ? (
        <div className="grid gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-[740] text-[#171d1f]">
              {t("myActivities")}
            </h2>
            <AddActivityLink />
          </div>

          {professionals.length > 0 ? (
            <section className="grid gap-3">
              <h3 className="text-sm font-[740] tracking-[0.04em] text-[#567176] uppercase">
                {t("professionalProfiles")}
              </h3>
              <div className="grid gap-3">
                {professionals.map((activity) => (
                  <article
                    className={cardClassName}
                    key={activity.membershipId}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-medium text-[#171d1f]">
                          {activity.displayName}
                        </p>
                        <p className="mt-1 text-sm text-[#567176]">
                          {t("typeProfessional")} · {t(`role.${activity.role}`)}
                        </p>
                      </div>
                      <ProviderStatusBadge status={activity.profileStatus} />
                    </div>
                    <Link
                      className={`${primaryButtonClassName} mt-5 w-fit`}
                      href={pathnames.workspaceProfessional(activity.slug)}
                    >
                      {t("manage")}
                    </Link>
                  </article>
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
                  <article
                    className={cardClassName}
                    key={activity.membershipId}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-medium text-[#171d1f]">
                          {activity.displayName}
                        </p>
                        <p className="mt-1 text-sm text-[#567176]">
                          {t("typeCompany")} · {t(`role.${activity.role}`)}
                        </p>
                      </div>
                      <ProviderStatusBadge status={activity.profileStatus} />
                    </div>
                    <Link
                      className={`${primaryButtonClassName} mt-5 w-fit`}
                      href={pathnames.workspaceCompany(activity.slug)}
                    >
                      {t("manage")}
                    </Link>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
