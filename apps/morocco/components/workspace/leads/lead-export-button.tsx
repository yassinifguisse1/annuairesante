"use client";

import { useConvex } from "convex/react";
import { Download, LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { LeadProviderRef } from "@/convex/leads/validators";
import {
  leadSourceLabelKey,
  leadStatusLabelKey,
  resolveLeadExportFilters,
  type LeadAssignmentScope,
  type LeadStatusFilter,
  type LeadSubject,
} from "@/domain/lead-display";
import { formatDate, formatNumber } from "@/i18n/format";
import { isSupportedLocale } from "@/i18n/locales";
import { buildLeadExportFilename, buildLeadsCsv } from "@/lib/lead-csv";

export type LeadExportFeedback = {
  kind: "status" | "error";
  message: string;
};

export function LeadExportButton({
  assignmentScope,
  onFeedback,
  provider,
  providerName,
  statusFilter,
  subject,
}: {
  assignmentScope: LeadAssignmentScope | undefined;
  onFeedback?: (feedback: LeadExportFeedback) => void;
  provider: LeadProviderRef;
  providerName: string;
  statusFilter: LeadStatusFilter;
  subject: LeadSubject | undefined;
}) {
  const convex = useConvex();
  const t = useTranslations("leadsInbox");
  const rawLocale = useLocale();
  const locale = isSupportedLocale(rawLocale) ? rawLocale : "fr";

  const [exporting, setExporting] = useState(false);
  const running = useRef(false);

  async function handleExport() {
    if (running.current) return;
    running.current = true;
    setExporting(true);

    try {
      const exportFilters = resolveLeadExportFilters(statusFilter);

      const result = await convex.query(api.leads.export.exportProviderLeads, {
        provider,
        locale,
        ...exportFilters,
        ...(assignmentScope === undefined ? {} : { assignmentScope }),
        ...(subject === undefined ? {} : { subject }),
      });

      if (result.rows.length === 0) {
        onFeedback?.({ kind: "status", message: t("export.empty") });
        return;
      }

      const csv = buildLeadsCsv(result.rows, {
        headers: {
          contactName: t("export.columns.contactName"),
          contactEmail: t("export.columns.contactEmail"),
          contactPhone: t("export.columns.contactPhone"),
          status: t("export.columns.status"),
          source: t("export.columns.source"),
          message: t("export.columns.message"),
          serviceName: t("export.columns.serviceName"),
          equipmentName: t("equipment"),
          cityName: t("export.columns.cityName"),
          createdAt: t("export.columns.createdAt"),
          updatedAt: t("export.columns.updatedAt"),
        },
        formatStatus: (value) => t(leadStatusLabelKey(value) as never),
        formatSource: (value) => t(leadSourceLabelKey(value) as never),
        formatDate: (timestamp) =>
          formatDate(timestamp, locale, {
            dateStyle: "short",
            timeStyle: "short",
            timeZone: countryConfig.timeZone,
          }),
      });

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = buildLeadExportFilename(providerName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      const count = formatNumber(result.rows.length, locale);
      onFeedback?.({
        kind: "status",
        message: result.truncated
          ? t("export.exportedTruncated", { count })
          : t("export.exported", { count }),
      });
    } catch {
      onFeedback?.({ kind: "error", message: t("export.error") });
    } finally {
      running.current = false;
      setExporting(false);
    }
  }

  return (
    <Button
      aria-busy={exporting || undefined}
      disabled={exporting}
      onClick={() => void handleExport()}
      variant="outline"
    >
      {exporting ? (
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none"
        />
      ) : (
        <Download aria-hidden="true" />
      )}
      {t(exporting ? "export.exporting" : "export.button")}
    </Button>
  );
}
