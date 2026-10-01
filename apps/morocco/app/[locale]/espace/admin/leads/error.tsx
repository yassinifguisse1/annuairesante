"use client";

import { useTranslations } from "next-intl";

import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";

export default function AdminLeadsError({ reset }: { reset: () => void }) {
  const t = useTranslations("adminLeads");
  return (
    <div className="mx-auto grid w-full max-w-[48rem] gap-4 rounded-[1.35rem] border border-[#9b2c2c33] bg-white p-6">
      <h1 className="text-2xl font-semibold text-[#171d1f]">{t("errorTitle")}</h1>
      <p className="text-sm leading-6 text-[#567176]">{t("errorDescription")}</p>
      <button className={secondaryButtonClassName} onClick={reset} type="button">
        {t("retry")}
      </button>
    </div>
  );
}
