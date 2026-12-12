"use client";

import { useMutation } from "convex/react";
import { Archive, Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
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
  const previewT = useTranslations("provider.profilePreview");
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
      <div className="grid min-w-0 gap-5">
        <section
          aria-labelledby="archived-professional-heading"
          className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#ead1ac] bg-[#fff8ec] p-4 text-[#5c3b0d] sm:p-5"
          data-testid="archived-profile-banner"
          role="status"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f9e7c5] text-[#784910]">
            <Archive aria-hidden="true" size={20} strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-base font-semibold text-[#3f2808] sm:text-lg"
              id="archived-professional-heading"
            >
              {previewT("archivedBannerTitle")}
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#5c3b0d]">
              {previewT("archivedBannerDescription")}
            </p>
          </div>
        </section>

        <div className="rounded-2xl border border-[#dce6e3] bg-[#f4f7f6] p-4 sm:p-5">
          <ProfessionalProfilePreviewContent
            locale={locale}
            workspace={workspace}
          />
        </div>
      </div>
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
          <button
            aria-haspopup="dialog"
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white ps-3 pe-3.5 text-sm font-semibold text-[#29464b] shadow-[0_0_0_1px_rgba(20,45,50,0.12),0_1px_2px_rgba(20,45,50,0.06)] transition-[color,background-color,box-shadow,transform] duration-150 ease-out hover:bg-[#eefaf7] hover:text-[#085c57] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.34),0_2px_4px_rgba(8,127,120,0.08)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
            onClick={() => setPreviewOpen(true)}
            type="button"
          >
            <Eye aria-hidden="true" className="shrink-0" size={15} strokeWidth={1.85} />
            <span>{previewT("openButton")}</span>
          </button>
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
