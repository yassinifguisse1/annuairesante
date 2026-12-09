"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { AdminQueueEmpty } from "@/components/workspace/admin-review-ui";

export default function AdminLeadsError({ reset }: { reset: () => void }) {
  const t = useTranslations("adminLeads");
  return (
    <AdminQueueEmpty title={t("errorTitle")} description={t("errorDescription")}>
      <Button variant="outline" onClick={reset}>{t("retry")}</Button>
    </AdminQueueEmpty>
  );
}
