"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import {
  ArchivedListingPreview,
  ProfilePreviewButton,
} from "@/components/workspace/listing-profile-preview";
import { PracticalDetailsSettings } from "@/components/workspace/practical-details-settings";
import { ProfessionSettings } from "@/components/workspace/profession-settings";
import { ProfessionalLocationsSettings } from "@/components/workspace/professional-locations-settings";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import {
  ProfessionalProfilePreviewContent,
  ProfessionalProfilePreviewDialog,
} from "@/components/workspace/professional-profile-preview";
import {
  ProfessionalContactsSettings,
  ProfessionalCoverageSettings,
  ProfessionalLanguagesSettings,
  ProfessionalServicesSettings,
} from "@/components/workspace/professional-settings-tables";
import { ProviderProfileForm } from "@/components/workspace/provider-profile-form";
import {
  ProviderProfileNavigation,
  type ProviderSectionHref,
} from "@/components/workspace/provider-profile-navigation";
import { api } from "@/convex/_generated/api";
import {
  providerEditorHref,
  type ProviderEditorSection,
} from "@/domain/account-navigation";
import type { AppLocale } from "@/i18n/locales";

export function ProfessionalProfileEditor({
  workspace,
  locale,
  section,
  sections,
  getSectionHref,
}: {
  workspace: ProfessionalWorkspace;
  locale: AppLocale;
  section: ProviderEditorSection<"professional">;
  sections?: readonly ProviderEditorSection<"professional">[];
  getSectionHref?: ProviderSectionHref;
}) {
  const providerT = useTranslations("provider");
  const [previewOpen, setPreviewOpen] = useState(false);
  const isArchived = workspace.managed.profileStatus === "archived";
  const canEditListing = workspace.membershipPermissions.includes("listing.edit");
  const canManageAffiliations = workspace.membershipPermissions.includes("affiliations.manage");
  const permittedSections = (sections ?? [
    "profile",
    "practical",
    "profession",
    "services",
    "languages",
    "locations",
    "coverage",
    "contacts",
    "affiliations",
  ] as const).filter((item) =>
    item === "affiliations" ? canManageAffiliations : canEditListing,
  );
  const canAccessSection =
    section === "affiliations" ? canManageAffiliations : canEditListing;

  if (isArchived) {
    return (
      <ArchivedListingPreview>
        <ProfessionalProfilePreviewContent
          locale={locale}
          workspace={workspace}
        />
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

  const professionSectionHref = getSectionHref
    ? getSectionHref("profession")
    : providerEditorHref("professional", workspace.managed.slug, "profession");

  const sectionCounts = {
    profession:
      workspace.professions.length +
      (workspace.managed.customProfessions?.length ?? 0) +
      workspace.specialties.length +
      (workspace.managed.customSpecialties?.length ?? 0),
    services:
      workspace.services.length + (workspace.managed.customServices?.length ?? 0),
    languages:
      workspace.languages.length + (workspace.managed.customLanguages?.length ?? 0),
    locations: workspace.locations.length,
    coverage: workspace.serviceAreas.length,
    contacts: workspace.contactMethods.filter(
      (contact) => contact.status === "active",
    ).length,
  };

  return (
    <div className="grid min-w-0 gap-4">
      <ProviderProfileNavigation
        actions={
          <ProfilePreviewButton onClick={() => setPreviewOpen(true)} />
        }
        counts={sectionCounts}
        section={section}
        sections={permittedSections}
        slug={workspace.managed.slug}
        type="professional"
        {...(getSectionHref ? { getSectionHref } : {})}
      />

      {section === "profile" ? <ProfileForm workspace={workspace} /> : null}
      {section === "practical" ? (
        <PracticalDetailsSettings
          professionSectionHref={professionSectionHref}
          target={{ kind: "professional", id: workspace.managed._id }}
        />
      ) : null}
      {section === "profession" ? (
        <ProfessionSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "services" ? (
        <ProfessionalServicesSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "languages" ? (
        <ProfessionalLanguagesSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "locations" ? (
        <ProfessionalLocationsSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "coverage" ? (
        <ProfessionalCoverageSettings locale={locale} workspace={workspace} />
      ) : null}
      {section === "contacts" ? (
        <ProfessionalContactsSettings workspace={workspace} />
      ) : null}
      {section === "affiliations" ? (
        <AffiliationsPanel
          professionalId={workspace.managed._id}
          side="professional"
        />
      ) : null}

      <ProfessionalProfilePreviewDialog
        locale={locale}
        onClose={() => setPreviewOpen(false)}
        open={previewOpen}
        workspace={workspace}
      />
    </div>
  );
}

function ProfileForm({
  workspace,
}: Readonly<{ workspace: ProfessionalWorkspace }>) {
  const update = useMutation(
    api.professionals.mutations.updateProfessionalProfile,
  );

  return (
    <ProviderProfileForm
      body="bio"
      profile={workspace.managed}
      onSave={(patch) =>
        update({ professionalId: workspace.managed._id, ...patch })
      }
    />
  );
}
