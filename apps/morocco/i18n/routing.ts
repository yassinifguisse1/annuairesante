import { defineRouting } from "next-intl/routing";

import { defaultLocale, supportedLocales } from "@/i18n/locales";

export const routing = defineRouting({
  locales: supportedLocales,
  defaultLocale,
  localePrefix: "always",
  localeDetection: false,
});
