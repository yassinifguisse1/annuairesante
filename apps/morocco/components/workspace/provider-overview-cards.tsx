"use client";

import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, Circle, Globe, ListChecks, Pencil, ShieldCheck, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ComponentProps, type ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import { primaryButtonClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { completenessPercent, type ProviderProfileStatus } from "@/domain/provider-completeness";
import type {
  CompanyMemberRole,
  ProfessionalMemberRole,
} from "@/domain/provider-team-permissions";
import { formatDate, formatPercent } from "@/i18n/format";
import { toIntlLocale, type AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { providerErrorMessageKey } from "@/lib/provider-errors";
import { cn } from "@/lib/utils";

const overviewDateOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Casablanca",
} satisfies Intl.DateTimeFormatOptions;

const focusClass = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]";
export const overviewIconClass = "grid size-9 shrink-0 place-items-center rounded-lg bg-[#e9f4ef] text-[#09645f]";
const cardLinkClass = cn("mt-1 inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline", focusClass);

type OverviewHref = ComponentProps<typeof Link>["href"];
type OverviewRowProps = { href: OverviewHref; label: string; detail?: string; done?: boolean };
type ReviewAction = "submit" | "withdraw";

export function useOverviewNameSummary(locale: AppLocale) {
  const t = useTranslations("provider.listingOverview");
  const list = new Intl.ListFormat(toIntlLocale(locale), { style: "short" });

  return (names: string[]): string | undefined => {
    if (names.length === 0) return undefined;
    const values = list.format(names.slice(0, 2));
    return names.length > 2 ? t("moreValues", { values, count: names.length - 2 }) : values;
  };
}

type PublicationSecondaryAction = {
  href: OverviewHref;
  label: string;
  variant?: "primary" | "secondary";
};

