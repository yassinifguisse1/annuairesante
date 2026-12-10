"use client";

import { useConvex, useMutation, usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Download, FileUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type ChangeEvent } from "react";

import { AdminPageHeading, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { AdminTablePagination } from "@/components/workspace/admin-table-pagination";
import { ADMIN_TABLE_PAGE_SIZE, useAdminTablePages } from "@/components/workspace/use-admin-table-pages";
import { primaryButtonClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  LISTING_IMPORT_CHUNK_SIZE,
  LISTING_IMPORT_MAX_FILE_BYTES,
  LISTING_IMPORT_MAX_ROWS,
  listingImportColumns,
  listingImportTemplate,
  readListingImportFile,
  type ListingImportKind,
  type ListingImportRow,
} from "@/domain/listing-import";
import { formatDate } from "@/i18n/format";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

type Preview = FunctionReturnType<typeof api.listingImports.queries.previewListingImport>;
type Issue = { code: string; severity: "error" | "warning"; column?: string | undefined };

const badgeClass = {
  valid: "bg-[#e8f4f0] text-[#155e57]",
  warning: "bg-[#fff1dc] text-[#805020]",
  error: "bg-[#f3eded] text-[#7a3434]",
  created: "bg-[#e8f4f0] text-[#155e57]",
  skipped: "bg-[#f3eded] text-[#7a3434]",
} as const;

function Badge({ tone, children }: { tone: keyof typeof badgeClass; children: string }) {
  return <span className={`inline-flex w-max rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass[tone]}`}>{children}</span>;
}

function useIssueLabel() {
  const t = useTranslations("adminImport");
  return (issue: Issue) => {
    const column = issue.column ? t("issueColumn", { column: issue.column }) : "";
    const key = `issues.${issue.code}` as "issues.missing_value";
    return `${t.has(key) ? t(key) : issue.code}${column}`;
  };
}

/** Admin bulk import of draft Professionals or Companies from a CSV file: template, dry run, chunked commit, history. */
export function AdminListingImport({ kind, access }: Readonly<{
  kind: ListingImportKind;
  access: { professional: boolean; company: boolean };
}>) {
  const t = useTranslations("adminImport");
  return (
    <div className="grid gap-6">
      <AdminPageHeading description={t("description")} title={t("title")} />
      {access.professional && access.company && (
        <nav aria-label={t("kindLabel")} className="flex flex-wrap gap-2">
          {(["professional", "company"] as const).map((option) => (
            <Link
              aria-current={option === kind ? "page" : undefined}
              className={option === kind ? primaryButtonClassName : secondaryButtonClassName}
              href={{ pathname: pathnames.workspaceAdminImport, query: { type: option } }}
              key={option}
            >
              {t(`kinds.${option}`)}
            </Link>
          ))}
        </nav>
      )}
      <ImportTemplate kind={kind} />
      <ImportWizard key={kind} kind={kind} />
      <ImportHistory kind={kind} />
    </div>
  );
}

function ImportTemplate({ kind }: { kind: ListingImportKind }) {
  const t = useTranslations("adminImport");
  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(listingImportTemplate(kind))}`;
  return (
    <section aria-labelledby="import-template" className={`${adminReviewPanelClass} grid gap-3 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#172e32]" id="import-template">{t("template.title")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-[#456267]">
            {t("template.description", { limit: LISTING_IMPORT_MAX_ROWS })}
          </p>
        </div>
        <a className={`${secondaryButtonClassName} inline-flex items-center gap-2`} download={`${kind}-import-template.csv`} href={template}>
          <Download aria-hidden size={16} />
          {t("template.download")}
        </a>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <caption className="sr-only">{t("template.title")}</caption>
          <thead>
            <tr className="border-b border-[#dbe7e5] text-[#345459]">
              <th className="py-2 pe-3 font-semibold" scope="col">{t("template.column")}</th>
              <th className="py-2 pe-3 font-semibold" scope="col">{t("template.required")}</th>
              <th className="py-2 font-semibold" scope="col">{t("template.meaning")}</th>
            </tr>
          </thead>
          <tbody>
            {listingImportColumns[kind].map((column) => (
              <tr className="border-b border-[#eef3f2] align-top" key={column.name}>
                <td className="py-2 pe-3"><code dir="ltr">{column.name}</code></td>
                <td className="py-2 pe-3">{column.required ? t("template.yes") : t("template.no")}</td>
                <td className="py-2 text-[#456267]">{t(`columns.${column.name}` as "columns.slug")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type Stage =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "previewed"; fileName: string; rows: ListingImportRow[]; preview: Preview }
  | { kind: "importing"; done: number; total: number }
  | { kind: "done"; created: number; skipped: number };

function ImportWizard({ kind }: { kind: ListingImportKind }) {
  const t = useTranslations("adminImport");
  const convex = useConvex();
  const start = useMutation(api.listingImports.mutations.startListingImport);
  const importRows = useMutation(api.listingImports.mutations.importListingRows);
  const finish = useMutation(api.listingImports.mutations.finishListingImport);
  const issueLabel = useIssueLabel();
  const inputId = useId();
  const [stage, setStage] = useState<Stage>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);

  function errorMessage(caught: unknown) {
    const code = getConvexErrorCode(caught);
    const key = `errors.${code}` as "errors.generic";
    return t.has(key) ? t(key) : t("errors.generic");
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    setError(null);
    if (!file) return;
    if (file.size > LISTING_IMPORT_MAX_FILE_BYTES) {
      setError(t("errors.fileTooLarge"));
      return;
    }
    const read = readListingImportFile(kind, await file.text());
    if (read.error !== null) {
      setError(read.error.code === "missing_columns"
        ? t("errors.missing_columns", { columns: read.error.columns.join(", ") })
        : t(`errors.${read.error.code}`, { limit: LISTING_IMPORT_MAX_ROWS }));
      return;
    }
    setStage({ kind: "checking" });
    try {
      const preview = await convex.query(api.listingImports.queries.previewListingImport, { kind, rows: read.rows });
      setStage({ kind: "previewed", fileName: file.name, rows: read.rows, preview });
    } catch (caught) {
      setStage({ kind: "idle" });
      setError(errorMessage(caught));
    }
  }

  async function commit(fileName: string, rows: ListingImportRow[]) {
    setError(null);
    setStage({ kind: "importing", done: 0, total: rows.length });
    let created = 0;
    let skipped = 0;
    let batchId: Id<"listingImportBatches"> | null = null;
    try {
      batchId = await start({ kind, fileName, totalRows: rows.length });
      for (let index = 0; index < rows.length; index += LISTING_IMPORT_CHUNK_SIZE) {
        const chunk = rows.slice(index, index + LISTING_IMPORT_CHUNK_SIZE);
        const result = await importRows({ batchId, rows: chunk });
        created += result.created;
        skipped += result.skipped;
        setStage({ kind: "importing", done: index + chunk.length, total: rows.length });
      }
      await finish({ batchId });
      setStage({ kind: "done", created, skipped });
    } catch (caught) {
      if (batchId !== null) await finish({ batchId }).catch(() => undefined);
      setStage({ kind: "done", created, skipped });
      setError(errorMessage(caught));
    }
  }

  return (
    <section aria-labelledby="import-file" className={`${adminReviewPanelClass} grid gap-4 p-5`}>
      <div>
        <h2 className="text-lg font-semibold text-[#172e32]" id="import-file">{t("wizard.title")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-[#456267]">{t("wizard.description")}</p>
      </div>
      {(stage.kind === "idle" || stage.kind === "done") && (
        <div>
          <label className={`${secondaryButtonClassName} inline-flex cursor-pointer items-center gap-2`} htmlFor={inputId}>
            <FileUp aria-hidden size={16} />
            {t("wizard.choose")}
          </label>
          <input accept=".csv,text/csv" className="sr-only" id={inputId} onChange={onFile} type="file" />
        </div>
      )}
      {error && <p className="text-sm font-semibold text-[#9b2c2c]" role="alert">{error}</p>}
      {stage.kind === "checking" && <p aria-live="polite" className="text-sm text-[#456267]">{t("wizard.checking")}</p>}
      {stage.kind === "importing" && (
        <p aria-live="polite" className="text-sm text-[#456267]">{t("wizard.importing", { done: stage.done, total: stage.total })}</p>
      )}
      {stage.kind === "done" && (
        <p className="text-sm font-semibold text-[#155e57]" role="status">
          {t("wizard.done", { created: stage.created, skipped: stage.skipped })}
        </p>
      )}
      {stage.kind === "previewed" && (
        <div className="grid gap-4">
          <p className="text-sm text-[#29464b]" role="status">
            {t("wizard.summary", {
              valid: stage.preview.validCount,
              errors: stage.preview.errorCount,
              warnings: stage.preview.warningCount,
            })}
          </p>
          <div className="max-h-[28rem] overflow-auto rounded-lg border border-[#dbe7e5]">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">{t("wizard.previewCaption")}</caption>
              <thead className="sticky top-0 bg-[#f6faf9]">
                <tr className="text-[#345459]">
                  <th className="px-3 py-2 font-semibold" scope="col">{t("table.row")}</th>
                  <th className="px-3 py-2 font-semibold" scope="col">{t("table.listing")}</th>
                  <th className="px-3 py-2 font-semibold" scope="col">{t("table.result")}</th>
                  <th className="px-3 py-2 font-semibold" scope="col">{t("table.issues")}</th>
                </tr>
              </thead>
              <tbody>
                {stage.preview.rows.map((row) => {
                  const input = stage.rows.find((candidate) => candidate.rowNumber === row.rowNumber);
                  const tone = !row.valid ? "error" : row.issues.length > 0 ? "warning" : "valid";
                  return (
                    <tr className="border-t border-[#eef3f2] align-top" data-testid={`import-row-${row.rowNumber}`} key={row.rowNumber}>
                      <td className="px-3 py-2 tabular-nums">{row.rowNumber}</td>
                      <td className="px-3 py-2">
                        <bdi className="font-semibold">{input?.values.display_name || "—"}</bdi>
                        <code className="block text-xs text-[#50676b]" dir="ltr">{input?.values.slug}</code>
                      </td>
                      <td className="px-3 py-2"><Badge tone={tone}>{t(`results.${tone}`)}</Badge></td>
                      <td className="px-3 py-2 text-[#456267]">
                        {row.issues.length === 0 ? "—" : (
                          <ul className="grid gap-1">
                            {row.issues.map((issue, index) => <li key={index}>{issueLabel(issue)}</li>)}
                          </ul>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className={primaryButtonClassName}
              disabled={stage.preview.validCount === 0}
              onClick={() => void commit(stage.fileName, stage.rows)}
              type="button"
            >
              {t("wizard.commit", { count: stage.preview.validCount })}
            </button>
            <button className={secondaryButtonClassName} onClick={() => setStage({ kind: "idle" })} type="button">
              {t("wizard.cancel")}
            </button>
          </div>
          <p className="text-xs text-[#50676b]">{t("wizard.commitHelp")}</p>
        </div>
      )}
    </section>
  );
}

function ImportHistory({ kind }: { kind: ListingImportKind }) {
  const t = useTranslations("adminImport");
  const locale = useLocale();
  const query = usePaginatedQuery(api.listingImports.queries.listListingImports, { kind }, { initialNumItems: ADMIN_TABLE_PAGE_SIZE });
  const pages = useAdminTablePages(query);
  const [open, setOpen] = useState<Id<"listingImportBatches"> | null>(null);
  return (
    <section aria-labelledby="import-history" className="grid gap-3">
      <h2 className="text-lg font-semibold text-[#172e32]" id="import-history">{t("history.title")}</h2>
      {query.status !== "LoadingFirstPage" && pages.rows.length === 0 ? (
        <p className="text-sm text-[#50676b]">{t("history.empty")}</p>
      ) : (
        <ul className="grid gap-3">
          {pages.rows.map((batch) => (
            <li className={`${adminReviewPanelClass} grid gap-2 p-4`} key={batch._id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#172e32]"><bdi>{batch.fileName}</bdi></p>
                  <p className="text-xs text-[#50676b]">
                    {t("history.meta", {
                      date: formatDate(batch.createdAt, locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" }),
                      actor: batch.actorName ?? "—",
                    })}
                  </p>
                </div>
                <p className="text-sm text-[#29464b]">
                  {t("history.counts", { total: batch.totalRows, created: batch.createdCount, skipped: batch.skippedCount, warnings: batch.warningCount })}
                  {batch.status === "running" && <span className="ms-2"><Badge tone="warning">{t("history.running")}</Badge></span>}
                </p>
              </div>
              <div>
                <button
                  aria-expanded={open === batch._id}
                  className="text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline"
                  onClick={() => setOpen(open === batch._id ? null : batch._id)}
                  type="button"
                >
                  {open === batch._id ? t("history.hideRows") : t("history.showRows")}
                </button>
              </div>
              {open === batch._id && <ImportBatchRows batchId={batch._id} />}
            </li>
          ))}
        </ul>
      )}
      <AdminTablePagination {...pages.pagination} />
    </section>
  );
}

function ImportBatchRows({ batchId }: { batchId: Id<"listingImportBatches"> }) {
  const t = useTranslations("adminImport");
  const issueLabel = useIssueLabel();
  const query = usePaginatedQuery(api.listingImports.queries.listListingImportRows, { batchId }, { initialNumItems: 50 });
  return (
    <div className="grid gap-2">
      <ul className="grid gap-1 text-sm">
        {query.results.map((row) => (
          <li className="flex flex-wrap items-baseline gap-2" key={row._id}>
            <span className="tabular-nums text-[#50676b]">{t("history.rowNumber", { row: row.rowNumber })}</span>
            <Badge tone={row.outcome}>{t(`results.${row.outcome}`)}</Badge>
            <bdi className="font-semibold">{row.displayName ?? "—"}</bdi>
            {row.slug && <code className="text-xs text-[#50676b]" dir="ltr">{row.slug}</code>}
            {row.issues.length > 0 && <span className="text-[#456267]">{row.issues.map(issueLabel).join(" · ")}</span>}
          </li>
        ))}
      </ul>
      {query.status === "CanLoadMore" && (
        <button className={`${secondaryButtonClassName} w-max`} onClick={() => query.loadMore(50)} type="button">
          {t("history.moreRows")}
        </button>
      )}
    </div>
  );
}
