"use client";

import { useMutation, useQuery } from "convex/react";
import { CheckCircle2, Info, LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useRef, useState } from "react";

import { PROFILE_FORM_ID } from "@/components/public-profile/profile-links";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import {
  PublicContactList,
  type PublicContactListProps,
} from "@/components/public-profile/public-contact-list";
import { api } from "@/convex/_generated/api";
import { isSupportedLocale } from "@/i18n/locales";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { leadErrorMessageKey } from "@/lib/lead-errors";
import { cn } from "@/lib/utils";
import { LEAD_HONEYPOT_FIELD_NAME } from "@/lib/lead-honeypot";
import { useHydrated } from "@/lib/use-hydrated";

const fieldClassName =
  "min-h-12 w-full min-w-0 rounded-xl border border-[#142d3220] bg-[#fcfcfa] px-4 text-[0.95rem] text-[#142d32] outline-none transition-[border-color,box-shadow] placeholder:text-[#6b8185] focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7820]";
const labelClassName = "text-[0.84rem] font-semibold text-[#29464b]";
const submitClassName =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#087f78] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(8,127,120,0.18)] transition-[background-color,scale] duration-150 hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transform-none";

type LeadFormProps = {
  targetType: "professional" | "company";
  slug: string;
  /** The listing's public contacts, offered instead of the form when nobody manages the listing. */
  contacts: PublicContactListProps["contacts"];
  contactLabels: PublicContactListProps["labels"];
  className?: string | undefined;
  /** Set on a product page: the request then says which equipment it is about. */
  product?: { name: string; productSlug: string };
};

/**
 * Public Lead form. It is offered only when someone can read the request: the
 * server answers whether the listing has an active owner or manager (B2, S22).
 * Otherwise the visitor sees the listing's phone and WhatsApp contacts and a
 * "not managed yet" note; the claim call to action renders below the form slot.
 */
export function LeadContactForm(props: LeadFormProps) {
  const configured = useIsConvexConfigured();
  if (!configured) return null;
  return <LeadContactFormContent {...props} />;
}