export function ListingPublicationCard({
  listing,
  membershipRole,
  membershipCustomRoleName,
  canSubmit = true,
  publicHref,
  locale,
  onReviewChange,
  secondaryAction,
}: Readonly<{
  listing: { profileStatus: ProviderProfileStatus; publishedAt?: number; updatedAt: number };
  membershipRole: ProfessionalMemberRole | CompanyMemberRole | null;
  membershipCustomRoleName?: string | undefined;
  canSubmit?: boolean;
  publicHref: string;
  locale: AppLocale;
  onReviewChange: (action: ReviewAction) => Promise<null>;
  secondaryAction?: PublicationSecondaryAction | undefined;
}>) {
  const t = useTranslations("provider");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ message: string; error: boolean } | null>(null);
  const status = listing.profileStatus;
  const published = status === "published";

  async function changeReviewStatus(action: ReviewAction) {
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      await onReviewChange(action);
      setResult({ error: false, message: t(action === "submit" ? "submitted" : "withdrawn") });
    } catch (error) {
      setResult({ error: true, message: t(providerErrorMessageKey(error)) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden border-[#c9e0d7]">
      <div className="flex flex-wrap items-start justify-between gap-4 bg-linear-to-br from-[#eaf5ef] to-[#f8fbf9] p-4 sm:items-center sm:px-6 sm:py-5">
        <div className="flex min-w-0 flex-1 basis-52 items-start gap-3">
          <span className={cn(overviewIconClass, "size-10 bg-[#dbeee5]")}><Globe aria-hidden="true" size={20} /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <CardTitle className="text-lg">{t("listingOverview.publication")}</CardTitle>
              <ProviderStatusBadge status={status} />
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[#435f60]">{t(published ? "listingOverview.visibleInDirectory" : `statusHelp.${status}`)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {secondaryAction ? (
            <Link
              className={cn(
                secondaryAction.variant === "primary"
                  ? primaryButtonClassName
                  : secondaryButtonClassName,
                "rounded-lg px-3.5 no-underline",
              )}
              href={secondaryAction.href}
            >
              <Pencil aria-hidden="true" className="shrink-0" size={15} />
              {secondaryAction.label}
            </Link>
          ) : null}
          <PublicationAction
            busy={busy}
            canSubmit={canSubmit}
            demotePrimary={secondaryAction?.variant === "primary"}
            onReviewChange={changeReviewStatus}
            publicHref={publicHref}
            status={status}
          />
        </div>
      </div>

      <dl className="flex flex-wrap gap-x-8 gap-y-2.5 border-t border-[#dce9e3] px-4 py-3 text-sm sm:px-6">
        {published && listing.publishedAt !== undefined ? (
          <PublicationFact label={t("listingOverview.publishedOn")}>
            <time dateTime={new Date(listing.publishedAt).toISOString()}>{formatDate(listing.publishedAt, locale, overviewDateOptions)}</time>
          </PublicationFact>
        ) : null}
        <PublicationFact label={t("listingOverview.updatedOn")}>
          <time dateTime={new Date(listing.updatedAt).toISOString()}>{formatDate(listing.updatedAt, locale, overviewDateOptions)}</time>
        </PublicationFact>
        {membershipRole ? <PublicationFact label={t("membershipRole")}>{membershipCustomRoleName === undefined ? t(`role.${membershipRole}`) : <bdi>{membershipCustomRoleName}</bdi>}</PublicationFact> : null}
      </dl>
      {result ? (
        <p className={cn("border-t border-[#dce9e3] px-4 py-3 text-sm font-medium sm:px-6", result.error ? "text-[#9b2c2c]" : "text-[#09645f]")} role={result.error ? "alert" : "status"}>
          {result.message}
        </p>
      ) : null}
    </Card>
  );
}

function PublicationAction({ busy, canSubmit = true, demotePrimary = false, onReviewChange, publicHref, status }: Readonly<{
  busy: boolean;
  canSubmit?: boolean;
  demotePrimary?: boolean;
  onReviewChange: (action: ReviewAction) => Promise<void>;
  publicHref: string;
  status: ProviderProfileStatus;
}>) {
  const t = useTranslations("provider");
  if (status === "published") {
    return (
      <Link className={cn(secondaryButtonClassName, "rounded-lg px-3.5 text-[#09645f] no-underline")} href={publicHref}>
        {t("listingOverview.viewPublicProfile")}
        <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
      </Link>
    );
  }

  const isDraft = status === "draft";
  if (!canSubmit || (!isDraft && status !== "pending_review")) return null;

  const action = isDraft ? "submit" : "withdraw";
  const label = isDraft ? "submitForReview" : "withdrawReview";
  return (
    <button
      aria-busy={busy || undefined}
      className={cn(isDraft && !demotePrimary ? primaryButtonClassName : secondaryButtonClassName, "rounded-lg px-3.5")}
      disabled={busy}
      onClick={() => void onReviewChange(action)}
      type="button"
    >
      {t(busy ? "saving" : label)}
    </button>
  );
}

function PublicationFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <dt className="text-[#50676b]">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

export function ListingChecklistCard({ items, locale, defaultOpen = false, children }: {
  items: readonly (OverviewRowProps & { id: string; detail: string; done: boolean })[];
  locale: AppLocale;
  defaultOpen?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("provider");
  const percent = completenessPercent(items);
  const nextItem = items.find(({ done }) => !done);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className={overviewIconClass}><ListChecks aria-hidden="true" size={18} /></span>
          <CardTitle>{t("completion")}</CardTitle>
        </div>
        <span aria-hidden="true" className="rounded-lg bg-[#eaf5ef] px-2.5 py-1 text-sm font-bold text-[#09645f] tabular-nums">{formatPercent(percent / 100, locale)}</span>
      </CardHeader>
      <CardContent className="pt-3">
        <div aria-label={t("completion")} aria-valuemax={100} aria-valuemin={0} aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-[#e5ede9]" role="progressbar">
          <div className="h-full rounded-full bg-[#087f78]" style={{ width: `${percent}%` }} />
        </div>
        {nextItem ? (
          <p className="mt-2 text-sm leading-5 text-[#50676b]">
            {t.rich("listingOverview.nextStep", {
              step: nextItem.label,
              link: (label) => <Link className={cn("rounded-sm font-semibold text-[#09645f] underline underline-offset-3", focusClass)} href={nextItem.href}>{label}</Link>,
            })}
          </p>
        ) : (
          <p className="mt-2 text-sm leading-5 text-[#50676b]">{t("listingOverview.checklistComplete")}</p>
        )}
      </CardContent>
      <details className="group border-t border-[#e6edeb]" open={defaultOpen || undefined}>
        <summary className={cn("flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-b-2xl px-5 text-sm font-semibold text-[#09645f] hover:bg-[#f4f8f7] group-open:rounded-none [&::-webkit-details-marker]:hidden", focusClass)}>
          <span>{t("listingOverview.profileChecklist")}</span>
          <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" size={17} />
        </summary>
        <div className="px-5 pb-4">
          <ul className="-mx-2 divide-y divide-[#e6edeb]">
            {items.map(({ id, href, label, detail, done }) => (
              <li key={id}><OverviewRow detail={detail} done={done} href={href} label={label} /></li>
            ))}
          </ul>
          {children}
        </div>
      </details>
    </Card>
  );
}

export function OverviewRow({ href, label, detail, done }: OverviewRowProps) {
  const t = useTranslations("provider.listingOverview");
  const StatusIcon = done ? Check : Circle;
  return (
    <Link className={cn("group flex min-h-12 min-w-0 items-center gap-2.5 rounded-lg px-2 py-2 text-start no-underline transition-colors duration-150 hover:bg-[#f1f7f4] motion-reduce:transition-none", focusClass)} href={href}>
      {done === undefined ? null : (
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", done ? "bg-[#e6f4ec] text-[#14614e]" : "bg-[#f4f6f5] text-[#50676b]")}>
          <StatusIcon aria-hidden="true" size={done ? 15 : 10} />
          <span className="sr-only">{t(done ? "complete" : "incomplete")}</span>
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold wrap-anywhere">{label}</span>
        {detail ? <bdi className="mt-0.5 block text-xs leading-relaxed wrap-anywhere text-[#50676b]">{detail}</bdi> : null}
      </span>
      <ChevronRight aria-hidden="true" className="shrink-0 text-[#50676b] group-hover:text-[#09645f] rtl:-scale-x-100" size={16} />
    </Link>
  );
}

export function ListingVerificationCard({ status, href, roleNote }: {
  status: "unverified" | "identity_verified" | "professional_verified" | "company_verified";
  href: OverviewHref;
  roleNote?: string | undefined;
}) {
  const t = useTranslations("provider");
  const verification = useTranslations("verification");

  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className={overviewIconClass}><ShieldCheck aria-hidden="true" size={18} /></span>
        <CardTitle>{t("nav.verification")}</CardTitle>
      </CardHeader>
      <CardContent className="pt-3 pb-2">
        <p className="text-sm font-semibold">{verification(`listingStatus.${status}`)}</p>
        <p className="mt-1 text-sm leading-relaxed text-[#50676b]">{verification(`listingStatusHelp.${status}`)}</p>
        {roleNote ? (
          <p className="mt-2 rounded-lg bg-[#f4f8f7] px-3 py-2 text-xs leading-relaxed text-[#435f60]">
            {roleNote}
          </p>
        ) : null}
        <Link className={cardLinkClass} href={href}>
          {t("listingOverview.viewVerification")}
          <ArrowRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={15} />
        </Link>
      </CardContent>
    </Card>
  );
}

export function ListingMetricCard({ label, value, detail, icon: Icon, accent, href }: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  accent?: string;
  href: OverviewHref;
}) {
  return (
    <Card className="transition-colors hover:border-[#a6cfc3]">
      <Link className={cn("group flex h-full min-w-0 flex-col gap-2 rounded-2xl p-4 no-underline sm:p-5", focusClass)} href={href}>
        <span className="flex min-w-0 items-center gap-2.5 text-sm font-semibold wrap-anywhere text-[#345459]">
          <span className={cn(overviewIconClass, accent)}><Icon aria-hidden="true" size={18} /></span>
          <span className="flex-1">{label}</span>
          <ChevronRight aria-hidden="true" className="shrink-0 text-[#50676b] group-hover:text-[#09645f] rtl:-scale-x-100" size={16} />
        </span>
        <bdi className="w-fit text-3xl leading-none font-semibold tabular-nums">{value}</bdi>
        <bdi className="block truncate text-xs leading-5 text-[#50676b]">{detail}</bdi>
      </Link>
    </Card>
  );
}
