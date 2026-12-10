"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, ArrowUpRight, Download, Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useState } from "react";

import { ReasonConfirmDialog } from "@/components/ui/reason-confirm-dialog";
import { listingRequestStatusBadgeClass } from "@/components/workspace/admin-listing-requests";
import { AdminPageHeading, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import {
  dangerButtonClassName,
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { nextListingRequestStatuses, type ListingRequestStatus } from "@/domain/listing-requests";
import { formatDate, formatNumber } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

const dateOptions = { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" } as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-[#50676b]">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-[#243e42] wrap-anywhere">{children}</dd>
    </div>
  );
}

export function AdminListingRequestDetail({ requestId, canPublishProfessionals, canPublishCompanies }: Readonly<{
  requestId: string;
  canPublishProfessionals: boolean;
  canPublishCompanies: boolean;
}>) {
  const t = useTranslations("adminRequests");
  const locale = useLocale();
  const request = useQuery(api.listingRequests.queries.getListingRequest, { requestId });
  const updateStatus = useMutation(api.listingRequests.mutations.updateListingRequestStatus);
  const addNote = useMutation(api.listingRequests.mutations.addListingRequestNote);
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function errorMessage(caught: unknown) {
    const code = getConvexErrorCode(caught);
    if (code === "LISTING_REQUEST_STATUS_CHANGED") return t("errors.changed");
    if (code === "FORBIDDEN") return t("errors.forbidden");
    return t("errors.generic");
  }

  if (request === undefined) {
    return <p className="text-sm text-[#50676b]" role="status">{t("loading")}</p>;
  }
  if (request === null) {
    return (
      <div className="grid gap-4">
        <AdminPageHeading title={t("notFound")} />
        <Link className={`${secondaryButtonClassName} w-fit`} href={pathnames.workspaceAdminRequests}>{t("backToQueue")}</Link>
      </div>
    );
  }

  const id = request._id as Id<"listingRequests">;
  const target = request.target;
  const canActOnListing = target !== null &&
    (target.kind === "professional" ? canPublishProfessionals : canPublishCompanies);
  const listingAdminHref = target === null ? null : target.kind === "professional"
    ? pathnames.workspaceAdminProfessionalDetail(target.slug)
    : pathnames.workspaceAdminCompanyDetail(target.slug);
  const publicHref = target === null || target.profileStatus !== "published" ? null : target.kind === "professional"
    ? pathnames.professional(target.slug)
    : pathnames.company(target.slug);

  async function moveTo(status: ListingRequestStatus, reason?: string) {
    setError(null);
    await updateStatus({ requestId: id, status, expectedStatus: request!.status, ...(reason ? { reason } : {}) });
  }

  async function submitNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (note.trim().length === 0 || savingNote) return;
    setSavingNote(true);
    setError(null);
    try {
      await addNote({ requestId: id, note });
      setNote("");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="grid gap-5">
      <Link className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-[#09645f] hover:underline" href={pathnames.workspaceAdminRequests}>
        <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100" size={16} />
        {t("backToQueue")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <AdminPageHeading
          description={target ? target.displayName : t("listingUnavailable")}
          title={t(`types.${request.requestType}`)}
        />
        <span className={`inline-flex w-max rounded-full px-3 py-1 text-sm font-semibold ${listingRequestStatusBadgeClass[request.status]}`} data-testid="request-status">
          {t(`statuses.${request.status}`)}
        </span>
      </div>

      {error && <p className="rounded-xl border border-[#c5303026] bg-[#fff5f5] px-3.5 py-3 text-sm font-semibold text-[#9b2c2c]" role="alert">{error}</p>}

      <section aria-labelledby="request-details" className={`${adminReviewPanelClass} grid gap-4 p-4 sm:p-5`}>
        <h2 className="text-lg font-semibold text-[#172e32]" id="request-details">{t("detail.title")}</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label={t("detail.received")}>
            <time dateTime={new Date(request.createdAt).toISOString()}>{formatDate(request.createdAt, locale, dateOptions)}</time>
          </Field>
          <Field label={t("detail.listing")}>
            {target ? <><bdi>{target.displayName}</bdi> · {t(`targetKinds.${target.kind}`)} · {t(`listingStatuses.${target.profileStatus}`)}</> : t("listingUnavailable")}
          </Field>
          <Field label={t("detail.requesterName")}><bdi>{request.requesterName}</bdi></Field>
          <Field label={t("detail.requesterEmail")}>
            <a className="text-[#09645f] underline underline-offset-4" href={`mailto:${request.requesterEmail}`}><bdi>{request.requesterEmail}</bdi></a>
          </Field>
          <Field label={t("detail.relationship")}>{t(`relationships.${request.relationship}`)}</Field>
          {request.attachment && (
            <Field label={t("detail.attachment")}>
              <a
                className={`${secondaryButtonClassName} mt-1 w-fit`}
                download
                href={`/api/listing-request-attachment/${request._id}`}
              >
                <Download aria-hidden="true" size={16} />
                <bdi className="wrap-anywhere">{request.attachment.fileName}</bdi>
                <span className="font-normal text-[#50676b]">({formatNumber(Math.ceil(request.attachment.byteSize / 1024), locale)} KB)</span>
              </a>
            </Field>
          )}
        </dl>
        <div>
          <h3 className="text-xs font-semibold text-[#50676b]">{t("detail.message")}</h3>
          <p className="mt-1 whitespace-pre-line rounded-xl bg-[#f4f8f7] p-3 text-sm leading-6 text-[#243e42] wrap-anywhere" dir="auto">{request.message}</p>
        </div>
        {(listingAdminHref || publicHref) && (
          <div className="flex flex-wrap gap-2">
            {listingAdminHref && canActOnListing && (
              <Link className={secondaryButtonClassName} href={listingAdminHref} prefetch={false}>{t("detail.openListingAdmin")}</Link>
            )}
            {publicHref && (
              <Link className={secondaryButtonClassName} href={publicHref} prefetch={false} rel="noopener noreferrer" target="_blank">
                {t("detail.openPublicProfile")}
                <ArrowUpRight aria-hidden="true" className="rtl:-scale-x-100" size={16} />
              </Link>
            )}
          </div>
        )}
      </section>

      {request.requestType !== "correction" && target !== null && target.profileStatus !== "archived" && (
        <aside className="flex gap-3 rounded-2xl border border-[#e8d7b5] bg-[#fff8eb] p-4 text-sm leading-6 text-[#5c4520]" role="note">
          <Info aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
          <div>
            <p className="font-semibold">{t("removalGuidance.title")}</p>
            <p>{t(canActOnListing ? "removalGuidance.description" : "removalGuidance.noPermission")}</p>
            {canActOnListing && listingAdminHref && (
              <Link className="mt-1 inline-flex min-h-11 items-center font-semibold text-[#09645f] underline underline-offset-4" href={listingAdminHref} prefetch={false}>
                {t("removalGuidance.action")}
              </Link>
            )}
          </div>
        </aside>
      )}

      <section aria-labelledby="request-decision" className={`${adminReviewPanelClass} grid gap-3 p-4 sm:p-5`}>
        <h2 className="text-lg font-semibold text-[#172e32]" id="request-decision">{t("decision.title")}</h2>
        {request.resolutionReason && (
          <p className="text-sm leading-6 text-[#243e42]">
            <span className="font-semibold">{t("decision.reason")}:</span> <bdi>{request.resolutionReason}</bdi>
            {request.decidedByName && <span className="text-[#50676b]"> · <bdi>{request.decidedByName}</bdi></span>}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {nextListingRequestStatuses(request.status).map((status) => status === "resolved" || status === "rejected" ? (
            <ReasonConfirmDialog
              cancelLabel={t("cancel")}
              confirmClassName={status === "resolved" ? primaryButtonClassName : dangerButtonClassName}
              confirmLabel={t(`decision.confirm.${status}`)}
              description={t(`decision.dialog.${status}`)}
              getErrorMessage={errorMessage}
              key={status}
              maxLength={1000}
              onConfirm={(reason) => moveTo(status, reason)}
              reasonError={t("decision.reasonRequired")}
              reasonLabel={t("decision.reason")}
              title={t(`decision.actions.${status}`)}
              triggerClassName={status === "resolved" ? primaryButtonClassName : dangerButtonClassName}
              triggerLabel={t(`decision.actions.${status}`)}
            />
          ) : (
            <button
              className={secondaryButtonClassName}
              key={status}
              onClick={() => { moveTo(status).catch((caught: unknown) => setError(errorMessage(caught))); }}
              type="button"
            >
              {t(`decision.actions.${status}`)}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="request-notes" className={`${adminReviewPanelClass} grid gap-3 p-4 sm:p-5`}>
        <h2 className="text-lg font-semibold text-[#172e32]" id="request-notes">{t("notes.title")}</h2>
        <p className="text-sm text-[#456267]">{t("notes.help")}</p>
        <form className="grid gap-2" onSubmit={submitNote}>
          <label className="sr-only" htmlFor="request-note">{t("notes.label")}</label>
          <textarea
            className={`${fieldClassName} min-h-24 py-3`}
            id="request-note"
            maxLength={2000}
            onChange={(event) => setNote(event.currentTarget.value)}
            value={note}
          />
          <button className={`${secondaryButtonClassName} w-fit`} disabled={savingNote || note.trim().length === 0} type="submit">
            {savingNote ? t("notes.saving") : t("notes.add")}
          </button>
        </form>
      </section>

      <section aria-labelledby="request-history" className={`${adminReviewPanelClass} grid gap-3 p-4 sm:p-5`}>
        <h2 className="text-lg font-semibold text-[#172e32]" id="request-history">{t("history.title")}</h2>
        <ol className="grid gap-3">
          {request.events.map((event) => (
            <li className="rounded-xl border border-[#dce6e3] p-3 text-sm" key={event._id}>
              <p className="font-semibold text-[#172e32]">
                {event.eventType === "status_changed" && event.status
                  ? t("history.statusChanged", { status: t(`statuses.${event.status}`) })
                  : t(`history.${event.eventType}`)}
              </p>
              <p className="text-xs text-[#50676b]">
                <time dateTime={new Date(event.createdAt).toISOString()}>{formatDate(event.createdAt, locale, dateOptions)}</time>
                {event.actorName && <> · <bdi>{event.actorName}</bdi></>}
              </p>
              {event.reason && <p className="mt-1 text-[#243e42] wrap-anywhere"><span className="font-semibold">{t("decision.reason")}:</span> <bdi>{event.reason}</bdi></p>}
              {event.note && <p className="mt-1 whitespace-pre-line text-[#243e42] wrap-anywhere" dir="auto">{event.note}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
