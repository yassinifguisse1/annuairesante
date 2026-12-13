"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import { CompanyProductsSettings } from "@/components/workspace/company-products-settings";
import {
  CompanyProfilePreviewContent,
  CompanyProfilePreviewDialog,
} from "@/components/workspace/company-profile-preview";
import {
  CompanyBranchesSettings,
  CompanyCategoriesSettings,
  CompanyContactsSettings,
  CompanyCoverageSettings,
  CompanyServicesSettings,
  type CompanyWorkspace,
} from "@/components/workspace/company-settings-tables";
import {
  ArchivedListingPreview,
  ProfilePreviewButton,
} from "@/components/workspace/listing-profile-preview";
import { PracticalDetailsSettings } from "@/components/workspace/practical-details-settings";
import { ProviderProfileNavigation, type ProviderSectionHref } from "@/components/workspace/provider-profile-navigation";
import { ProviderProfileForm } from "@/components/workspace/provider-profile-form";
import { api } from "@/convex/_generated/api";
import {
  isListingDetailSection,
  providerEditorSections,
  type ProviderEditorSection,
} from "@/domain/account-navigation";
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
  const [previewOpen, setPreviewOpen] = useState(false);
  const canEditListing = workspace.membershipPermissions.includes("listing.edit");
  const canManageAffiliations = workspace.membershipPermissions.includes("affiliations.manage");
  const workspaceSections = providerEditorSections.company.filter(isListingDetailSection);
  const permittedSections = (sections ?? workspaceSections).filter((item) =>
    item === "affiliations" ? canManageAffiliations : canEditListing,
  );
  const canAccessSection =
    section === "affiliations" ? canManageAffiliations : canEditListing;

  if (workspace.managed.profileStatus === "archived") {
    return (
      <ArchivedListingPreview>
        <CompanyProfilePreviewContent locale={locale} workspace={workspace} />
      </ArchivedListingPreview>
    );
  }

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
    services:
      workspace.services.length + (workspace.managed.customServices?.length ?? 0),
    equipment: workspace.equipment.length,
    branches: workspace.branches.filter((branch) => branch.status === "active").length,
    coverage: workspace.serviceAreas.length,
    contacts: workspace.contactMethods.filter(
      (contact) => contact.status === "active",
    ).length,
  };

  return (
    <div className="grid min-w-0 gap-4">
      {permittedSections.includes(section) ? (
        <ProviderProfileNavigation
          actions={
            <ProfilePreviewButton onClick={() => setPreviewOpen(true)} />
          }
          counts={sectionCounts}
          section={section}
          slug={workspace.managed.slug}
          type="company"
          sections={permittedSections}
          {...(getSectionHref ? { getSectionHref } : {})}
        />
      ) : null}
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
        <CompanyProductsSettings locale={locale} workspace={workspace} />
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

      <CompanyProfilePreviewDialog
        locale={locale}
        onClose={() => setPreviewOpen(false)}
        open={previewOpen}
        workspace={workspace}
      />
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
