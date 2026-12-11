"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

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
type Profile<Body extends Narrative> = {
  displayName: string;
  verificationStatus?: "unverified" | "identity_verified" | "professional_verified" | "company_verified";
} & Partial<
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
  const [renameAcknowledged, setRenameAcknowledged] = useState(false);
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
  // Renaming a verified listing drops its Verification Status (B4): warn and
  // ask for an explicit acknowledgement before the change is sent.
  const renameDropsVerification =
    nameChanged &&
    displayName.trim() !== profile.displayName &&
    profile.verificationStatus !== undefined &&
    profile.verificationStatus !== "unverified";
  const canSave =
    changed && Boolean(displayName.trim()) && (!renameDropsVerification || renameAcknowledged);
  const isProfessional = body === "bio";
  const narrativeLabelClass = isProfessional
    ? fieldLabelClass
    : "text-sm font-semibold text-[#29464b]";

  function resetDraft() {
    setNameDraft(undefined);
    setTextDraft({});
    setRenameAcknowledged(false);
  }

  useEffect(() => {
    if (!changed) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [changed]);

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
          {renameDropsVerification && (
            <div
              className="grid gap-2 rounded-xl border border-[#e7c98f] bg-[#fff8ea] p-3 text-sm text-[#5b3d0f]"
              data-testid="rename-verification-warning"
              role="alert"
            >
              <p>{t("listingControl.renameWarning")}</p>
              <label className="flex min-h-10 items-center gap-2 font-semibold">
                <input
                  checked={renameAcknowledged}
                  onChange={(event) => setRenameAcknowledged(event.target.checked)}
                  type="checkbox"
                />
                {t("listingControl.renameAcknowledge")}
              </label>
            </div>
          )}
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
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#dce6e3] pt-4">
          {changed && (
            <span
              className="me-auto inline-flex items-center gap-1.5 rounded-full border border-[#e7c98f] bg-[#fff8ea] px-3 py-1 text-xs font-semibold text-[#6d4510]"
              role="status"
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-[#b07a1c]" />
              {t("settings.unsavedChanges")}
            </span>
          )}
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
