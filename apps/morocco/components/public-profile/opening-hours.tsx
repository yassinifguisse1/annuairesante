"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { countryConfig } from "@/config/country";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";
import { toIntlLocale } from "@/i18n/locales";
import {
  formatClockTime,
  getOpeningStatus,
  type OpeningStatus,
} from "@/lib/opening-hours";

/**
 * The current instant, set after hydration and refreshed every minute, so the
 * server render never guesses the visitor's "now" (and tests can freeze it).
 */
export function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** Describes when an opening status next changes ("Closes at 12:30"). */
export function useOpeningStatusText() {
  const t = useTranslations("openingHours");
  const intlLocale = toIntlLocale(useLocale());
  const time = (minutes: number) => formatClockTime(minutes, intlLocale);
  return (status: OpeningStatus) => {
    if (status.state === "open") {
      if (status.open24h && status.closesAt === null) return t("status.open24h");
      if (status.closesAt === null) return t("status.open");
      return status.closesAt.dayOffset === 0
        ? t("status.closesAt", { time: time(status.closesAt.minutes) })
        : t("status.closesOnAt", {
          day: t(`days.${status.closesAt.weekday}`),
          time: time(status.closesAt.minutes),
        });
    }
    if (status.opensAt === null) return t("status.closed");
    if (status.opensAt.dayOffset === 0) return t("status.opensAt", { time: time(status.opensAt.minutes) });
    if (status.opensAt.dayOffset === 1) return t("status.opensTomorrowAt", { time: time(status.opensAt.minutes) });
    return t("status.opensOnAt", { day: t(`days.${status.opensAt.weekday}`), time: time(status.opensAt.minutes) });
  };
}

/** Compact open/closed pill for result cards; renders nothing until mounted. */
export function OpeningStatusBadge({ hours }: Readonly<{ hours: PublicOpeningHours }>) {
  const t = useTranslations("openingHours");
  const now = useNow();
  const describe = useOpeningStatusText();
  if (now === null) return <span aria-hidden="true" className="inline-block h-6" />;
  const status = getOpeningStatus(hours, now, countryConfig.timeZone);
  const open = status.state === "open";
  return (
    <span
      className={`inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ${open ? "bg-[#e7f6ee] text-[#17663d]" : "bg-[#f4f1ee] text-[#6b5a4c]"}`}
      data-state={status.state}
      data-testid="opening-status"
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${open ? "bg-[#1f9d55]" : "bg-[#b1907a]"}`} />
      <span>{open ? t("open") : t("closed")}</span>
      <span className="font-normal">· {describe(status)}</span>
    </span>
  );
}
