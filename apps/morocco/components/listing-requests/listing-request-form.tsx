"use client";

import { useMutation } from "convex/react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useRef, useState } from "react";

import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LEAD_HONEYPOT_FIELD_NAME } from "@/lib/lead-honeypot";
import {
  LISTING_REQUEST_FILE_TYPES,
  LISTING_REQUEST_MAX_FILE_BYTES,
  listingRequestErrorMessageKey,
} from "@/lib/listing-request-errors";
import { useHydrated } from "@/lib/use-hydrated";

const requestTypes = ["correction", "removal", "objection"] as const;
const relationships = ["subject", "representative", "employee", "patient", "other"] as const;
type RequestType = (typeof requestTypes)[number];
type Relationship = (typeof relationships)[number];

const fieldClassName =
  "min-h-12 w-full min-w-0 rounded-xl border border-[#142d3220] bg-[#fcfcfa] px-4 text-[0.95rem] text-[#142d32] outline-none transition-[border-color,box-shadow] placeholder:text-[#6b8185] focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7820]";
const labelClassName = "text-sm font-semibold text-[#29464b]";
const submitClassName =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#087f78] px-5 text-sm font-bold text-white transition-colors hover:bg-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60 min-[560px]:w-fit";

/**
 * Public correction / removal / objection form. Submission is client-side
 * only and posts nothing to the URL, so requester details never reach the
 * address bar, history, or request logs.
 */
