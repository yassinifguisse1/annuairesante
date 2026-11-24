"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  CompanyBranchesSettings,
  CompanyCategoriesSettings,
  CompanyContactsSettings,
  CompanyCoverageSettings,
  CompanyEquipmentSettings,
  CompanyServicesSettings,
  type CompanyWorkspace,
} from "@/components/workspace/company-settings-tables";
import { LocalizedFieldsTabs } from "@/components/workspace/localized-fields-tabs";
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
import type { Id } from "@/convex/_generated/dataModel";
import type { ProviderEditorSection } from "@/domain/account-navigation";
import type { AppLocale } from "@/i18n/locales";

export function CompanyProfileEditor({
  workspace,
  locale,
  section,
}: {
  workspace: CompanyWorkspace;
  locale: AppLocale;
  section: ProviderEditorSection<"company">;
}) {
  return (
    <div className="grid min-w-0 gap-4">
      <ProviderProfileNavigation
        section={section}
        slug={workspace.managed.slug}
        type="company"
      />
      {section === "profile" ? <ProfileForm workspace={workspace} /> : null}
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

function ProfileForm({
  workspace,
}: {
  workspace: {
    managed: {
      _id: Id<"companies">;
      displayName: string;
      headlineFr?: string;
      headlineAr?: string;
      headlineEn?: string;
      descriptionFr?: string;
      descriptionAr?: string;
      descriptionEn?: string;
    };
  };
}) {
  const t = useTranslations("provider");
  const update = useMutation(api.companies.mutations.updateCompanyProfile);
  const action = useSettingsAction();
  const initial = {
    displayName: workspace.managed.displayName,
    headlineFr: workspace.managed.headlineFr ?? "",
    headlineAr: workspace.managed.headlineAr ?? "",
    headlineEn: workspace.managed.headlineEn ?? "",
    descriptionFr: workspace.managed.descriptionFr ?? "",
    descriptionAr: workspace.managed.descriptionAr ?? "",
    descriptionEn: workspace.managed.descriptionEn ?? "",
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
      title={t("nav.companyProfile")}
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
              companyId: workspace.managed._id,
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
              const descriptionKey =
                locale === "ar"
                  ? "descriptionAr"
                  : locale === "en"
                    ? "descriptionEn"
                    : "descriptionFr";
              return (
                <div className="grid gap-3">
                  <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
                    {t("headline")}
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
                  <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
                    {t("description")}
                    <textarea
                      className={`${fieldClassName} min-h-32 py-3`}
                      onChange={(event) => {
                        const nextValue = event.target.value;
                        setDraft({
                          ...draft,
                          [descriptionKey]: nextValue,
                        });
                      }}
                      dir={locale === "ar" ? "rtl" : "ltr"}
                      maxLength={8000}
                      value={values[descriptionKey]}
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
