"use client";

import { useMutation } from "convex/react";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import { OpeningHoursSettings } from "@/components/workspace/opening-hours-settings";
import {
  CompanyBranchesSettings,
  CompanyCategoriesSettings,
  CompanyContactsSettings,
  CompanyCoverageSettings,
  CompanyEquipmentSettings,
  CompanyServicesSettings,
  type CompanyWorkspace,
} from "@/components/workspace/company-settings-tables";
import { ProviderProfileNavigation, type ProviderSectionHref } from "@/components/workspace/provider-profile-navigation";
import { ProfileImageSettings } from "@/components/workspace/profile-image-settings";
import { ProviderProfileForm } from "@/components/workspace/provider-profile-form";
import { api } from "@/convex/_generated/api";
import type { ProviderEditorSection } from "@/domain/account-navigation";
import type { AppLocale } from "@/i18n/locales";

export function CompanyProfileEditor({
  workspace,
  locale,
  section,
  sections,
  getSectionHref,
}: {
  workspace: CompanyWorkspace;
  locale: AppLocale;
  section: ProviderEditorSection<"company">;
  sections?: readonly ProviderEditorSection<"company">[];
  getSectionHref?: ProviderSectionHref;
}) {
  return (
    <div className="grid min-w-0 gap-4">
      <ProviderProfileNavigation
        section={section}
        slug={workspace.managed.slug}
        type="company"
        {...(sections ? { sections } : {})}
        {...(getSectionHref ? { getSectionHref } : {})}
      />
      {section === "profile" ? <ProfileForm workspace={workspace} /> : null}
      {section === "media" ? (
        <ProfileImageSettings target={{ kind: "company", companyId: workspace.managed._id }} />
      ) : null}
      {section === "hours" ? (
        <OpeningHoursSettings target={{ kind: "company", companyId: workspace.managed._id }} />
      ) : null}
      {section === "categories" ? (
        <CompanyCategoriesSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "services" ? (
        <CompanyServicesSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "equipment" ? (
        <CompanyEquipmentSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "branches" ? (
        <CompanyBranchesSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "coverage" ? (
        <CompanyCoverageSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "contacts" ? (
        <CompanyContactsSettings workspace={workspace} />
      ) : null}
      {section === "affiliations" ? (
        <AffiliationsPanel side="company" companyId={workspace.managed._id} />
      ) : null}
    </div>
  );
}

function ProfileForm({ workspace }: Readonly<{ workspace: CompanyWorkspace }>) {
  const update = useMutation(api.companies.mutations.updateCompanyProfile);

  return (
    <ProviderProfileForm
      body="description"
      profile={workspace.managed}
      onSave={(patch) => update({ companyId: workspace.managed._id, ...patch })}
    />
  );
}