function UnmanagedListingNotice({
  contacts,
  contactLabels,
  formId,
  className,
}: Pick<LeadFormProps, "contacts" | "contactLabels" | "className"> & {
  formId: string;
}) {
  const t = useTranslations("leadForm");
  const direct = contacts.filter(
    ({ type }) => type === "phone" || type === "whatsapp",
  );
  return (
    <section
      aria-labelledby={`${formId}-unmanaged`}
      className={cn(
        "scroll-mt-28 rounded-[1.25rem] border border-[#142d3214] bg-[#f5f8f7] px-5 py-6",
        className,
      )}
      data-testid="lead-form-unmanaged"
      id={PROFILE_FORM_ID}
    >
      <h2
        className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold tracking-[-0.035em] text-[#171d1f]"
        id={`${formId}-unmanaged`}
      >
        <Info aria-hidden="true" className="text-[#087f78]" size={20} />
        {t("unmanagedTitle")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-[#29464b]">
        {t(direct.length > 0 ? "unmanagedNote" : "unmanagedNoContacts")}
      </p>
      {direct.length > 0 ? (
        <div className="mt-4">
          <PublicContactList contacts={direct} labels={contactLabels} />
        </div>
      ) : null}
    </section>
  );
}

function LeadContactFormContent({
  targetType,
  slug,
  contacts,
  contactLabels,
  className,
  product,
}: LeadFormProps) {
  const hydrated = useHydrated();
  const t = useTranslations("leadForm");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : undefined;
  const available = useQuery(api.leads.availability.isLeadFormAvailable, {
    targetType,
    slug,
  });
  const submitLead = useMutation(api.leads.mutations.submitPublicLead);
  const formId = useId();
  const [status, setStatus] = useState<"idle" | "submitting" | "success">(
    "idle",
  );
  const [unmanaged, setUnmanaged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef<string>(crypto.randomUUID());

  const cta =
    targetType === "professional" ? t("ctaProfessional") : t("ctaCompany");

  if (status !== "success" && (available === false || unmanaged)) {
    return (
      <UnmanagedListingNotice
        className={className}
        contactLabels={contactLabels}
        contacts={contacts}
        formId={formId}
      />
    );
  }
  // While availability loads (and in the server render) the form shows with
  // its button disabled; an unmanaged listing then swaps to the notice above.

  if (status === "success") {
    return (
      <section
        aria-labelledby={`${formId}-title`}
        className={cn(
          "scroll-mt-28 rounded-[1.25rem] border border-[#087f7830] bg-[#f4fbf9] px-5 py-6",
          className,
        )}
        id={PROFILE_FORM_ID}
      >
        <h2
          className="flex items-center gap-2 font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold text-[#171d1f]"
          id={`${formId}-title`}
        >
          <CheckCircle2
            aria-hidden="true"
            className="text-[#0f6b54]"
            size={22}
          />
          {cta}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#29464b]" role="status">
          {t("success")}
        </p>
      </section>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const contactEmail = String(data.get("contactEmail") ?? "").trim();
    const contactPhone = String(data.get("contactPhone") ?? "").trim();
    if (contactEmail.length === 0 && contactPhone.length === 0) {
      setError(t("errors.contactRequired"));
      return;
    }
    setError(null);
    setStatus("submitting");
    try {
      await submitLead({
        targetType,
        slug,
        contactName: String(data.get("contactName") ?? ""),
        ...(contactEmail.length > 0 ? { contactEmail } : {}),
        ...(contactPhone.length > 0 ? { contactPhone } : {}),
        message: String(data.get("message") ?? ""),
        source:
          targetType === "professional"
            ? "professional_profile"
            : product
              ? "medical_equipment"
              : "company_profile",
        submissionToken: tokenRef.current,
        hpField: String(data.get(LEAD_HONEYPOT_FIELD_NAME) ?? ""),
        ...(product ? { productSlug: product.productSlug } : {}),
        ...(locale ? { locale } : {}),
      });
      form.reset();
      tokenRef.current = crypto.randomUUID();
      setStatus("success");
    } catch (caught) {
      setStatus("idle");
      // The last manager left between page load and submission.
      if (getConvexErrorCode(caught) === "LEAD_TARGET_UNMANAGED") {
        setUnmanaged(true);
        return;
      }
      setError(t(leadErrorMessageKey(caught)));
    }
  }

  return (
    <section
      aria-labelledby={`${formId}-title`}
      className={cn(
        "@container min-w-0 scroll-mt-28 rounded-[1.25rem] bg-white px-5 py-6 shadow-[0_0_0_1px_rgba(20,45,50,0.07),0_1px_2px_rgba(20,45,50,0.04),0_12px_32px_-20px_rgba(20,45,50,0.16)]",
        className,
      )}
      id={PROFILE_FORM_ID}
    >
      <h2
        className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl font-semibold tracking-[-0.035em] text-[#171d1f]"
        id={`${formId}-title`}
      >
        {cta}
      </h2>
      <p className="mt-1.5 text-sm leading-6 text-[#567176] [text-wrap:pretty]">
        {t("intro")}
      </p>

      <form
        aria-busy={status === "submitting" || undefined}
        className="relative mt-5 grid gap-4"
        // Submission needs the client handler. Until hydration the button stays
        // disabled, and `post` keeps any native fallback submit from copying
        // contact details into the page URL, history, or request logs.
        method="post"
        noValidate
        onSubmit={handleSubmit}
      >
        <fieldset
          className="m-0 grid min-w-0 gap-4 border-0 p-0"
          disabled={status === "submitting"}
        >
          {/*
            Honeypot: non-semantic name (not website/url/email/phone) so browser
            autofill and password managers do not populate it. Hidden from the
            accessibility tree and keyboard; bots that fill every input trip it.
          */}
          <div aria-hidden="true" className="pointer-events-none absolute -start-[10000px] h-px w-px overflow-hidden opacity-0">
            <label htmlFor={`${formId}-hp`}>{t("honeypotLabel")}</label>
            <input
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              data-lpignore="true"
              defaultValue=""
              id={`${formId}-hp`}
              name={LEAD_HONEYPOT_FIELD_NAME}
              spellCheck={false}
              tabIndex={-1}
              type="text"
            />
          </div>

          <div className="grid gap-1.5">
            <label className={labelClassName} htmlFor={`${formId}-name`}>
              {t("name")}
            </label>
            <input
              autoComplete="name"
              className={fieldClassName}
              id={`${formId}-name`}
              maxLength={160}
              name="contactName"
              required
            />
          </div>

          <div className="grid gap-4 @[26rem]:grid-cols-2">
            <div className="grid gap-1.5">
              <label className={labelClassName} htmlFor={`${formId}-email`}>
                {t("email")}
              </label>
              <input
                autoComplete="email"
                className={fieldClassName}
                id={`${formId}-email`}
                inputMode="email"
                maxLength={254}
                name="contactEmail"
                type="email"
              />
            </div>
            <div className="grid gap-1.5">
              <label className={labelClassName} htmlFor={`${formId}-phone`}>
                {t("phone")}
              </label>
              <input
                autoComplete="tel"
                className={fieldClassName}
                id={`${formId}-phone`}
                inputMode="tel"
                maxLength={32}
                name="contactPhone"
                placeholder="06 12 34 56 78"
                type="tel"
              />
            </div>
          </div>
          <p className="-mt-2 text-[0.8rem] text-[#6b8185]">
            {t("contactHint")}
          </p>

          <div className="grid gap-1.5">
            <label className={labelClassName} htmlFor={`${formId}-message`}>
              {t("message")}
            </label>
            <textarea
              className={`${fieldClassName} min-h-32 py-3`}
              defaultValue={product ? t("productMessage", { product: product.name }) : undefined}
              id={`${formId}-message`}
              maxLength={4000}
              name="message"
              required
            />
            <p className="text-[0.8rem] leading-5 text-[#6b8185]">
              {t("privacyNote")}
            </p>
          </div>

          {error ? (
            <p
              className="rounded-xl border border-[#c5303026] bg-[#fff5f5] px-3.5 py-3 text-sm font-semibold text-[#9b2c2c]"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <button
            className={submitClassName}
            disabled={!hydrated || available !== true}
            type="submit"
          >
            {status === "submitting" ? (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
                size={18}
              />
            ) : null}
            {status === "submitting" ? t("submitting") : t("submit")}
          </button>
        </fieldset>
        <p className="text-[0.8rem] leading-5 text-[#6b8185]">
          {t("emergencyNote")}
        </p>
      </form>
    </section>
  );
}
