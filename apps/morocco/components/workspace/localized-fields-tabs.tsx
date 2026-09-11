"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { cn } from "@/lib/utils";
import type { AppLocale } from "@/i18n/locales";

const LOCALES: AppLocale[] = ["fr", "ar", "en"];

export function LocalizedFieldsTabs({
  children,
}: {
  children: (locale: AppLocale) => ReactNode;
}) {
  const t = useTranslations("provider");
  const [active, setActive] = useState<AppLocale>("fr");

  return (
    <div className="grid gap-3">
      <div
        aria-label={t("languageTabs")}
        className="grid grid-cols-3 gap-1 rounded-full border border-[#142d3214] bg-[#f4f7f6] p-1"
        role="tablist"
      >
        {LOCALES.map((locale) => {
          const selected = active === locale;
          return (
            <button
              aria-selected={selected}
              className={cn(
                "min-h-10 rounded-full px-2 text-sm font-[700] transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]",
                selected
                  ? "bg-white text-[#09645f] shadow-[0_8px_18px_rgba(35,65,67,0.08)]"
                  : "text-[#567176] hover:text-[#29464b]",
              )}
              key={locale}
              onClick={() => setActive(locale)}
              role="tab"
              type="button"
            >
              {t(`locale.${locale}`)}
            </button>
          );
        })}
      </div>
      <div dir={active === "ar" ? "rtl" : "ltr"}>{children(active)}</div>
    </div>
  );
}
