"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { SelectField } from "@/components/ui/select";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/components/workspace/workspace-styles";

const CONTACT_TYPES = ["phone", "whatsapp", "email", "website"] as const;

export type ContactDraft = {
  type: (typeof CONTACT_TYPES)[number];
  value: string;
  isPublic: boolean;
  isPrimary: boolean;
};

export function ContactMethodForm({
  onSubmit,
  submitting,
}: {
  onSubmit: (draft: ContactDraft) => Promise<void>;
  submitting: boolean;
}) {
  const t = useTranslations("provider");
  const [draft, setDraft] = useState<ContactDraft>({
    type: "phone",
    value: "",
    isPublic: false,
    isPrimary: false,
  });

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit(draft).then(() =>
          setDraft({
            type: draft.type,
            value: "",
            isPublic: false,
            isPrimary: false,
          }),
        );
      }}
    >
      <label className="grid gap-1.5">
        <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
          {t("contactType")}
        </span>
        <SelectField
          className={fieldClassName}
          onValueChange={(value) =>
            setDraft((current) => ({
              ...current,
              type: value as ContactDraft["type"],
            }))
          }
          options={CONTACT_TYPES.map((type) => ({
            value: type,
            label: t(`contactTypes.${type}`),
          }))}
          value={draft.type}
        />
      </label>
      <label className="grid gap-1.5">
        <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
          {t("contactValue")}
        </span>
        <input
          className={fieldClassName}
          onChange={(event) =>
            setDraft((current) => ({ ...current, value: event.target.value }))
          }
          required
          value={draft.value}
        />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium text-[#29464b]">
        <input
          checked={draft.isPublic}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              isPublic: event.target.checked,
            }))
          }
          type="checkbox"
        />
        {t("isPublic")}
      </label>
      <label className="flex items-center gap-2 text-sm font-medium text-[#29464b]">
        <input
          checked={draft.isPrimary}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              isPrimary: event.target.checked,
            }))
          }
          type="checkbox"
        />
        {t("isPrimary")}
      </label>
      <p className="text-xs leading-5 text-[#6b8185]">{t("contactPrivacyHint")}</p>
      <button
        className={primaryButtonClassName}
        disabled={submitting || draft.value.trim().length === 0}
        type="submit"
      >
        {t("addContact")}
      </button>
    </form>
  );
}
