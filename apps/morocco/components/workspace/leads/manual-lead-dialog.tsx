"use client";

import { useMutation, useQuery } from "convex/react";
import { LoaderCircle, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type {
  LeadProviderRef,
  LeadStatus,
  ManualLeadSource,
} from "@/convex/leads/validators";
import { LEAD_STATUS_KEYS, MANUAL_LEAD_SOURCE_KEYS } from "@/domain/lead-display";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

const manualErrorKeys = {
  INVALID_LEAD_CONTACT_NAME: "manual.errors.invalidName",
  INVALID_LEAD_MESSAGE: "manual.errors.invalidMessage",
  INVALID_LEAD_EMAIL: "manual.errors.invalidEmail",
  INVALID_LEAD_PHONE: "manual.errors.invalidPhone",
  LEAD_CONTACT_CHANNEL_REQUIRED: "manual.errors.contactRequired",
  LEAD_LISTING_ARCHIVED: "manual.errors.archived",
  LEAD_PRODUCT_UNAVAILABLE: "manual.errors.productUnavailable",
  FORBIDDEN: "manual.errors.forbidden",
  COUNTRY_USER_INACTIVE: "manual.errors.forbidden",
  ACCOUNT_SUSPENDED: "manual.errors.forbidden",
} as const;

function manualErrorKey(error: unknown) {
  const code = getConvexErrorCode(error);
  return code && Object.hasOwn(manualErrorKeys, code)
    ? manualErrorKeys[code as keyof typeof manualErrorKeys]
    : "manual.errors.generic";
}

export function ManualLeadDialog({
  provider,
  onCreated,
}: {
  provider: LeadProviderRef;
  onCreated?: () => void;
}) {
  const t = useTranslations("leadsInbox");
  const locale = useLocale();
  const createManualLead = useMutation(api.leads.manual.createManualLead);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [source, setSource] = useState<ManualLeadSource>("manual_phone");
  const [status, setStatus] = useState<LeadStatus>("new");
  const [message, setMessage] = useState("");
  const [productId, setProductId] = useState("");
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const products = useQuery(
    api.leads.manual.listManualLeadProducts,
    opened && provider.kind === "company" ? { companyId: provider.id, locale } : "skip",
  );
  // A product removed while the dialog is open is no longer selected.
  const product = products?.find(({ id }) => id === productId);

  const titleId = useId();
  const descriptionId = useId();
  const nameId = useId();
  const phoneId = useId();
  const emailId = useId();
  const sourceId = useId();
  const statusId = useId();
  const productFieldId = useId();
  const messageId = useId();
  const hintId = useId();

  function resetForm() {
    setContactName("");
    setContactPhone("");
    setContactEmail("");
    setSource("manual_phone");
    setStatus("new");
    setMessage("");
    setProductId("");
    setError(null);
  }

  function openDialog() {
    setError(null);
    setOpened(true);
    dialogRef.current?.showModal();
    requestAnimationFrame(() => nameInputRef.current?.focus());
  }

  function dismiss() {
    if (!saving.current) dialogRef.current?.close();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;

    const trimmedPhone = contactPhone.trim();
    const trimmedEmail = contactEmail.trim();
    if (!trimmedPhone && !trimmedEmail) {
      setError(t("manual.errors.contactRequired"));
      return;
    }

    saving.current = true;
    setBusy(true);
    setError(null);

    try {
      await createManualLead({
        provider,
        contactName,
        ...(trimmedEmail ? { contactEmail: trimmedEmail } : {}),
        ...(trimmedPhone ? { contactPhone: trimmedPhone } : {}),
        message,
        source,
        status,
        ...(product ? { companyEquipmentId: product.id } : {}),
      });
      resetForm();
      dialogRef.current?.close();
      onCreated?.();
    } catch (caught: unknown) {
      setError(t(manualErrorKey(caught)));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const inputClass = cn(fieldClassName, "min-h-11 rounded-lg bg-white px-3");

  return (
    <>
      <Button aria-haspopup="dialog" onClick={openDialog} type="button">
        <Plus aria-hidden="true" />
        {t("manual.addButton")}
      </Button>
      <dialog
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden bg-transparent p-4 text-[#142d32] open:grid backdrop:bg-[#142d3266]"
        onCancel={(event) => {
          if (saving.current) event.preventDefault();
        }}
        ref={dialogRef}
      >
        <div className="relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-[1.35rem] border border-[#142d3220] bg-white p-6 shadow-[0_28px_90px_rgba(20,45,50,0.3)] min-[560px]:p-7">
          <h2
            className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-2xl font-medium tracking-[-0.035em] text-[#171d1f] [text-wrap:balance]"
            id={titleId}
          >
            {t("manual.title")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#567176]" id={descriptionId}>
            {t("manual.description")}
          </p>

          <form
            aria-busy={busy || undefined}
            className="mt-5 grid gap-4"
            onSubmit={handleSubmit}
          >
            <div className="grid gap-1.5">
              <label className="text-sm font-semibold text-[#29464b]" htmlFor={nameId}>
                {t("manual.contactName")}
              </label>
              <input
                autoComplete="name"
                className={inputClass}
                dir="auto"
                id={nameId}
                maxLength={160}
                onChange={(event) => setContactName(event.currentTarget.value)}
                placeholder={t("manual.contactNamePlaceholder")}
                readOnly={busy}
                ref={nameInputRef}
                required
                type="text"
                value={contactName}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label className="text-sm font-semibold text-[#29464b]" htmlFor={phoneId}>
                  {t("manual.contactPhone")}
                </label>
                <input
                  aria-describedby={hintId}
                  autoComplete="tel"
                  className={inputClass}
                  dir="ltr"
                  id={phoneId}
                  maxLength={32}
                  onChange={(event) => setContactPhone(event.currentTarget.value)}
                  placeholder={t("manual.contactPhonePlaceholder")}
                  readOnly={busy}
                  type="tel"
                  value={contactPhone}
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-sm font-semibold text-[#29464b]" htmlFor={emailId}>
                  {t("manual.contactEmail")}
                </label>
                <input
                  aria-describedby={hintId}
                  autoComplete="email"
                  className={inputClass}
                  dir="ltr"
                  id={emailId}
                  maxLength={254}
                  onChange={(event) => setContactEmail(event.currentTarget.value)}
                  placeholder={t("manual.contactEmailPlaceholder")}
                  readOnly={busy}
                  type="email"
                  value={contactEmail}
                />
              </div>
            </div>
            <p className="-mt-2 text-xs text-[#50676b]" id={hintId}>
              {t("manual.contactHint")}
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label className="text-sm font-semibold text-[#29464b]" htmlFor={sourceId}>
                  {t("manual.source")}
                </label>
                <select
                  className={inputClass}
                  disabled={busy}
                  id={sourceId}
                  onChange={(event) =>
                    setSource(event.currentTarget.value as ManualLeadSource)
                  }
                  value={source}
                >
                  {MANUAL_LEAD_SOURCE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {t(`source.${key}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label className="text-sm font-semibold text-[#29464b]" htmlFor={statusId}>
                  {t("manual.status")}
                </label>
                <select
                  className={inputClass}
                  disabled={busy}
                  id={statusId}
                  onChange={(event) =>
                    setStatus(event.currentTarget.value as LeadStatus)
                  }
                  value={status}
                >
                  {LEAD_STATUS_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {t(`status.${key}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {products && products.length > 0 && (
              <div className="grid min-w-0 gap-1.5">
                <label className="text-sm font-semibold text-[#29464b]" htmlFor={productFieldId}>
                  {t("manual.equipment")}
                </label>
                <select
                  className={cn(inputClass, "min-w-0")}
                  disabled={busy}
                  id={productFieldId}
                  onChange={(event) => setProductId(event.currentTarget.value)}
                  value={product?.id ?? ""}
                >
                  <option value="">{t("manual.equipmentNone")}</option>
                  {products.map(({ brand, id, name }) => (
                    <option key={id} value={id}>
                      {[name ?? t("equipment"), brand].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid gap-1.5">
              <label className="text-sm font-semibold text-[#29464b]" htmlFor={messageId}>
                {t("manual.message")}
              </label>
              <textarea
                className={cn(inputClass, "min-h-24 resize-y py-2.5 leading-6")}
                dir="auto"
                id={messageId}
                maxLength={4000}
                onChange={(event) => setMessage(event.currentTarget.value)}
                placeholder={t("manual.messagePlaceholder")}
                readOnly={busy}
                required
                rows={4}
                value={message}
              />
            </div>

            {error && (
              <p className="text-sm font-semibold text-[#9b2c2c]" role="alert">
                {error}
              </p>
            )}

            <div className="mt-2 flex flex-wrap justify-end gap-3">
              <button
                className={secondaryButtonClassName}
                disabled={busy}
                onClick={dismiss}
                type="button"
              >
                {t("manual.cancel")}
              </button>
              <button
                className={primaryButtonClassName}
                disabled={busy || !contactName.trim() || !message.trim()}
                type="submit"
              >
                {busy && (
                  <LoaderCircle
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none"
                    size={16}
                  />
                )}
                {t(busy ? "manual.saving" : "manual.submit")}
              </button>
            </div>
          </form>
        </div>
        <button
          aria-hidden="true"
          className="absolute inset-0 size-full bg-transparent"
          disabled={busy}
          onClick={dismiss}
          onPointerDown={(event) => event.preventDefault()}
          tabIndex={-1}
          type="button"
        />
      </dialog>
    </>
  );
}
