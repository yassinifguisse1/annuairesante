"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import {
  localeLabels,
  localeNativeNames,
  type AppLocale,
} from "@/i18n/locales";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function FooterLocaleSwitcher() {
  const t = useTranslations("footer");
  const common = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  function switchLocale(nextLocale: AppLocale) {
    const query = searchParams.toString();
    const href = query ? `${pathname}?${query}` : pathname;
    router.replace(href, { locale: nextLocale });
  }

  return (
    <div
      className="flex min-h-11 shrink-0 flex-wrap items-center gap-1"
      role="group"
      aria-label={t("languageLabel")}
    >
      {routing.locales.map((option, index) => {
        const current = option === locale;
        const nativeName = localeNativeNames[option];

        return (
          <span className="inline-flex items-center" key={option}>
            {index > 0 ? (
              <span className="px-1.5 text-[#7d9194]" aria-hidden="true">
                /
              </span>
            ) : null}
            <button
              className={
                current
                  ? "inline-flex min-h-10 min-w-10 items-center justify-center rounded-full bg-white/10 px-3 text-[0.8rem] font-[740] text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8]"
                  : "inline-flex min-h-10 min-w-10 items-center justify-center rounded-full px-3 text-[0.8rem] font-[650] text-[#c5d4d6] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8]"
              }
              type="button"
              lang={option}
              dir={option === "ar" ? "rtl" : "ltr"}
              aria-current={current ? "true" : undefined}
              aria-label={
                current
                  ? common("currentLanguage", { language: nativeName })
                  : common("switchTo", { language: nativeName })
              }
              onClick={() => switchLocale(option)}
            >
              {localeLabels[option]}
            </button>
          </span>
        );
      })}
    </div>
  );
}
