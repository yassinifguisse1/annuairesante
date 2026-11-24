"use client";

import { ChevronDown, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import {
  buildLocaleSwitchHref,
  localeLabels,
  localeNativeNames,
  getLocaleDirection,
  type AppLocale,
} from "@/i18n/locales";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

type LanguageSelectorProps = {
  compact?: boolean;
};

export function LanguageSelector({ compact = false }: LanguageSelectorProps) {
  const t = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  function switchLocale(nextLocale: AppLocale) {
    router.replace(buildLocaleSwitchHref(pathname, searchParams), {
      locale: nextLocale,
    });
  }

  return (
    <details
      className={`group/language relative ${compact ? "shrink-0" : "w-full"}`}
    >
      <summary
        className="inline-flex min-h-11 w-full list-none items-center justify-center gap-2 rounded-full border border-[#142d321c] bg-white px-3.5 text-[0.8rem] font-bold text-[#29464b] transition-colors marker:content-none hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-[#087f7875] group-open/language:border-[#087f7859] group-open/language:bg-[#eefaf7] [&::-webkit-details-marker]:hidden"
        aria-label={t("language")}
      >
        <Languages aria-hidden="true" size={18} strokeWidth={1.8} />
        <span>{localeLabels[locale]}</span>
        <ChevronDown
          className="transition-transform duration-300 group-open/language:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
          size={15}
          strokeWidth={2}
        />
      </summary>
      <div
        className={`grid gap-1 rounded-2xl border border-[#142d321c] bg-white p-1.5 ${
          compact
            ? "absolute inset-e-0 top-[calc(100%+0.55rem)] z-70 w-[min(12rem,calc(100vw-3rem))] shadow-[0_18px_45px_rgba(35,65,67,0.14)]"
            : "mt-2 w-full"
        }`}
      >
        {routing.locales.map((option) => {
          const current = option === locale;
          const nativeName = localeNativeNames[option];

          return (
            <button
              className={
                current
                  ? "flex min-h-11 items-center justify-between rounded-xl border-0 bg-[#eefaf7] px-3 text-[0.84rem] text-[#09645f] hover:bg-[#d7f2ec]"
                  : "flex min-h-11 items-center justify-between rounded-xl border-0 bg-transparent px-3 text-[0.84rem] text-[#29464b] hover:bg-[#eefaf7] hover:text-[#09645f]"
              }
              type="button"
              key={option}
              lang={option}
              dir={getLocaleDirection(option)}
              aria-current={current ? "true" : undefined}
              aria-label={
                current
                  ? t("currentLanguage", { language: nativeName })
                  : t("switchTo", { language: nativeName })
              }
              onClick={() => switchLocale(option)}
            >
              <span>{nativeName}</span>
              <span aria-hidden="true">{localeLabels[option]}</span>
            </button>
          );
        })}
      </div>
    </details>
  );
}
