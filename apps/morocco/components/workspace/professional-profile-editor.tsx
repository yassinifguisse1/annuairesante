"use client";

import { useMutation } from "convex/react";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import { OpeningHoursSettings } from "@/components/workspace/opening-hours-settings";
import { ProfessionSettings } from "@/components/workspace/profession-settings";
import { ProfessionalLocationsSettings } from "@/components/workspace/professional-locations-settings";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import {
  ProfessionalContactsSettings,
  ProfessionalCoverageSettings,
  ProfessionalLanguagesSettings,
  ProfessionalServicesSettings,
} from "@/components/workspace/professional-settings-tables";
import { ProviderProfileNavigation, type ProviderSectionHref } from "@/components/workspace/provider-profile-navigation";
import { ProfileImageSettings } from "@/components/workspace/profile-image-settings";
import { ProviderProfileForm } from "@/components/workspace/provider-profile-form";
import { api } from "@/convex/_generated/api";
import type { ProviderEditorSection } from "@/domain/account-navigation";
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
  return (
    <div className="grid min-w-0 gap-4">
      <ProviderProfileNavigation
        section={section}
        slug={workspace.managed.slug}
        type="professional"
        {...(sections ? { sections } : {})}
        {...(getSectionHref ? { getSectionHref } : {})}
      />
      {section === "profile" ? <ProfileForm workspace={workspace} /> : null}
      {section === "media" ? (
        <ProfileImageSettings target={{ kind: "professional", professionalId: workspace.managed._id }} />
      ) : null}
      {section === "hours" ? (
        <OpeningHoursSettings target={{ kind: "professional", professionalId: workspace.managed._id }} />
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
          side="professional"
          professionalId={workspace.managed._id}
        />
      ) : null}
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
