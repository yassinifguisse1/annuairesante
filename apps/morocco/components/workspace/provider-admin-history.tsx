"use client";

import { usePaginatedQuery } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { LoadingRegion, TableSkeleton } from "@/components/loading/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { ADMIN_TABLE_PAGE_SIZE, useAdminTablePages } from "@/components/workspace/use-admin-table-pages";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { useTeamRoleLabel } from "@/lib/team-role-label";
import { pathnames } from "@/routing/pathnames";

type ProfessionalHistoryArgs = FunctionArgs<typeof api.professionals.queries.listProfessionalHistoryAdmin>;
type CompanyHistoryArgs = FunctionArgs<typeof api.companies.queries.listCompanyHistoryAdmin>;
type HistoryTarget = Pick<ProfessionalHistoryArgs, "professionalId"> | Pick<CompanyHistoryArgs, "companyId">;
type HistoryKind = ProfessionalHistoryArgs["kind"];

export function ProviderAdminHistory({ kinds, target }: Readonly<{
  kinds: HistoryKind[];
  target: HistoryTarget;
}>) {
  const t = useTranslations("adminListingDetail");
  const [selected, setSelected] = useState(kinds.includes("status") ? "status" : kinds[0]);
  const kind = selected && kinds.includes(selected) ? selected : kinds[0];
  if (kind === undefined) return null;
  const id = "companyId" in target ? target.companyId : target.professionalId;

  return (
    <section aria-labelledby="admin-listing-history" className="grid min-w-0 gap-3">
      <h2 className="text-lg font-semibold text-[#172e32]" id="admin-listing-history">{t("history")}</h2>
      <fieldset className="flex min-w-0 flex-wrap gap-2">
        <legend className="sr-only">{t("history")}</legend>
        {kinds.map((entry) => (
          <button
            aria-pressed={kind === entry}
            className={`${secondaryButtonClassName} aria-pressed:border-[#9ed9c7] aria-pressed:bg-[#eaf8f4] aria-pressed:text-[#09645f]`}
            key={entry}
            onClick={() => setSelected(entry)}
            type="button"
          >
            {t(`kinds.${entry}`)}
          </button>
        ))}
      </fieldset>
      <ProviderHistoryTable key={`${id}:${kind}`} kind={kind} target={target} />
    </section>
  );
}

function ProviderHistoryTable({ target, kind }: Readonly<{ target: HistoryTarget; kind: HistoryKind }>) {
  const t = useTranslations("adminListingDetail");
  const table = useTranslations("adminListingsTable");
  const claims = useTranslations("claims.status");
  const verification = useTranslations("verification");
  const provider = useTranslations("provider");
  const roleLabel = useTeamRoleLabel();
  const activity = useTranslations("workspace.admin.activity");
  const statusActions = useTranslations("adminListingManagement.history");
  const locale = useLocale();
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const canQuery = shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
  const args = { ...target, kind };
  const query = usePaginatedQuery(
    "companyId" in target ? api.companies.queries.listCompanyHistoryAdmin : api.professionals.queries.listProfessionalHistoryAdmin,
    canQuery ? args : "skip",
    { initialNumItems: ADMIN_TABLE_PAGE_SIZE },
  );
  const page = useAdminTablePages(query);

  if (query.status === "LoadingFirstPage") {
    const eventLinks = kind === "claims" || kind === "verification" || kind === "revocations";
    return (
      <LoadingRegion label={table("loading")} name={`admin-provider-history-${kind}`}>
        <TableSkeleton
          columns={eventLinks ? [{ width: "40%" }, { width: "22%" }, { width: "22%" }, { width: "16%" }] : [{ width: "46%" }, { width: "27%" }, { width: "27%" }]}
          rows={3}
        />
      </LoadingRegion>
    );
  }
  if (query.status === "Exhausted" && page.rows.length === 0) {
    return <output className={`block ${adminReviewPanelClass} p-5 text-sm text-[#50676b]`}>{t("empty")}</output>;
  }

  const title = t(`kinds.${kind}`);
  const hasEventLinks = kind === "claims" || kind === "verification" || kind === "revocations";
  return (
    <>
      <div className={`${adminReviewPanelClass} overflow-hidden`}>
        <Table aria-label={title} className="min-w-[26rem]" scrollLabel={title}>
          <TableHeader className="bg-[#f4f8f7]">
            <TableRow>
              <TableHead scope="col">{t("record")}</TableHead>
              <TableHead scope="col">{t("status")}</TableHead>
              <TableHead scope="col">{table("updated")}</TableHead>
              {hasEventLinks && <TableHead className="text-end" scope="col">{table("actions")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.rows.map((row) => {
              let record: string;
              let status: string;
              switch (row.kind) {
                case "claims":
                  record = t("claim");
                  status = claims(row.status);
                  break;
                case "verification":
                  record = verification(`levels.${row.level}`);
                  status = verification(`status.${row.status}`);
                  break;
                case "revocations":
                  record = verification(`listingStatus.${row.previousStatus}`);
                  status = activity("verificationActivity.revoked");
                  break;
                case "affiliations":
                  record = row.name ?? table("notRecorded");
                  status = provider(`affiliations.status.${row.status}`);
                  break;
                case "members":
                  record = `${row.name ?? table("notRecorded")} · ${roleLabel(row)}`;
                  status = row.status === "suspended" ? provider("companyTeam.status.suspended") : t(row.status);
                  break;
                case "status":
                  record = statusActions("entry", {
                    action: statusActions(`actions.${row.action}`),
                    previous: provider(`status.${row.previousStatus}`),
                    actor: row.name ?? table("notRecorded"),
                  });
                  status = provider(`status.${row.status}`);
                  break;
                case "media":
                  record = t("mediaEntry", {
                    action: t(`mediaActions.${row.action}`),
                    actor: row.name ?? table("notRecorded"),
                  });
                  status = t(`mediaActors.${row.actorKind}`);
                  break;
              }
              const reason = row.kind === "status" ? row.reason : undefined;
              return (
                <TableRow key={row._id}>
                  <TableCell className="wrap-anywhere">
                    <p className="font-semibold text-[#172e32]"><bdi>{record}</bdi></p>
                    {reason && (
                      <p className="mt-1 text-sm whitespace-pre-wrap text-[#50676b]" dir="auto">
                        {statusActions("reason", { reason })}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{status}</TableCell>
                  <TableCell className="whitespace-nowrap text-[#50676b]">
                    <time dateTime={new Date(row.updatedAt).toISOString()}>
                      <bdi>{formatDate(row.updatedAt, locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" })}</bdi>
                    </time>
                  </TableCell>
                  {hasEventLinks && (
                    <TableCell className="text-end">
                      {row.eventId && (
                        <Link className={`${secondaryButtonClassName} whitespace-nowrap`} href={pathnames.workspaceAdminActivityDetail(row.eventId)} prefetch={false}>
                          {t("viewEvent")}
                          <span className="sr-only"> · {status}</span>
                        </Link>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <AdminTablePagination {...page.pagination} />
    </>
  );
}
