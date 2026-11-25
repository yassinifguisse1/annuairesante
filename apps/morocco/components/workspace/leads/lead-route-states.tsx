"use client";

import { useTranslations } from "next-intl";

import { Card, CardContent, CardDescription } from "@/components/ui/card";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { getConvexErrorCode } from "@/lib/provider-errors";

export function LeadAccessDenied() {
  const t = useTranslations("leadsInbox");
  return (
    <Card>
      <CardContent>
        <h1 className="text-xl font-semibold">{t("accessDenied")}</h1>
        <CardDescription className="mt-2">{t("accessDeniedDescription")}</CardDescription>
      </CardContent>
    </Card>
  );
}

export function LeadRouteError({ error, reset }: { error?: Error; reset: () => void }) {
  const t = useTranslations("leadsInbox");
  const code = getConvexErrorCode(error);
  if (code === "FORBIDDEN" || code === "LEAD_NOT_FOUND") return <LeadAccessDenied />;
  return (
    <Card role="alert">
      <CardContent>
        <h1 className="text-xl font-semibold">{t("errorTitle")}</h1>
        <CardDescription className="mt-2">{t("error")}</CardDescription>
        <button className={`${secondaryButtonClassName} mt-4 rounded-lg`} onClick={reset} type="button">
          {t("tryAgain")}
        </button>
      </CardContent>
    </Card>
  );
}
