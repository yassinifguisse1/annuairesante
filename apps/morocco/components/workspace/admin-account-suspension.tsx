"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { ReasonConfirmDialog } from "@/components/ui/reason-confirm-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AdminPageHeading, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { ADMIN_TABLE_PAGE_SIZE, useAdminTablePages } from "@/components/workspace/use-admin-table-pages";
import {
  dangerButtonClassName,
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatDate } from "@/i18n/format";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { useTeamRoleLabel } from "@/lib/team-role-label";
import { pathnames } from "@/routing/pathnames";

type FoundAccount = NonNullable<FunctionReturnType<typeof api.accounts.queries.findAccount>>;
type AccountStatus = FoundAccount["account"]["status"];

const MAXIMUM_REASON_LENGTH = 1_000;
const dateOptions = { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" } as const;

function useCanQuery() {
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  return shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
}

function useSuspensionErrors() {
  const t = useTranslations("adminAccounts.errors");
  return (error: unknown) => {
    switch (getConvexErrorCode(error)) {
      case "ACCOUNT_SELF_SUSPENSION":
        return t("self");
      case "ADMIN_ACCOUNT_SUSPENSION_FORBIDDEN":
        return t("adminAccount");
      case "LAST_ACTIVE_COUNTRY_ADMIN":
        return t("lastCountryAdmin");
      case "LAST_ACTIVE_OWNER":
        return t("lastOwner");
      case "SUSPENSION_REASON_REQUIRED":
      case "INVALID_SUSPENSION_REASON":
        return t("reason");
      case "ACCOUNT_NOT_ACTIVE":
      case "ACCOUNT_NOT_SUSPENDED":
        return t("changed");
      case "FORBIDDEN":
        return t("forbidden");
      default:
        return t("generic");
    }
  };
}

function StatusBadge({ status }: Readonly<{ status: AccountStatus }>) {
  const t = useTranslations("adminAccounts.status");
  const tone = status === "active"
    ? "border-[#087f7830] bg-[#eefaf7] text-[#09645f]"
    : "border-[#9b2c2c30] bg-[#fff5f5] text-[#9b2c2c]";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`} data-testid="account-status">
      {t(status)}
    </span>
  );
}

/**
 * Administrative account suspension. Accounts are found by the account
 * reference shown in Personal Account Settings, never by email. The server
 * enforces every guardrail; this page only mirrors them.
 */
export function AdminAccountSuspension({ initialReference }: Readonly<{ initialReference: string }>) {
  const t = useTranslations("adminAccounts");
  const router = useRouter();
  const pathname = usePathname();
  const inputId = useId();
  const [reference, setReference] = useState(initialReference);
  const [selected, setSelected] = useState(initialReference.trim());

  function open(next: string) {
    const value = next.trim();
    setReference(value);
    setSelected(value);
    router.replace(value ? { pathname, query: { account: value } } : pathname, { scroll: false });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    open(reference);
  }

  return (
    <div className="grid min-w-0 gap-6">
      <AdminPageHeading description={t("description")} title={t("title")} />
      <form className={`${adminReviewPanelClass} grid gap-3 p-4 sm:p-5`} onSubmit={submit} role="search">
        <label className="text-sm font-semibold text-[#172e32]" htmlFor={inputId}>{t("find.label")}</label>
        <p className="text-sm leading-6 text-[#50676b]">{t("find.help")}</p>
        <div className="flex flex-wrap gap-2">
          <input
            autoComplete="off"
            className={`${fieldClassName} min-w-0 flex-1`}
            dir="ltr"
            id={inputId}
            maxLength={128}
            onChange={(event) => setReference(event.target.value)}
            spellCheck={false}
            value={reference}
          />
          <button className={primaryButtonClassName} type="submit">{t("find.submit")}</button>
        </div>
      </form>
      {selected && <AccountDetail key={selected} reference={selected} />}
      <SuspendedAccounts onOpen={open} />
    </div>
  );
}

function AccountDetail({ reference }: Readonly<{ reference: string }>) {
  const t = useTranslations("adminAccounts");
  const canQuery = useCanQuery();
  const result = useQuery(api.accounts.queries.findAccount, canQuery ? { accountReference: reference } : "skip");

  if (result === undefined) {
    return <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">{t("loading")}</p>;
  }
  if (result === null) {
    return <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">{t("notFound")}</p>;
  }

  const { account } = result;
  return (
    <section aria-labelledby="admin-account-detail" className="grid min-w-0 gap-4" data-testid="admin-account-detail">
      <div className={`${adminReviewPanelClass} grid gap-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-[#172e32]" id="admin-account-detail"><bdi>{account.displayName}</bdi></h2>
          <StatusBadge status={account.status} />
          {result.hasAdministrativeAccess && (
            <span className="inline-flex items-center rounded-full border border-[#2b6cb030] bg-[#ebf4ff] px-2.5 py-0.5 text-xs font-semibold text-[#2b4c7e]">
              {t("administrative")}
            </span>
          )}
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[#50676b]">{t("fields.email")}</dt>
            <dd className="font-medium text-[#172e32] wrap-anywhere" dir="ltr">{account.email}</dd>
          </div>
          <div>
            <dt className="text-[#50676b]">{t("fields.reference")}</dt>
            <dd className="font-mono text-xs text-[#172e32] wrap-anywhere" dir="ltr">{account.countryUserId}</dd>
          </div>
        </dl>
        <AccountActions result={result} />
      </div>
      <Memberships memberships={result.memberships} suspended={account.status === "suspended"} />
      <AccountHistory countryUserId={account.countryUserId} />
    </section>
  );
}

function AccountActions({ result }: Readonly<{ result: FoundAccount }>) {
  const t = useTranslations("adminAccounts");
  const errorMessage = useSuspensionErrors();
  const suspend = useMutation(api.accounts.suspension.suspendAccount);
  const reinstate = useMutation(api.accounts.suspension.reinstateAccount);
  const [notice, setNotice] = useState("");
  const { account } = result;
  const name = account.displayName;

  let blocked: string | null = null;
  if (result.isSelf) blocked = t("blocked.self");
  else if (!result.canChangeStatus && result.hasAdministrativeAccess) blocked = t("blocked.adminAccount");
  else if (!result.canChangeStatus) blocked = t("blocked.status");

  return (
    <div className="grid gap-3">
      <p className="text-sm leading-6 text-[#50676b]">
        {t(account.status === "suspended" ? "effects.suspended" : "effects.active")}
      </p>
      {notice && (
        <p className="rounded-xl border border-[#087f7830] bg-[#eefaf7] px-4 py-3 text-sm font-semibold text-[#09645f]" role="status">
          {notice}
        </p>
      )}
      {blocked ? (
        <p className="rounded-xl bg-[#f4f8f7] px-4 py-3 text-sm text-[#50676b]">{blocked}</p>
      ) : account.status === "active" ? (
        <div className="flex flex-wrap gap-2">
          <ReasonConfirmDialog
            cancelLabel={t("cancel")}
            confirmClassName={dangerButtonClassName}
            confirmLabel={t("actions.suspend")}
            description={t("dialogs.suspend", { name })}
            getErrorMessage={errorMessage}
            maxLength={MAXIMUM_REASON_LENGTH}
            onConfirm={async (reason) => {
              await suspend({ countryUserId: account.countryUserId, reason });
              setNotice(t("done.suspend", { name }));
            }}
            reasonError={t("reasonError")}
            reasonLabel={t("reason")}
            title={t("titles.suspend")}
            triggerClassName={dangerButtonClassName}
            triggerLabel={t("actions.suspend")}
          />
        </div>
      ) : account.status === "suspended" ? (
        <div className="flex flex-wrap gap-2">
          <ReasonConfirmDialog
            cancelLabel={t("cancel")}
            confirmClassName={primaryButtonClassName}
            confirmLabel={t("actions.reinstate")}
            description={t("dialogs.reinstate", { name })}
            getErrorMessage={errorMessage}
            maxLength={MAXIMUM_REASON_LENGTH}
            minLength={0}
            onConfirm={async (reason) => {
              await reinstate({ countryUserId: account.countryUserId, ...(reason.trim() ? { reason } : {}) });
              setNotice(t("done.reinstate", { name }));
            }}
            reasonError={t("reasonError")}
            reasonLabel={t("optionalReason")}
            title={t("titles.reinstate")}
            triggerClassName={primaryButtonClassName}
            triggerLabel={t("actions.reinstate")}
          />
        </div>
      ) : null}
    </div>
  );
}

function Memberships({ memberships, suspended }: Readonly<{ memberships: FoundAccount["memberships"]; suspended: boolean }>) {
  const t = useTranslations("adminAccounts.memberships");
  const roleLabel = useTeamRoleLabel();

  return (
    <section aria-labelledby="admin-account-memberships" className="grid min-w-0 gap-2">
      <h3 className="text-base font-semibold text-[#172e32]" id="admin-account-memberships">{t("title")}</h3>
      {suspended && memberships.length > 0 && <p className="text-sm text-[#50676b]">{t("suspendedNote")}</p>}
      {memberships.length === 0 ? (
        <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`}>{t("empty")}</p>
      ) : (
        <div className={`${adminReviewPanelClass} overflow-hidden`}>
          <Table aria-label={t("title")} className="min-w-[34rem]" scrollLabel={t("title")}>
            <TableHeader className="bg-[#f4f8f7]">
              <TableRow>
                <TableHead scope="col">{t("columns.listing")}</TableHead>
                <TableHead scope="col">{t("columns.type")}</TableHead>
                <TableHead scope="col">{t("columns.role")}</TableHead>
                <TableHead scope="col">{t("columns.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {memberships.map((membership) => (
                <TableRow key={membership.membershipId}>
                  <TableCell className="wrap-anywhere">
                    <Link
                      className="font-semibold text-[#09645f] hover:underline"
                      href={membership.type === "professional"
                        ? pathnames.workspaceAdminProfessionalDetail(membership.slug)
                        : pathnames.workspaceAdminCompanyDetail(membership.slug)}
                      prefetch={false}
                    >
                      <bdi>{membership.displayName}</bdi>
                    </Link>
                  </TableCell>
                  <TableCell>{t(`types.${membership.type}`)}</TableCell>
                  <TableCell>{roleLabel(membership)}</TableCell>
                  <TableCell>{t(`status.${membership.status}`)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

function AccountHistory({ countryUserId }: Readonly<{ countryUserId: Id<"countryUsers"> }>) {
  const t = useTranslations("adminAccounts.history");
  const status = useTranslations("adminAccounts.status");
  const locale = useLocale();
  const canQuery = useCanQuery();
  const query = usePaginatedQuery(
    api.accounts.queries.listAccountStatusEvents,
    canQuery ? { countryUserId } : "skip",
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const page = useAdminTablePages(query);

  return (
    <section aria-labelledby="admin-account-history" className="grid min-w-0 gap-2">
      <h3 className="text-base font-semibold text-[#172e32]" id="admin-account-history">{t("title")}</h3>
      {query.status === "LoadingFirstPage" || page.rows.length === 0 ? (
        <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">
          {query.status === "LoadingFirstPage" ? t("loading") : t("empty")}
        </p>
      ) : (
        <>
          <ol className={`${adminReviewPanelClass} divide-y divide-[#e3ecea]`} data-testid="admin-account-history">
            {page.rows.map((event) => (
              <li className="grid gap-1 p-4" key={event._id}>
                <p className="text-sm font-semibold text-[#172e32]">
                  {t(`actions.${event.action}`, {
                    actor: event.actorDisplayName ?? t("unknownActor"),
                    previous: status(event.previousStatus),
                  })}
                </p>
                {event.reason && (
                  <p className="text-sm whitespace-pre-wrap text-[#50676b]" dir="auto">{t("reason", { reason: event.reason })}</p>
                )}
                <time className="text-xs text-[#50676b]" dateTime={new Date(event.createdAt).toISOString()}>
                  <bdi>{formatDate(event.createdAt, locale as Parameters<typeof formatDate>[1], dateOptions)}</bdi>
                </time>
              </li>
            ))}
          </ol>
          <AdminTablePagination {...page.pagination} />
        </>
      )}
    </section>
  );
}

function SuspendedAccounts({ onOpen }: Readonly<{ onOpen: (reference: string) => void }>) {
  const t = useTranslations("adminAccounts.suspendedList");
  const locale = useLocale();
  const canQuery = useCanQuery();
  const query = usePaginatedQuery(
    api.accounts.queries.listSuspendedAccounts,
    canQuery ? {} : "skip",
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const page = useAdminTablePages(query);

  return (
    <section aria-labelledby="admin-suspended-accounts" className="grid min-w-0 gap-2">
      <h2 className="text-lg font-semibold text-[#172e32]" id="admin-suspended-accounts">{t("title")}</h2>
      {query.status === "LoadingFirstPage" || page.rows.length === 0 ? (
        <p className={`${adminReviewPanelClass} p-5 text-sm text-[#50676b]`} role="status">
          {query.status === "LoadingFirstPage" ? t("loading") : t("empty")}
        </p>
      ) : (
        <>
          <div className={`${adminReviewPanelClass} overflow-hidden`}>
            <Table aria-label={t("title")} className="min-w-[34rem]" scrollLabel={t("title")}>
              <TableHeader className="bg-[#f4f8f7]">
                <TableRow>
                  <TableHead scope="col">{t("columns.account")}</TableHead>
                  <TableHead scope="col">{t("columns.updated")}</TableHead>
                  <TableHead className="text-end" scope="col">{t("columns.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {page.rows.map((row) => (
                  <TableRow key={row.countryUserId}>
                    <TableCell className="wrap-anywhere">
                      <p className="font-semibold text-[#172e32]"><bdi>{row.displayName}</bdi></p>
                      <p className="text-xs text-[#50676b]" dir="ltr">{row.email}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-[#50676b]">
                      <bdi>{formatDate(row.updatedAt, locale as Parameters<typeof formatDate>[1], dateOptions)}</bdi>
                    </TableCell>
                    <TableCell className="text-end">
                      <button className={secondaryButtonClassName} onClick={() => onOpen(row.countryUserId)} type="button">
                        {t("open")}
                        <span className="sr-only"> · {row.displayName}</span>
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <AdminTablePagination {...page.pagination} />
        </>
      )}
    </section>
  );
}
