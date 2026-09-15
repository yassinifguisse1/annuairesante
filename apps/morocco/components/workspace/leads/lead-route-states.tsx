"use client";

import { useTranslations } from "next-intl";

import {
  cardClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";

export function LeadRouteLoading() {
  const t = useTranslations("leadsInbox");
  return (
    <div className="mx-auto w-full max-w-[64rem]" role="status">
      <div className={`${cardClassName} min-h-36`}>
        <p className="text-sm text-[#567176]">{t("loading")}</p>
      </div>
    </div>
  );
}

export function LeadAccessDenied() {
  const t = useTranslations("leadsInbox");
  return (
    <div className={`mx-auto max-w-[36rem] ${cardClassName}`}>
      <h1 className="text-2xl font-medium text-[#171d1f]">{t("accessDenied")}</h1>
      <p className="mt-2 text-sm leading-6 text-[#567176]">
        {t("accessDeniedDescription")}
      </p>
    </div>
  );
}

export function LeadRouteError({ reset }: { reset: () => void }) {
  const t = useTranslations("leadsInbox");
  return (
    <div className={`mx-auto max-w-[36rem] ${cardClassName}`} role="alert">
      <h1 className="text-2xl font-medium text-[#171d1f]">{t("errorTitle")}</h1>
      <p className="mt-2 text-sm leading-6 text-[#567176]">
        {t("error")}
      </p>
      <button className={`${secondaryButtonClassName} mt-5`} onClick={reset} type="button">
        {t("tryAgain")}
      </button>
    </div>
  );
}
