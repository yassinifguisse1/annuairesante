"use client";

import { Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { countryConfig } from "@/config/country";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";
import { toIntlLocale } from "@/i18n/locales";
import {
  WEEKDAYS,
  formatClockTime,
  getOpeningStatus,
  zonedWeekdayAndMinutes,
  type DaySchedule,
  type OpeningStatus,
  type Weekday,
} from "@/lib/opening-hours";

/**
 * The current instant, set after hydration and refreshed every minute, so the
 * server render never guesses the visitor's "now" (and tests can freeze it).
 */
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function useStatusText() {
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
  const describe = useStatusText();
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

function DayValue({ schedule }: Readonly<{ schedule: DaySchedule }>) {
  const t = useTranslations("openingHours");
  const intlLocale = toIntlLocale(useLocale());
  if (schedule.kind === "closed") return <span className="text-[#7a8a8d]">{t("closedDay")}</span>;
  if (schedule.kind === "open24h") return <span>{t("open24h")}</span>;
  return (
    <span className="flex flex-col items-end gap-0.5">
      {schedule.intervals.map((interval) => (
        <span dir="ltr" key={`${interval.start}-${interval.end}`} className="tabular-nums">
          {formatClockTime(interval.start, intlLocale)} – {formatClockTime(interval.end, intlLocale)}
        </span>
      ))}
    </span>
  );
}

/** Weekly table with today highlighted and a live open/closed status. */
export function OpeningHoursTable({ hours, headingId }: Readonly<{ hours: PublicOpeningHours; headingId?: string | undefined }>) {
  const t = useTranslations("openingHours");
  const now = useNow();
  const describe = useStatusText();
  const today: Weekday | null = now === null ? null : zonedWeekdayAndMinutes(now, countryConfig.timeZone).weekday;
  const status = now === null ? null : getOpeningStatus(hours, now, countryConfig.timeZone);

  return (
    <div data-testid="opening-hours">
      <p
        aria-live="polite"
        className="flex min-h-6 items-center gap-2 text-sm font-semibold"
        data-state={status?.state ?? "unknown"}
        data-testid="opening-hours-status"
      >
        <Clock aria-hidden="true" className="text-[#087f78]" size={17} />
        {status === null ? null : (
          <>
            <span className={status.state === "open" ? "text-[#17663d]" : "text-[#8a4b2a]"}>
              {status.state === "open" ? t("openNow") : t("closedNow")}
            </span>
            <span className="font-normal text-[#567176]">{describe(status)}</span>
          </>
        )}
      </p>
      <table aria-labelledby={headingId} className="mt-3 w-full border-collapse text-sm text-[#29464b]">
        <tbody>
          {WEEKDAYS.map((day) => {
            const isToday = day === today;
            return (
              <tr
                aria-current={isToday ? "date" : undefined}
                className={isToday ? "bg-[#eefaf7] font-semibold text-[#09645f]" : "border-t border-[#142d320d]"}
                data-today={isToday ? "true" : undefined}
                key={day}
              >
                <th className="px-3 py-2 text-start font-[inherit]" scope="row">
                  {t(`days.${day}`)}
                  {isToday ? <span className="sr-only"> ({t("today")})</span> : null}
                </th>
                <td className="px-3 py-2 text-end">
                  <DayValue schedule={hours.weekly[day]} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hours.note ? <p className="mt-3 whitespace-pre-line text-sm text-[#567176]">{hours.note}</p> : null}
      <p className="mt-2 text-xs text-[#7a8a8d]">{t("localTime")}</p>
    </div>
  );
}
