"use client";

import { useTranslations } from "next-intl";

import { Card, CardContent, CardDescription } from "@/components/ui/card";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";

export function LeadRouteLoading() {
  const t = useTranslations("leadsInbox");
  return (
    <Card className="min-h-36">
      <CardContent><output className="text-sm text-[#50676b]">{t("loading")}</output></CardContent>
    </Card>
  );
}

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

export function LeadRouteError({ reset }: { reset: () => void }) {
  const t = useTranslations("leadsInbox");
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
