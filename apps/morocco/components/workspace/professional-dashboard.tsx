"use client";

import { useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import {
  ProviderEditorLoading,
  ProviderOverviewSkeleton,
  ProviderVerificationSkeleton,
} from "@/components/loading/account-skeletons";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import { ManagedListingAvatar } from "@/components/workspace/listing-presentation";
import { ProfessionalOverview } from "@/components/workspace/professional-overview";
import { ProfessionalProfileEditor } from "@/components/workspace/professional-profile-editor";
import { ProfessionalVerificationPanel } from "@/components/workspace/verification-panel";
import { api } from "@/convex/_generated/api";
import {
  providerWorkspaceSectionHref,
  resolveProviderWorkspaceSection,
} from "@/domain/account-navigation";
import { isSupportedLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

export function ProfessionalDashboard({ slug }: { slug: string }) {
  const t = useTranslations("provider");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const data = useQuery(
    api.professionals.selfService.getProfessionalWorkspaceBySlug,
    { slug },
  );
  const searchParams = useSearchParams();
  const section = resolveProviderWorkspaceSection("professional", searchParams.get("section"));
  const createdNotice =
    searchParams.get("created") === "1"
      ? `${t("created")} ${t("createdNext")}`
      : null;

  if (data === undefined) {
    if (section === "verification") return <ProviderVerificationSkeleton />;
    if (section === "overview") return <ProviderOverviewSkeleton />;
    return <ProviderEditorLoading provider="professional" section={section} />;
  }
  if (data === null) {
    return (
      <div className="mx-auto max-w-[36rem] rounded-[1.35rem] border border-[#142d3214] bg-white p-6">
        <h1 className="text-2xl font-medium text-[#171d1f]">{t("accessDenied")}</h1>
        <p className="mt-2 text-sm leading-6 text-[#567176]">
          {t("accessDeniedDescription")}
        </p>
      </div>
    );
  }

  return (
    <div className="grid w-full min-w-0 gap-5">
      <DashboardHeading
        avatar={section === "overview" ? <ManagedListingAvatar target={{ kind: "professional", professionalId: data.managed._id }} /> : undefined}
        title={section === "overview" ? data.managed.displayName : t(`nav.${section}`)}
        type={section === "overview" ? t("typeProfessional") : data.managed.displayName}
      />
      {createdNotice ? (
        <p className="rounded-xl bg-[#eaf8f4] px-4 py-3 text-sm font-semibold text-[#0f6b54]" role="status">
          {createdNotice}
        </p>
      ) : null}
      {section === "overview" ? (
        <ProfessionalOverview key={data.managed._id} locale={locale} workspace={data} />
      ) : section === "verification" ? (
        <ProfessionalVerificationPanel
          key={data.managed._id}
          membershipRole={data.membershipRole}
          professionalId={data.managed._id}
          verificationStatus={data.managed.verificationStatus}
        />
      ) : (
        <ProfessionalProfileEditor
          key={data.managed._id}
          getSectionHref={(item) =>
            providerWorkspaceSectionHref(
              pathnames.workspaceProfessional(data.managed.slug),
              item,
            )
          }
          locale={locale}
          section={section}
          workspace={data}
        />
      )}
    </div>
  );
}
