"use client";

import { Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useNow, useOpeningStatusText } from "@/components/public-profile/opening-hours";
import type { OpeningHoursPlace } from "@/components/public-profile/opening-hours-places";
import { profileSurfaceClassName } from "@/components/public-profile/profile-surface";
import { countryConfig } from "@/config/country";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";
import { toIntlLocale } from "@/i18n/locales";
import {
  WEEKDAYS,
  formatClockTime,
  getOpeningStatus,
  zonedWeekdayAndMinutes,
  type DaySchedule,
} from "@/lib/opening-hours";
import { cn } from "@/lib/utils";

function DayValue({ schedule }: Readonly<{ schedule: DaySchedule }>) {
  const t = useTranslations("openingHours");
  const intlLocale = toIntlLocale(useLocale());
  if (schedule.kind === "closed") return <>{t("closedDay")}</>;
  if (schedule.kind === "open24h") return <>{t("open24h")}</>;
  return (
    <>
      {schedule.intervals
        .map((interval) => `${formatClockTime(interval.start, intlLocale)}–${formatClockTime(interval.end, intlLocale)}`)
        .join(", ")}
    </>
  );
}

/**
 * One weekly schedule: an open/closed pill with when it next changes, and the
 * week with today highlighted. Status is computed in the Country Configuration
 * time zone, never the visitor's, and only after hydration so a cached page
 * never carries a stale label.
 */
function Schedule({ hours, now, label, labelId }: Readonly<{
  hours: PublicOpeningHours;
  now: number | null;
  label: string | null;
  labelId: string;
}>) {
  const t = useTranslations("openingHours");
  const describe = useOpeningStatusText();
  const today = now === null ? null : zonedWeekdayAndMinutes(now, countryConfig.timeZone).weekday;
  const status = now === null ? null : getOpeningStatus(hours, now, countryConfig.timeZone);
  const isOpen = status?.state === "open";

  return (
    <div data-testid="opening-hours">
      {label ? (
        <h3 className="mt-4 text-[0.92rem] font-semibold text-[#171d1f] [overflow-wrap:anywhere]" id={labelId}>
          {label}
        </h3>
      ) : null}
      <p
        aria-live="polite"
        className="mt-3 flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 text-[0.88rem]"
        data-state={status?.state ?? "unknown"}
        data-testid="opening-hours-status"
      >
        {status === null ? null : (
          <>
            <span
              className={cn(
                "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold",
                isOpen ? "bg-[#e3f6ec] text-[#0d6b3c]" : "bg-[#f6ece9] text-[#8f3b2c]",
              )}
            >
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", isOpen ? "bg-[#12a15a]" : "bg-[#c4553f]")}
              />
              {isOpen ? t("openNow") : t("closedNow")}
            </span>
            <span className="text-[#567176]">{describe(status)}</span>
          </>
        )}
      </p>
      <dl aria-labelledby={label ? labelId : undefined} className="m-0 mt-3 grid gap-0.5">
        {WEEKDAYS.map((day) => {
          const schedule = hours.weekly[day];
          const isToday = today === day;
          return (
            <div
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "flex items-baseline justify-between gap-4 rounded-lg px-2.5 py-1.5 text-[0.92rem]",
                isToday && "bg-[#eefaf7]",
              )}
              data-today={isToday ? "true" : undefined}
              key={day}
            >
              <dt className={cn("text-[#29464b]", isToday && "font-bold text-[#0b4f4b]")}>
                {t(`days.${day}`)}
                {isToday ? <span className="sr-only"> ({t("today")})</span> : null}
              </dt>
              <dd
                className={cn(
                  "m-0 text-end tabular-nums",
                  schedule.kind === "closed" ? "text-[#8a9b9e]" : "font-semibold text-[#142d32]",
                )}
                dir="ltr"
              >
                <DayValue schedule={schedule} />
              </dd>
            </div>
          );
        })}
      </dl>
      {hours.note ? (
        <p className="mt-3 whitespace-pre-line text-[0.88rem] text-[#567176]">{hours.note}</p>
      ) : null}
    </div>
  );
}

export function OpeningHoursCard({
  places,
  title,
  notProvided,
  headingId = "profile-opening-hours",
}: Readonly<{
  places: readonly OpeningHoursPlace[];
  title: string;
  notProvided: string;
  headingId?: string;
}>) {
  const t = useTranslations("openingHours");
  const now = useNow();

  return (
    <section aria-labelledby={headingId} className={profileSurfaceClassName("min-w-0 p-5")}>
      <h2
        className="flex items-center gap-2.5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.02em] text-[#171d1f]"
        id={headingId}
      >
        <Clock aria-hidden="true" className="text-[#087f78]" size={18} strokeWidth={2} />
        {title}
      </h2>
      {places.length === 0 ? (
        <p className="mt-3 text-[0.92rem] text-[#6b8185]">{notProvided}</p>
      ) : (
        <>
          {places.map((place, index) => (
            <Schedule
              hours={place.hours}
              key={place.key}
              label={place.label}
              labelId={`${headingId}-${index}`}
              now={now}
            />
          ))}
          <p className="mt-3 text-xs text-[#7a8a8d]">{t("localTime")}</p>
        </>
      )}
    </section>
  );
}
