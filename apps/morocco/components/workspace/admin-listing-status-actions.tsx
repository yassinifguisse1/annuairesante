"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { ReasonConfirmDialog } from "@/components/ui/reason-confirm-dialog";
import { adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import {
  dangerButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { getConvexErrorCode } from "@/lib/provider-errors";

type ProfileStatus = "draft" | "pending_review" | "published" | "suspended" | "archived";
type ReasonAction = "requestChanges" | "republish" | "unpublish" | "suspend" | "archive";
type Target =
  | { type: "professional"; id: Id<"professionals"> }
  | { type: "company"; id: Id<"companies"> };

const MAXIMUM_REASON_LENGTH = 1_000;

function availableActions(status: ProfileStatus) {
  switch (status) {
    case "draft":
      return { publish: true, reasons: ["suspend", "archive"] as ReasonAction[] };
    case "pending_review":
      return { publish: true, reasons: ["requestChanges", "suspend", "archive"] as ReasonAction[] };
    case "published":
      return { publish: false, reasons: ["unpublish", "suspend", "archive"] as ReasonAction[] };
    case "suspended":
      return { publish: false, reasons: ["republish", "archive"] as ReasonAction[] };
    case "archived":
      return { publish: false, reasons: [] as ReasonAction[] };
  }
}

/**
 * Publication controls on an administrator's listing page. Every change except a
 * first publication asks for a reason, which the server records in the listing
 * history together with the acting administrator.
 */
export function AdminListingStatusActions({ target, name, status, allowPublish = true, publicationRevision }: Readonly<{
  target: Target;
  name: string;
  status: ProfileStatus;
  /** False when another control already publishes this state, such as the Company review queue. */
  allowPublish?: boolean;
  /** Professional review revision; publishing refuses content edited after it was read. */
  publicationRevision?: string;
}>) {
  const t = useTranslations("adminListingManagement.status");
  const provider = useTranslations("provider.status");
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const professional = {
    publish: useMutation(api.professionals.mutations.publishProfessional),
    unpublish: useMutation(api.professionals.mutations.unpublishProfessional),
    suspend: useMutation(api.professionals.mutations.suspendProfessional),
    archive: useMutation(api.professionals.mutations.archiveProfessional),
    requestChanges: useMutation(api.professionals.listingControl.requestProfessionalChanges),
  };
  const company = {
    publish: useMutation(api.companies.mutations.publishCompany),
    unpublish: useMutation(api.companies.mutations.unpublishCompany),
    suspend: useMutation(api.companies.mutations.suspendCompany),
    archive: useMutation(api.companies.mutations.archiveCompany),
    requestChanges: useMutation(api.companies.listingControl.requestCompanyChanges),
  };

  async function run(action: "publish" | ReasonAction, reason?: string) {
    const mutation = action === "republish" ? "publish" : action;
    const reasonArgs = reason === undefined ? {} : { reason };
    if (target.type === "professional") {
      const args = { professionalId: target.id, expectedRevision: publicationRevision ?? "", ...reasonArgs };
      if (mutation === "publish") await professional.publish(args);
      else await professional[mutation]({ professionalId: target.id, reason: reason ?? "" });
    } else {
      const args = { companyId: target.id, ...reasonArgs };
      if (mutation === "publish") await company.publish(args);
      else await company[mutation]({ companyId: target.id, reason: reason ?? "" });
    }
    setNotice(t(`done.${action}`, { name }));
    startTransition(() => router.refresh());
  }

  function errorMessage(error: unknown) {
    const code = getConvexErrorCode(error);
    if (code === "FORBIDDEN") return t("errors.forbidden");
    if (code === "STATUS_REASON_REQUIRED" || code === "INVALID_STATUS_REASON") return t("errors.reason");
    if (code?.startsWith("ARCHIVED_")) return t("errors.archived");
    if (code === "PROFESSIONAL_REVIEW_CHANGED") return t("errors.changed");
    if (code?.startsWith("INVALID_") && code.endsWith("_STATUS_TRANSITION")) return t("errors.transition");
    return t("errors.generic");
  }

  const actions = availableActions(status);
  const publish = allowPublish && actions.publish;
  const reasons = actions.reasons;
  return (
    <section aria-labelledby="admin-listing-status" className={`${adminReviewPanelClass} grid gap-3 p-4 sm:p-5`}>
      <div>
        <h2 className="text-base font-semibold text-[#172e32]" id="admin-listing-status">{t("title")}</h2>
        <p className="mt-1 text-sm text-[#50676b]">
          {t("current", { status: provider(status) })} {status === "archived" ? t("archivedHelp") : t("help")}
        </p>
      </div>
      {notice && (
        <p className="rounded-xl border border-[#087f7830] bg-[#eefaf7] px-4 py-3 text-sm font-semibold text-[#09645f]" role="status">
          {notice}
        </p>
      )}
      {(publish || reasons.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {publish && (
            <ApprovalDialog
              cancelLabel={t("cancel")}
              confirmLabel={t("actions.publish")}
              description={t("descriptions.publish", { name })}
              getErrorMessage={errorMessage}
              onConfirm={() => run("publish")}
              title={t("titles.publish")}
              triggerLabel={t("actions.publish")}
            />
          )}
          {reasons.map((action) => {
            const destructive = action === "suspend" || action === "archive";
            return (
              <ReasonConfirmDialog
                cancelLabel={t("cancel")}
                confirmClassName={destructive ? dangerButtonClassName : primaryButtonClassName}
                confirmLabel={t(`actions.${action}`)}
                description={t(`descriptions.${action}`, { name })}
                getErrorMessage={errorMessage}
                key={action}
                maxLength={MAXIMUM_REASON_LENGTH}
                onConfirm={(reason) => run(action, reason)}
                reasonError={t("reasonError")}
                reasonLabel={t("reason")}
                title={t(`titles.${action}`)}
                triggerClassName={action === "republish" ? primaryButtonClassName : destructive ? dangerButtonClassName : secondaryButtonClassName}
                triggerLabel={t(`actions.${action}`)}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
