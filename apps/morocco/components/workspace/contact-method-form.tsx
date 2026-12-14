"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { SettingsActionButton } from "@/components/workspace/settings-controls";
import { SettingsDataTable } from "@/components/workspace/settings-data-table";
import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { cn } from "@/lib/utils";

const CONTACT_TYPES = ["phone", "whatsapp", "email", "website"] as const;

type ContactDraft = {
  type: (typeof CONTACT_TYPES)[number];
  value: string;
  isPublic: boolean;
  isPrimary: boolean;
};
type ContactUpdate = Omit<ContactDraft, "type">;
type ContactRecord<Id extends string> = ContactDraft & {
  _id: Id;
  status: "active" | "archived";
};

export function ContactSettings<Id extends string>({
  contacts,
  label,
  onAdd,
  onEdit,
  onRemove,
}: {
  contacts: ContactRecord<Id>[];
  label?: string;
  onAdd: (draft: ContactDraft) => Promise<unknown>;
  onEdit: (id: Id, draft: ContactUpdate) => Promise<unknown>;
  onRemove: (id: Id) => Promise<unknown>;
}) {
  const t = useTranslations("provider");

  return (
    <SettingsDataTable
      addLabel={t("addContact")}
      columnClasses={{
        type: "hidden sm:table-cell",
        visibility: "hidden sm:table-cell",
      }}
      columns={[
        {
          id: "contact",
          header: t("settings.contactDetails"),
          cell: ({ row: { original: contact } }) => (
            <div className="grid min-w-0 gap-1">
              <p className="font-semibold wrap-anywhere">
                <bdi>{contact.value}</bdi>
              </p>
              <p className="text-xs text-[#50676b] sm:hidden">
                {t(`contactTypes.${contact.type}`)} ·{" "}
                {t(contact.isPublic ? "isPublic" : "isPrivate")}
              </p>
              {contact.isPrimary && (
                <Badge className="w-fit border-[#bddfd5] bg-[#edf8f4] text-[#126044]">
                  {t("isPrimary")}
                </Badge>
              )}
            </div>
          ),
        },
        {
          id: "type",
          header: t("contactType"),
          cell: ({ row }) => t(`contactTypes.${row.original.type}`),
        },
        {
          id: "visibility",
          header: t("settings.visibility"),
          cell: ({ row: { original } }) => (
            <Badge
              className={
                original.isPublic
                  ? "border-[#bddfd5] bg-[#edf8f4] text-[#126044]"
                  : "border-[#e7c98f] bg-[#fff8ea] text-[#6d4510]"
              }
            >
              {t(original.isPublic ? "isPublic" : "isPrivate")}
            </Badge>
          ),
        },
      ]}
      empty={t("emptyContacts")}
      label={label ?? t("nav.contacts")}
      onAdd={onAdd}
      onEdit={({ _id }, { isPrimary, isPublic, value }) =>
        onEdit(_id, { isPrimary, isPublic, value })
      }
      onRemove={({ _id }) => onRemove(_id)}
      renderEditor={({ row, pending, ...props }) => (
        <ContactMethodForm
          {...(row ? { initial: row } : {})}
          disabled={pending}
          pending={pending}
          {...props}
        />
      )}
      rowId={({ _id }) => _id}
      rowName={({ value }) => value}
      rows={contacts.filter(({ status }) => status === "active")}
    />
  );
}

const EMPTY_CONTACT: ContactDraft = {
  type: "phone",
  value: "",
  isPublic: true,
  isPrimary: false,
};

