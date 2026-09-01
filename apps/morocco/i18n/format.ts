import { defaultLocale, toIntlLocale } from "./locales";

export type FormatLocale = string;

const MOROCCO_CURRENCY = "MAD";

function intlLocale(locale: FormatLocale = defaultLocale): string {
  return toIntlLocale(locale);
}

export function formatDate(
  value: Date | number | string,
  locale: FormatLocale = defaultLocale,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), options).format(
    typeof value === "string" || typeof value === "number"
      ? new Date(value)
      : value,
  );
}

export function formatTime(
  value: Date | number | string,
  locale: FormatLocale = defaultLocale,
  options: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
  },
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), options).format(
    typeof value === "string" || typeof value === "number"
      ? new Date(value)
      : value,
  );
}

export function formatNumber(
  value: number,
  locale: FormatLocale = defaultLocale,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(intlLocale(locale), options).format(value);
}

export function formatPercent(
  value: number,
  locale: FormatLocale = defaultLocale,
  options: Intl.NumberFormatOptions = { maximumFractionDigits: 0 },
): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "percent",
    ...options,
  }).format(value);
}

export function formatCurrency(
  value: number,
  locale: FormatLocale = defaultLocale,
  currency: string = MOROCCO_CURRENCY,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    ...options,
  }).format(value);
}