export function ListingRequestForm({ targetKind, slug }: { targetKind: "professional" | "company"; slug: string }) {
  const configured = useIsConvexConfigured();
  const hydrated = useHydrated();
  const t = useTranslations("listingRequest");
  const submit = useMutation(api.listingRequests.mutations.submitListingRequest);
  const generateUploadUrl = useMutation(api.listingRequests.mutations.generateListingRequestUploadUrl);
  const formId = useId();
  const tokenRef = useRef<string>(crypto.randomUUID());
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!configured) return <p className="text-sm text-[#567176]">{t("unavailable")}</p>;

  if (status === "success") {
    return (
      <div className="rounded-[1.25rem] border border-[#087f7830] bg-[#f4fbf9] px-5 py-6" role="status">
        <p className="flex items-center gap-2 text-lg font-semibold text-[#171d1f]">
          <CheckCircle2 aria-hidden="true" className="shrink-0 text-[#0f6b54]" size={22} />
          {t("successTitle")}
        </p>
        <p className="mt-2 text-sm leading-6 text-[#29464b]">{t("success")}</p>
      </div>
    );
  }

  async function uploadAttachment(file: File) {
    const uploadUrl = await generateUploadUrl({ submissionToken: tokenRef.current });
    const uploaded = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    if (!uploaded.ok) throw new Error("Upload failed");
    const { storageId } = await uploaded.json() as { storageId: Id<"_storage"> };
    return { storageId, fileName: file.name, contentType: file.type };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("attachment");
    const attachmentFile = file instanceof File && file.size > 0 ? file : null;
    if (attachmentFile && (
      !(LISTING_REQUEST_FILE_TYPES as readonly string[]).includes(attachmentFile.type) ||
      attachmentFile.size > LISTING_REQUEST_MAX_FILE_BYTES
    )) {
      setError(t("errors.file"));
      return;
    }
    setError(null);
    setStatus("submitting");
    try {
      const attachment = attachmentFile ? await uploadAttachment(attachmentFile) : undefined;
      await submit({
        targetKind,
        slug,
        requestType: String(data.get("requestType")) as RequestType,
        requesterName: String(data.get("requesterName") ?? ""),
        requesterEmail: String(data.get("requesterEmail") ?? ""),
        relationship: String(data.get("relationship")) as Relationship,
        message: String(data.get("message") ?? ""),
        submissionToken: tokenRef.current,
        ...(attachment ? { attachment } : {}),
        hpField: String(data.get(LEAD_HONEYPOT_FIELD_NAME) ?? ""),
      });
      form.reset();
      tokenRef.current = crypto.randomUUID();
      setStatus("success");
    } catch (caught) {
      setError(t(listingRequestErrorMessageKey(caught)));
      setStatus("idle");
    }
  }

  return (
    <form
      aria-busy={status === "submitting" || undefined}
      className="relative grid gap-5"
      // `post` keeps any pre-hydration native submit from copying personal
      // data into the URL; the button stays disabled until hydration.
      method="post"
      noValidate
      onSubmit={handleSubmit}
    >
      <fieldset className="m-0 grid min-w-0 gap-5 border-0 p-0" disabled={status === "submitting"}>
        <div aria-hidden="true" className="pointer-events-none absolute -left-[10000px] h-px w-px overflow-hidden opacity-0">
          <label htmlFor={`${formId}-hp`}>{t("honeypotLabel")}</label>
          <input
            autoComplete="off"
            data-1p-ignore="true"
            data-bwignore="true"
            data-form-type="other"
            data-lpignore="true"
            defaultValue=""
            id={`${formId}-hp`}
            name={LEAD_HONEYPOT_FIELD_NAME}
            tabIndex={-1}
            type="text"
          />
        </div>

        <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
          <legend className={`${labelClassName} mb-2`}>{t("typeLabel")}</legend>
          {requestTypes.map((type, index) => (
            <label
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-[#142d3214] bg-white px-4 py-3 text-sm text-[#29464b] has-checked:border-[#087f78] has-checked:bg-[#f4fbf9]"
              key={type}
            >
              <input className="mt-1 accent-[#087f78]" defaultChecked={index === 0} name="requestType" required type="radio" value={type} />
              <span>
                <span className="block font-semibold text-[#171d1f]">{t(`types.${type}`)}</span>
                <span className="block leading-6">{t(`typeHelp.${type}`)}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="grid gap-4 min-[560px]:grid-cols-2">
          <div className="grid gap-1.5">
            <label className={labelClassName} htmlFor={`${formId}-name`}>{t("name")}</label>
            <input autoComplete="name" className={fieldClassName} id={`${formId}-name`} maxLength={160} name="requesterName" required />
          </div>
          <div className="grid gap-1.5">
            <label className={labelClassName} htmlFor={`${formId}-email`}>{t("email")}</label>
            <input autoComplete="email" className={fieldClassName} id={`${formId}-email`} inputMode="email" maxLength={254} name="requesterEmail" required type="email" />
          </div>
        </div>

        <div className="grid gap-1.5">
          <label className={labelClassName} htmlFor={`${formId}-relationship`}>{t("relationshipLabel")}</label>
          <select className={fieldClassName} defaultValue="subject" id={`${formId}-relationship`} name="relationship" required>
            {relationships.map((relationship) => (
              <option key={relationship} value={relationship}>{t(`relationships.${relationship}`)}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-1.5">
          <label className={labelClassName} htmlFor={`${formId}-message`}>{t("message")}</label>
          <textarea className={`${fieldClassName} min-h-36 py-3`} id={`${formId}-message`} maxLength={4000} minLength={10} name="message" required />
          <p className="text-[0.8rem] leading-5 text-[#6b8185]">{t("messageHelp")}</p>
        </div>

        <div className="grid gap-1.5">
          <label className={labelClassName} htmlFor={`${formId}-file`}>{t("attachment")}</label>
          <input
            accept={LISTING_REQUEST_FILE_TYPES.join(",")}
            className="block w-full min-w-0 text-sm text-[#29464b] file:me-3 file:min-h-11 file:rounded-full file:border-0 file:bg-[#eefaf7] file:px-4 file:font-semibold file:text-[#09645f]"
            id={`${formId}-file`}
            name="attachment"
            type="file"
          />
          <p className="text-[0.8rem] leading-5 text-[#6b8185]">{t("attachmentHelp")}</p>
        </div>

        <p className="text-[0.8rem] leading-5 text-[#6b8185]">{t("privacyNote")}</p>

        {error ? (
          <p className="rounded-xl border border-[#c5303026] bg-[#fff5f5] px-3.5 py-3 text-sm font-semibold text-[#9b2c2c]" role="alert">{error}</p>
        ) : null}

        <button className={submitClassName} disabled={!hydrated} type="submit">
          {status === "submitting" ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={18} /> : null}
          {status === "submitting" ? t("submitting") : t("submit")}
        </button>
      </fieldset>
    </form>
  );
}
