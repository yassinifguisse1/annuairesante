import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { FunctionReturnType } from "convex/server";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, type ReactNode } from "react";

import { AdminActivityDetailSkeleton } from "@/components/loading/admin-skeletons";
import { activityDateOptions, activityKindColors, activityLabel } from "@/components/workspace/admin-activity-display";
import { AdminPageHeading, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

type Props = { params: Promise<{ locale: string; eventId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = requireAppLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "workspace.admin.activity.detail" });
  return { title: t("metadataTitle"), robots: { index: false, follow: false } };
}

function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-sm font-medium text-[#50676b]">{label}</dt>
      <dd className="text-base font-semibold text-[#243e42] wrap-anywhere">{children}</dd>
    </div>
  );
}

export default async function ActivityDetailPage({ params }: Props) {
  const { locale: language, eventId } = await params;
  const locale = requireAppLocale(language);
  setRequestLocale(locale);
  const token = await convexAuthNextjsToken();
  if (!token) redirect(`/${locale}${pathnames.signIn}` as Route);

  const event = await fetchQuery(api.adminOverview.queries.getActivityDetail, { eventId }, { token })
    .catch((error: unknown) => {
      if (getConvexErrorCode(error) === "FORBIDDEN") return null;
      throw error;
    });
  if (!event) notFound();
  return (
    <Suspense fallback={<AdminActivityDetailSkeleton />}>
      <ActivityDetailContent event={event} locale={locale} />
    </Suspense>
  );
}

async function ActivityDetailContent({ event, locale }: {
  event: NonNullable<FunctionReturnType<typeof api.adminOverview.queries.getActivityDetail>>;
  locale: ReturnType<typeof requireAppLocale>;
}) {
  const [t, verification, overview] = await Promise.all([
    getTranslations({ locale, namespace: "workspace.admin.activity" }),
    getTranslations({ locale, namespace: "verification.admin" }),
    getTranslations({ locale, namespace: "workspace.admin.dashboard" }),
  ]);
  const title = event.kind === "authorization" ? t(`detail.auditActions.${event.auditAction}`) : t(activityLabel(event));
  const queueLink = event.kind === "authorization" ? null : {
    pathname: event.kind === "claim" ? pathnames.workspaceAdminClaims : pathnames.workspaceAdminVerification,
    query: { type: event.targetKind, status: event.action === "revoked" ? "all" : event.action },
  };

  return (
    <div className="grid max-w-4xl gap-5">
      <Link className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]" href={pathnames.workspaceAdminActivity}>
        <ArrowLeft aria-hidden="true" className="rtl:rotate-180" size={17} />
        {t("detail.back")}
      </Link>
      <AdminPageHeading title={title} />

      <section className={`${adminReviewPanelClass} grid gap-5 p-5 sm:p-6`} aria-labelledby="activity-detail-summary">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#172e32]" id="activity-detail-summary">{t("detail.summary")}</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${activityKindColors[event.kind]}`}>{t(`kinds.${event.kind}`)}</span>
        </div>
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <DetailField label={t("columns.date")}>
            <time dateTime={new Date(event.occurredAt).toISOString()}><bdi>{formatDate(event.occurredAt, locale, activityDateOptions)}</bdi></time>
          </DetailField>
          <DetailField label={t("detail.actor")}><bdi>{event.actorName ?? t("detail.notRecorded")}</bdi></DetailField>
          {event.kind === "authorization" ? (
            <>
              {event.targetUserName && <DetailField label={t("detail.account")}><bdi>{event.targetUserName}</bdi></DetailField>}
              <DetailField label={t("detail.source")}>{t(`detail.sources.${event.source}`)}</DetailField>
              {event.roleName && <DetailField label={t("detail.role")}><bdi>{event.roleName}</bdi></DetailField>}
              {event.permissionKey && <DetailField label={t("detail.permission")}><code dir="ltr">{event.permissionKey}</code></DetailField>}
            </>
          ) : (
            <>
              <DetailField label={t("columns.target")}><bdi>{event.targetName ?? t("detail.notRecorded")}</bdi></DetailField>
              <DetailField label={verification("typeFilter")}>{overview(`targets.${event.targetKind}`)}</DetailField>
              {event.action !== "revoked" && event.level && <DetailField label={verification("requestedLevel")}>{verification(`levels.${event.level}`)}</DetailField>}
              {event.previousVerification && <DetailField label={t("detail.previousVerification")}>{verification(`listingStatus.${event.previousVerification}`)}</DetailField>}
              {event.nextVerification && <DetailField label={t("detail.nextVerification")}>{verification(`listingStatus.${event.nextVerification}`)}</DetailField>}
            </>
          )}
        </dl>
        {event.kind !== "authorization" && event.reason && (
          <div className="border-t border-[#dce6e3] pt-4">
            <h3 className="text-sm font-semibold text-[#172e32]">{t("detail.reason")}</h3>
            <p className="mt-2 text-sm leading-6 whitespace-pre-wrap text-[#345459] wrap-anywhere" dir="auto">{event.reason}</p>
          </div>
        )}
      </section>

      {queueLink && (
        <Link href={queueLink} className={`${secondaryButtonClassName} w-fit`}>
          {t(event.kind === "claim" ? "detail.openClaims" : "detail.openVerification")}
          <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
        </Link>
      )}
    </div>
  );
}
