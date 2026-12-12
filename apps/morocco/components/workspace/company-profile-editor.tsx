"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import {
  CompanyBranchesSettings,
  CompanyCategoriesSettings,
  CompanyContactsSettings,
  CompanyCoverageSettings,
  CompanyEquipmentSettings,
  CompanyServicesSettings,
  type CompanyWorkspace,
} from "@/components/workspace/company-settings-tables";
import { PracticalDetailsSettings } from "@/components/workspace/practical-details-settings";
import { ProviderProfileNavigation, type ProviderSectionHref } from "@/components/workspace/provider-profile-navigation";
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
  const providerT = useTranslations("provider");
  const canEditListing = workspace.membershipPermissions.includes("listing.edit");
  const canManageAffiliations = workspace.membershipPermissions.includes("affiliations.manage");
  const permittedSections = (sections ?? [
    "profile",
    "practical",
    "categories",
    "services",
    "equipment",
    "branches",
    "coverage",
    "contacts",
    "affiliations",
  ] as const).filter((item) =>
    item === "affiliations" ? canManageAffiliations : canEditListing,
  );
  const canAccessSection =
    section === "affiliations" ? canManageAffiliations : canEditListing;

  if (!canAccessSection) {
    return (
      <div className="rounded-2xl border border-[#dce6e3] bg-white p-6">
        <h2 className="text-lg font-semibold text-[#142d32]">{providerT("accessDenied")}</h2>
        <p className="mt-2 text-sm text-[#50676b]">{providerT("accessDeniedDescription")}</p>
      </div>
    );
  }

  const sectionCounts = {
    categories: workspace.categories.length,
    services: workspace.services.length,
    equipment: workspace.equipment.length,
    branches: workspace.branches.filter((branch) => branch.status === "active").length,
    coverage: workspace.serviceAreas.length,
    contacts: workspace.contactMethods.filter(
      (contact) => contact.status === "active",
    ).length,
  };

  return (
    <div className="grid min-w-0 gap-4">
      <ProviderProfileNavigation
        counts={sectionCounts}
        section={section}
        slug={workspace.managed.slug}
        type="company"
        sections={permittedSections}
        {...(getSectionHref ? { getSectionHref } : {})}
      />
      {section === "profile" ? <ProfileForm workspace={workspace} /> : null}
      {section === "practical" ? (
        <PracticalDetailsSettings
          target={{ kind: "company", id: workspace.managed._id }}
        />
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
