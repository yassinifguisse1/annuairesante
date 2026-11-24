"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import { LocalizedFieldsTabs } from "@/components/workspace/localized-fields-tabs";
import { ProfessionSettings } from "@/components/workspace/profession-settings";
import { ProfessionalLocationsSettings } from "@/components/workspace/professional-locations-settings";
import type { ProfessionalWorkspace } from "@/components/workspace/professional-overview";
import {
  ProfessionalContactsSettings,
  ProfessionalCoverageSettings,
  ProfessionalLanguagesSettings,
  ProfessionalServicesSettings,
} from "@/components/workspace/professional-settings-tables";
import { ProviderProfileNavigation } from "@/components/workspace/provider-profile-navigation";
import {
  SettingsActionButton,
  SettingsFeedback,
  useSettingsAction,
} from "@/components/workspace/settings-controls";
import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { ProviderEditorSection } from "@/domain/account-navigation";
import type { AppLocale } from "@/i18n/locales";

export function ProfessionalProfileEditor({
  workspace,
  locale,
  section,
}: {
  workspace: ProfessionalWorkspace;
  locale: AppLocale;
  section: ProviderEditorSection<"professional">;
}) {
  return (
    <div className="grid min-w-0 gap-4">
      <ProviderProfileNavigation
        section={section}
        slug={workspace.managed.slug}
        type="professional"
      />
      {section === "profile" ? <ProfileForm workspace={workspace} /> : null}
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

function ProfileForm({ workspace }: { workspace: ProfessionalWorkspace }) {
  const t = useTranslations("provider");
  const update = useMutation(
    api.professionals.mutations.updateProfessionalProfile,
  );
  const action = useSettingsAction();
  const initial = {
    displayName: workspace.managed.displayName,
    headlineFr: workspace.managed.headlineFr ?? "",
    headlineAr: workspace.managed.headlineAr ?? "",
    headlineEn: workspace.managed.headlineEn ?? "",
    bioFr: workspace.managed.bioFr ?? "",
    bioAr: workspace.managed.bioAr ?? "",
    bioEn: workspace.managed.bioEn ?? "",
  };
  const [draft, setDraft] = useState<Partial<typeof initial>>({});
  const values = { ...initial, ...draft };
  const { displayName, ...narrative } = draft;
  const changedNarrative = Object.fromEntries(
    Object.entries(narrative)
      .filter(([key, value]) => value !== initial[key as keyof typeof initial])
      .map(([key, value]) => [key, value.trim() || null]),
  );
  const nameChanged =
    displayName !== undefined && displayName !== initial.displayName;
  const changed = nameChanged || Object.keys(changedNarrative).length > 0;

  return (
    <DashboardSection
      description={t("untranslatedHint")}
      title={t("nav.profile")}
    >
      <form
        className="grid gap-4"
        aria-busy={action.busy}
        onChange={action.clear}
        onSubmit={async (event) => {
          event.preventDefault();
          if (!changed || !values.displayName.trim()) return;
          const saved = await action.run("save", () =>
            update({
              professionalId: workspace.managed._id,
              ...(nameChanged ? { displayName } : {}),
              ...changedNarrative,
            }),
          );
          if (saved) setDraft({});
        }}
      >
        <fieldset className="grid min-w-0 gap-4" disabled={action.busy}>
          <label className="grid gap-1.5">
            <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
              {t("publicName")}
            </span>
            <input
              className={fieldClassName}
              onChange={(event) =>
                setDraft({ ...draft, displayName: event.target.value })
              }
              dir="auto"
              maxLength={160}
              required
              value={values.displayName}
            />
          </label>
          <LocalizedFieldsTabs>
            {(locale) => {
              const headlineKey =
                locale === "ar"
                  ? "headlineAr"
                  : locale === "en"
                    ? "headlineEn"
                    : "headlineFr";
              const bioKey =
                locale === "ar" ? "bioAr" : locale === "en" ? "bioEn" : "bioFr";
              return (
                <div className="grid gap-3">
                  <label className="grid gap-1.5">
                    <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                      {t("headline")}
                    </span>
                    <input
                      className={fieldClassName}
                      onChange={(event) => {
                        const nextValue = event.target.value;
                        setDraft({
                          ...draft,
                          [headlineKey]: nextValue,
                        });
                      }}
                      dir={locale === "ar" ? "rtl" : "ltr"}
                      maxLength={240}
                      value={values[headlineKey]}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                      {t("biography")}
                    </span>
                    <textarea
                      className={`${fieldClassName} min-h-32 py-3`}
                      onChange={(event) => {
                        const nextValue = event.target.value;
                        setDraft({
                          ...draft,
                          [bioKey]: nextValue,
                        });
                      }}
                      dir={locale === "ar" ? "rtl" : "ltr"}
                      maxLength={8000}
                      value={values[bioKey]}
                    />
                  </label>
                </div>
              );
            }}
          </LocalizedFieldsTabs>
        </fieldset>
        <SettingsFeedback feedback={action.feedback} />
        <div className="flex flex-wrap justify-end gap-2 border-t border-[#dce6e3] pt-4">
          {changed && (
            <button
              className={secondaryButtonClassName}
              disabled={action.busy}
              onClick={() => {
                setDraft({});
                action.clear();
              }}
              type="button"
            >
              {t("settings.discard")}
            </button>
          )}
          <SettingsActionButton
            action="save"
            pending={action.pending === "save"}
            disabled={!changed || !values.displayName.trim()}
            type="submit"
          >
            {t("save")}
          </SettingsActionButton>
        </div>
      </form>
    </DashboardSection>
  );
}