function ContactMethodForm({
  initial,
  onSubmit,
  onCancel,
  onChange,
  pending,
  disabled,
}: {
  initial?: ContactDraft;
  onSubmit: (draft: ContactDraft) => Promise<boolean>;
  onCancel?: () => void;
  onChange: () => void;
  pending: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("provider");
  const [draft, setDraft] = useState(initial ?? EMPTY_CONTACT);
  // Websites are typed as text so `www.exemple.ma` is accepted; the server adds https://.
  const inputType =
    draft.type === "email" ? "email" : draft.type === "website" ? "text" : "tel";
  const unchanged =
    initial &&
    draft.value === initial.value &&
    draft.isPublic === initial.isPublic &&
    draft.isPrimary === initial.isPrimary;

  return (
    <form
      aria-busy={pending}
      className="grid gap-3 rounded-xl bg-[#f5f9f7] p-3 sm:p-4"
      onChange={onChange}
      onSubmit={async (event) => {
        event.preventDefault();
        if (disabled || unchanged || !draft.value.trim()) return;
        if ((await onSubmit(draft)) && !initial)
          setDraft({ ...EMPTY_CONTACT, type: draft.type });
      }}
    >
      <fieldset
        className="grid min-w-0 gap-3 sm:grid-cols-2"
        disabled={disabled}
      >
        {!initial && (
          <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
            {t("contactType")}
            <select
              className={fieldClassName}
              value={draft.type}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  type: event.target.value as ContactDraft["type"],
                })
              }
            >
              {CONTACT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`contactTypes.${type}`)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="grid gap-1.5 text-sm font-semibold text-[#29464b]">
          {t(`contactTypes.${draft.type}`)}
          <input
            className={fieldClassName}
            dir="ltr"
            inputMode={draft.type === "website" ? "url" : undefined}
            placeholder={
              inputType === "tel"
                ? "06 12 34 56 78"
                : draft.type === "website"
                  ? "www.exemple.ma"
                  : undefined
            }
            required
            type={inputType}
            value={draft.value}
            onChange={(event) =>
              setDraft({ ...draft, value: event.target.value })
            }
          />
        </label>
        <div
          className={cn(
            "grid gap-2 rounded-xl border p-3 sm:col-span-2",
            draft.isPublic
              ? "border-[#bddfd5] bg-[#edf8f4]"
              : "border-[#e7c98f] bg-[#fff8ea]",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex min-h-10 items-center gap-2 text-sm font-semibold text-[#142d32]">
              <input
                checked={draft.isPublic}
                className="size-4 accent-[#087f78]"
                onChange={(event) =>
                  setDraft({ ...draft, isPublic: event.target.checked })
                }
                type="checkbox"
              />
              {t("settings.showPublic")}
            </label>
            <Badge
              className={
                draft.isPublic
                  ? "border-[#bddfd5] bg-white text-[#126044]"
                  : "border-[#e7c98f] bg-[#fff3d6] text-[#6d4510]"
              }
            >
              {draft.isPublic ? (
                <Eye aria-hidden="true" size={13} />
              ) : (
                <EyeOff aria-hidden="true" size={13} />
              )}
              {t(
                draft.isPublic
                  ? "settings.contactVisibilityPublic"
                  : "settings.contactVisibilityPrivate",
              )}
            </Badge>
          </div>
          {!draft.isPublic && (
            <p className="text-xs leading-5 font-medium text-[#6d4510]">
              {t("settings.contactPrivateWarning")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-x-4 sm:col-span-2">
          <label className="flex min-h-10 items-center gap-2 text-sm text-[#29464b]">
            <input
              checked={draft.isPrimary}
              className="size-4 accent-[#087f78]"
              onChange={(event) =>
                setDraft({ ...draft, isPrimary: event.target.checked })
              }
              type="checkbox"
            />
            {t("isPrimary")}
          </label>
        </div>
      </fieldset>
      <p className="text-sm text-[#50676b]">{t("contactPrivacyHint")}</p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel && (
          <button
            className={secondaryButtonClassName}
            disabled={disabled}
            onClick={onCancel}
            type="button"
          >
            {t("settings.cancel")}
          </button>
        )}
        <SettingsActionButton
          action={initial ? "save" : "add"}
          disabled={disabled || unchanged || !draft.value.trim()}
          pending={pending}
          type="submit"
        >
          {t(initial ? "save" : "addContact")}
        </SettingsActionButton>
      </div>
    </form>
  );
}
