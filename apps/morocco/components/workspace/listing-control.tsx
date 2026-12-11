"use client";

import type { FunctionReturnType } from "convex/server";
import { Info, Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { overviewIconClass } from "@/components/workspace/provider-overview-cards";
import type { api } from "@/convex/_generated/api";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import { formatDate } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { useRouter } from "@/i18n/navigation";
import { providerErrorMessageKey } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

type StatusNotice = FunctionReturnType<typeof api.professionals.listingControl.getMyProfessionalStatusNotice>;

/**
 * The latest administrator decision on the listing (request changes,
 * unpublish, suspension, archive) with its reason, so the provider knows what
 * to fix. The administrator's identity is never shown.
 */
export function ListingStatusNotice({ notice, locale }: Readonly<{ notice: StatusNotice | undefined; locale: AppLocale }>) {
  const t = useTranslations("provider.listingControl");
  if (!notice) return null;
  return (
    <section
      aria-labelledby="listing-status-notice"
      className="rounded-2xl border border-[#e7c98f] bg-[#fff8ea] p-4 text-[#5b3d0f] sm:px-6"
      data-testid="listing-status-notice"
    >
      <div className="flex items-start gap-3">
        <Info aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
        <div className="min-w-0">
          <h2 className="text-sm font-semibold" id="listing-status-notice">{t(`notice.${notice.action}`)}</h2>
          {notice.reason ? (
            <p className="mt-1 text-sm leading-6 whitespace-pre-wrap wrap-anywhere" dir="auto">
              <span className="font-semibold">{t("notice.reasonLabel")} </span>
              {notice.reason}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-[#7a5a22]">
            <time dateTime={new Date(notice.createdAt).toISOString()}>
              {formatDate(notice.createdAt, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" })}
            </time>
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * Owner-only listing controls: unpublish a published listing (back to draft),
 * archive it for good, or delete a draft that was never published.
 */
export function ListingOwnerControls({ status, name, everPublished, onUnpublish, onArchive, onDelete }: Readonly<{
  status: ProviderProfileStatus;
  name: string;
  everPublished: boolean;
  onUnpublish: () => Promise<unknown>;
  onArchive: () => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}>) {
  const t = useTranslations("provider.listingControl");
  const provider = useTranslations("provider");
  const router = useRouter();
  const [done, setDone] = useState("");
  if (status === "archived") return null;
  const canDelete = status === "draft" && !everPublished;
  const errorMessage = (error: unknown) => provider(providerErrorMessageKey(error));

  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><Settings2 aria-hidden="true" size={18} /></span>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 pt-3">
        <p className="text-sm leading-relaxed text-[#50676b]">{t("help")}</p>
        {done ? <p className="text-sm font-medium text-[#09645f]" role="status">{done}</p> : null}
        <div className="flex flex-wrap gap-2">
          {status === "published" ? (
            <ApprovalDialog
              cancelLabel={t("cancel")}
              confirmLabel={t("unpublish.confirm")}
              description={t("unpublish.description", { name })}
              getErrorMessage={errorMessage}
              onConfirm={async () => {
                await onUnpublish();
                setDone(t("unpublish.done"));
              }}
              title={t("unpublish.title")}
              triggerLabel={t("unpublish.trigger")}
              triggerVariant="secondary"
            />
          ) : null}
          {canDelete ? (
            <ApprovalDialog
              cancelLabel={t("cancel")}
              confirmLabel={t("delete.confirm")}
              description={t("delete.description", { name })}
              destructive
              getErrorMessage={errorMessage}
              onConfirm={async () => {
                await onDelete();
                router.replace(pathnames.workspaceHome);
              }}
              title={t("delete.title")}
              triggerLabel={t("delete.trigger")}
            />
          ) : (
            <ApprovalDialog
              cancelLabel={t("cancel")}
              confirmLabel={t("archive.confirm")}
              description={t("archive.description", { name })}
              destructive
              getErrorMessage={errorMessage}
              onConfirm={async () => {
                await onArchive();
                setDone(t("archive.done"));
              }}
              title={t("archive.title")}
              triggerLabel={t("archive.trigger")}
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
