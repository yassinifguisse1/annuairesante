"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { getConvexErrorCode } from "@/lib/provider-errors";

export function CompanyPublishAction({ companyId, name }: Readonly<{
  companyId: Id<"companies">;
  name: string;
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
      getErrorMessage={(error) => t(getConvexErrorCode(error) === "INVALID_COMPANY_STATUS_TRANSITION"
        ? "statusChanged"
        : "publishError")}
      onConfirm={async () => {
        await publish({ companyId });
        startTransition(() => router.refresh());
      }}
      title={t("publishTitle")}
      triggerLabel={t("publish")}
    />
  );
}
