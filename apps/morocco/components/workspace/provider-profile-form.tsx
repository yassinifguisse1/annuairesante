"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { DashboardSection } from "@/components/workspace/dashboard-section";
import { LocalizedFieldsTabs } from "@/components/workspace/localized-fields-tabs";
import {
  SettingsActionButton,
  SettingsFeedback,
  useSettingsAction,
} from "@/components/workspace/settings-controls";
import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import type { AppLocale } from "@/i18n/locales";

const localeSuffix = { fr: "Fr", ar: "Ar", en: "En" } as const satisfies Record<
  AppLocale,
  string
>;
type Narrative = "bio" | "description";
type LocalizedField<Body extends Narrative> =
  `${"headline" | Body}${(typeof localeSuffix)[AppLocale]}`;
type Profile<Body extends Narrative> = { displayName: string } & Partial<
  Record<LocalizedField<Body>, string>
>;
type ProfilePatch<Body extends Narrative> = { displayName?: string } & Partial<
  Record<LocalizedField<Body>, string | null>
>;

const fieldLabelClass =
  "text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase";

export function ProviderProfileForm<Body extends Narrative>({
  body,
  profile,
  onSave,
}: Readonly<{
  body: Body;
  profile: Profile<Body>;
  onSave: (patch: ProfilePatch<Body>) => Promise<unknown>;
}>) {
  const t = useTranslations("provider");
  const action = useSettingsAction();
  const [nameDraft, setNameDraft] = useState<string>();
  const [textDraft, setTextDraft] = useState<
    Partial<Record<LocalizedField<Body>, string>>
  >({});
  const displayName = nameDraft ?? profile.displayName;
  const nameChanged = displayName !== profile.displayName;
  const textChanges: Partial<Record<LocalizedField<Body>, string | null>> = {};

  for (const key of Object.keys(textDraft) as LocalizedField<Body>[]) {
    const text = textDraft[key];
    if (text !== undefined && text !== (profile[key] ?? "")) {
      textChanges[key] = text.trim() || null;
    }
  }

  const changed = nameChanged || Object.keys(textChanges).length > 0;
  const canSave = changed && Boolean(displayName.trim());
  const isProfessional = body === "bio";
  const narrativeLabelClass = isProfessional
    ? fieldLabelClass
    : "text-sm font-semibold text-[#29464b]";

  function resetDraft() {
    setNameDraft(undefined);
    setTextDraft({});
  }

  return (
    <DashboardSection
      description={t("untranslatedHint")}
      title={t(isProfessional ? "nav.profile" : "nav.companyProfile")}
    >
      <form
        aria-busy={action.busy}
        className="grid gap-4"
        onChange={action.clear}
        onSubmit={async (event) => {
          event.preventDefault();
          if (!canSave) return;
          const saved = await action.run("save", () =>
            onSave({ ...(nameChanged ? { displayName } : {}), ...textChanges }),
          );
          if (saved) resetDraft();
        }}
      >
        <fieldset className="grid min-w-0 gap-4" disabled={action.busy}>
          <label className="grid gap-1.5">
            <span className={fieldLabelClass}>{t("publicName")}</span>
            <input
              className={fieldClassName}
              dir="auto"
              maxLength={160}
              onChange={(event) => setNameDraft(event.target.value)}
              required
              value={displayName}
            />
          </label>
          <LocalizedFieldsTabs>
            {(locale) => {
              const suffix = localeSuffix[locale];
              const headlineKey = `headline${suffix}` as const;
              const bodyKey = `${body}${suffix}` as const;
              const direction = locale === "ar" ? "rtl" : "ltr";
              return (
                <div className="grid gap-3">
                  <label className="grid gap-1.5">
                    <span className={narrativeLabelClass}>{t("headline")}</span>
                    <input
                      className={fieldClassName}
                      dir={direction}
                      maxLength={240}
                      onChange={(event) =>
                        setTextDraft({
                          ...textDraft,
                          [headlineKey]: event.target.value,
                        })
                      }
                      value={
                        textDraft[headlineKey] ?? profile[headlineKey] ?? ""
                      }
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className={narrativeLabelClass}>
                      {t(isProfessional ? "biography" : "description")}
                    </span>
                    <textarea
                      className={`${fieldClassName} min-h-32 py-3`}
                      dir={direction}
                      maxLength={8000}
                      onChange={(event) =>
                        setTextDraft({
                          ...textDraft,
                          [bodyKey]: event.target.value,
                        })
                      }
                      value={textDraft[bodyKey] ?? profile[bodyKey] ?? ""}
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
                resetDraft();
                action.clear();
              }}
              type="button"
            >
              {t("settings.discard")}
            </button>
          )}
          <SettingsActionButton
            action="save"
            disabled={!canSave}
            pending={action.busy}
            type="submit"
          >
            {t("save")}
          </SettingsActionButton>
        </div>
      </form>
    </DashboardSection>
  );
}
