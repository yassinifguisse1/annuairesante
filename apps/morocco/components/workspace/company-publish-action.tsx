"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { AppLocale } from "@/i18n/locales";
import { getConvexErrorCode } from "@/lib/provider-errors";

export function CompanyPublishAction({ companyId, locale, name, revision }: Readonly<{
  companyId: Id<"companies">;
  locale: AppLocale;
  name: string;
  revision: string;
}>) {
  const t = useTranslations("companyPublication");
  const publish = useMutation(api.companies.mutations.publishCompanyFromReview);
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();

  return (
    <ApprovalDialog
      cancelLabel={t("cancel")}
      confirmLabel={t("publish")}
      description={t("publishDescription", { name })}
      disabled={refreshing}
      getErrorMessage={(error) => {
        const code = getConvexErrorCode(error);
        if (code === "COMPANY_REVIEW_CHANGED") return t("reviewChanged");
        if (code === "INVALID_COMPANY_STATUS_TRANSITION") return t("statusChanged");
        return t("publishError");
      }}
      onConfirm={async () => {
        await publish({ companyId, locale, expectedRevision: revision });
        startTransition(() => router.refresh());
      }}
      title={t("publishTitle")}
      triggerLabel={t("publish")}
    />
  );
}
