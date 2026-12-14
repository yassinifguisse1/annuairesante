"use client";

import {
  Archive,
  CircleCheck,
  Eye,
  Globe2,
  LoaderCircle,
  Mail,
  MessageCircle,
  MessageSquareText,
  Phone,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { contactDisplayValue } from "@/components/public-profile/profile-layout";
import { Badge } from "@/components/ui/badge";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import type { AppLocale } from "@/i18n/locales";
import { cn } from "@/lib/utils";

/** Pieces shared by the Professional and Company private profile previews. */

const PREVIEW_LOCALES: readonly AppLocale[] = ["fr", "ar", "en"];

export function resolvePreviewOpeningHours(
  hours:
    | {
        weekly: PublicOpeningHours["weekly"];
        noteFr?: string;
        noteAr?: string;
        noteEn?: string;
      }
    | null
    | undefined,
  locale: AppLocale,
): PublicOpeningHours | null {
  if (!hours) return null;
  const note =
    (locale === "ar"
      ? hours.noteAr
      : locale === "en"
        ? hours.noteEn
        : hours.noteFr) ??
    hours.noteFr ??
    null;
  return { weekly: hours.weekly, note };
}

/** The text written in exactly this language, like the public page: no fallback. */
export function previewText(
  values: Partial<Record<AppLocale, string | undefined>>,
  locale: AppLocale,
): string | null {
  return values[locale]?.trim() || null;
}

type PreviewContact = {
  _id: string;
  type: "phone" | "whatsapp" | "email" | "website";
  value: string;
};

const CONTACT_ICON = {
  phone: Phone,
  whatsapp: MessageCircle,
  email: Mail,
  website: Globe2,
} as const;

export function ListingPreviewDialog({
  profileStatus,
  locale,
  open,
  onClose,
  children,
}: {
  profileStatus: ProviderProfileStatus;
  locale: AppLocale;
  open: boolean;
  onClose: () => void;
  /** Renders the listing in the language chosen inside the dialog. */
  children: (locale: AppLocale) => ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const providerT = useTranslations("provider");
  const t = useTranslations("provider.profilePreview");
  const [previewLocale, setPreviewLocale] = useState<AppLocale>(locale);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const noticeKey =
    profileStatus === "archived"
      ? "noticeArchived"
      : profileStatus === "published"
        ? "noticePublished"
        : "noticeDraft";

  return (
    <dialog
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden bg-transparent p-2 text-[#142d32] sm:p-5 open:grid backdrop:bg-[#142d3275]"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      ref={dialogRef}
    >
      <div className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-[1.5rem] border border-[#142d3220] bg-[#f4f7f6] shadow-[0_28px_90px_rgba(20,45,50,0.3)] sm:max-h-[calc(100dvh-2.5rem)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce6e3] bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <Badge className="border-[#087f7833] bg-[#eefaf7] text-[#09645f]">
              <Eye aria-hidden="true" size={13} />
              {t("badge")}
            </Badge>
            <Badge className="border-[#dce6e3] bg-[#f4f8f7] text-[#345459]">
              {providerT(`status.${profileStatus}`)}
            </Badge>
            <h2
              className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-base font-semibold text-[#171d1f] sm:text-lg"
              id={titleId}
            >
              {t("title")}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              aria-label={t("previewLanguage")}
              className="inline-flex rounded-full border border-[#142d3214] bg-[#f4f7f6] p-0.5"
              role="group"
            >
              {PREVIEW_LOCALES.map((item) => (
                <button
                  aria-pressed={previewLocale === item}
                  className={cn(
                    "min-h-8 rounded-full px-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]",
                    previewLocale === item
                      ? "bg-white text-[#09645f] shadow-xs"
                      : "text-[#567176] hover:text-[#142d32]",
                  )}
                  key={item}
                  onClick={() => setPreviewLocale(item)}
                  type="button"
                >
                  {providerT(`locale.${item}`)}
                </button>
              ))}
            </div>
            <button
              aria-label={t("close")}
              className={cn(secondaryButtonClassName, "min-h-9 px-3 text-xs")}
              onClick={onClose}
              type="button"
            >
              <X aria-hidden="true" size={15} />
              <span className="hidden sm:inline">{t("close")}</span>
            </button>
          </div>
        </div>

        <p
          className="border-b border-[#ead1ac] bg-[#fff8ec] px-4 py-2.5 text-xs leading-5 font-medium text-[#5c3b0d] sm:px-6"
          id={descriptionId}
        >
          {t(noticeKey)}
        </p>

        <div className="overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-6">
          {open ? children(previewLocale) : null}
        </div>
      </div>
      <button
        aria-label={t("close")}
        className="absolute inset-0 size-full bg-transparent"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
    </dialog>
  );
}

/** Toolbar button that opens the private preview. */
export function ProfilePreviewButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("provider.profilePreview");
  return (
    <button
      aria-haspopup="dialog"
      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white ps-3 pe-3.5 text-sm font-semibold text-[#29464b] shadow-[0_0_0_1px_rgba(20,45,50,0.12),0_1px_2px_rgba(20,45,50,0.06)] transition-[color,background-color,box-shadow,transform] duration-150 ease-out hover:bg-[#eefaf7] hover:text-[#085c57] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.34),0_2px_4px_rgba(8,127,120,0.08)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-9"
      onClick={onClick}
      type="button"
    >
      <Eye aria-hidden="true" className="shrink-0" size={15} strokeWidth={1.85} />
      <span>{t("openButton")}</span>
    </button>
  );
}

/** Read-only state of an archived listing: the banner, then its preview. */
export function ArchivedListingPreview({ children }: { children: ReactNode }) {
  const t = useTranslations("provider.profilePreview");
  const headingId = useId();
  return (
    <div className="grid min-w-0 gap-5">
      <section
        aria-labelledby={headingId}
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
            id={headingId}
          >
            {t("archivedBannerTitle")}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#5c3b0d]">
            {t("archivedBannerDescription")}
          </p>
        </div>
      </section>

      <div className="rounded-2xl border border-[#dce6e3] bg-[#f4f7f6] p-4 sm:p-5">
        {children}
      </div>
    </div>
  );
}

export function PreviewLoading({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs font-medium text-[#567176]">
      <LoaderCircle
        aria-hidden="true"
        className="animate-spin motion-reduce:animate-none"
        size={14}
      />
      {children}
    </p>
  );
}

/** Look-alikes of the public contact actions; nothing here is clickable. */
export function PreviewHeroActions({
  contacts,
  labels,
}: {
  contacts: readonly PreviewContact[];
  labels: { call: string; whatsapp: string; sendRequest: string };
}) {
  const primaryPhone = contacts.find((contact) => contact.type === "phone");
  const primaryWhatsapp = contacts.find(
    (contact) => contact.type === "whatsapp",
  );
  return (
    <>
      {primaryPhone ? (
        <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#087f78] px-5 text-[0.86rem] font-bold text-white opacity-90">
          <Phone aria-hidden="true" size={16} strokeWidth={2} />
          {labels.call}
          <span className="font-semibold opacity-85" dir="ltr">
            {contactDisplayValue(primaryPhone)}
          </span>
        </span>
      ) : null}
      {primaryWhatsapp ? (
        <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#128c4a] px-5 text-[0.86rem] font-bold text-white opacity-90">
          <MessageCircle aria-hidden="true" size={16} strokeWidth={2} />
          {labels.whatsapp}
        </span>
      ) : null}
      <span className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white/85 px-5 text-[0.86rem] font-bold text-[#142d32] shadow-[0_0_0_1px_rgba(20,45,50,0.12)]">
        <MessageSquareText aria-hidden="true" size={17} strokeWidth={2} />
        {labels.sendRequest}
      </span>
    </>
  );
}

export function PreviewServiceList({
  services,
}: {
  services: readonly { key: string; name: string }[];
}) {
  return (
    <ul className="m-0 grid list-none gap-x-6 gap-y-3 p-0 min-[640px]:grid-cols-2">
      {services.map((service) => (
        <li
          className="flex items-start gap-2.5 text-[0.95rem] text-[#29464b] [overflow-wrap:anywhere]"
          key={service.key}
        >
          <CircleCheck
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[#087f78]"
            size={18}
            strokeWidth={2}
          />
          {service.name}
        </li>
      ))}
    </ul>
  );
}

export function PreviewContactCard({
  id,
  contacts,
  privateContactCount,
  copy,
}: {
  id: string;
  contacts: readonly PreviewContact[];
  privateContactCount: number;
  copy: {
    title: string;
    description: string;
    labels: Record<PreviewContact["type"], string>;
  };
}) {
  const previewT = useTranslations("provider.profilePreview");
  return (
    <section
      aria-labelledby={id}
      className="relative isolate min-w-0 overflow-hidden rounded-[1.75rem] bg-[linear-gradient(160deg,#0c524d_0%,#083b38_100%)] p-3 text-white shadow-[0_24px_48px_-28px_rgba(8,59,56,0.7)]"
    >
      <div className="px-3 pt-3 pb-4">
        <h3
          className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.2rem] font-semibold tracking-[-0.03em]"
          id={id}
        >
          {copy.title}
        </h3>
        <p className="mt-1.5 text-[0.88rem] leading-6 text-white/75">
          {copy.description}
        </p>
      </div>
      {contacts.length > 0 ? (
        <ul className="m-0 grid min-w-0 list-none gap-1.5 p-0">
          {contacts.map((contact) => {
            const Icon = CONTACT_ICON[contact.type];
            return (
              <li
                className="flex min-h-14 min-w-0 items-center gap-3 rounded-2xl bg-white/[0.08] p-2 pe-3 text-white"
                key={contact._id}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    contact.type === "whatsapp"
                      ? "bg-[#25d366] text-[#083b38]"
                      : "bg-white/[0.12] text-[#9fe7d8]",
                  )}
                >
                  <Icon aria-hidden="true" size={18} strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-white/65">
                    {copy.labels[contact.type]}
                  </span>
                  <span
                    className="block truncate text-[0.95rem] font-semibold rtl:text-end"
                    dir="ltr"
                  >
                    {contactDisplayValue(contact)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mx-3 mb-2 rounded-xl bg-white/[0.08] px-3 py-2.5 text-xs leading-5 text-white/80">
          {previewT("noPublicContacts")}
        </p>
      )}
      {privateContactCount > 0 ? (
        <p className="mx-3 mt-3 mb-1 text-xs leading-5 text-white/65">
          {previewT("privateContactsHidden", {
            count: privateContactCount,
          })}
        </p>
      ) : null}
    </section>
  );
}
