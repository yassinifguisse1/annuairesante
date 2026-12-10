"use client";

import { Clock } from "lucide-react";
import { useSyncExternalStore } from "react";

import { profileSurfaceClassName } from "@/components/public-profile/profile-surface";
import {
  WEEKDAYS,
  type OpeningHours,
  type Weekday,
} from "@/convex/providers/practicalValidators";
import { cn } from "@/lib/utils";

export type OpeningHoursCopy = {
  title: string;
  closed: string;
  notProvided: string;
  openNow: string;
  closedNow: string;
  dayNames: Record<Weekday, string>;
};

type Now = { day: Weekday; minutes: number };

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

const WEEKDAY_BY_SHORT: Record<string, Weekday> = {
  Mon: "monday",
  Tue: "tuesday",
  Wed: "wednesday",
  Thu: "thursday",
  Fri: "friday",
  Sat: "saturday",
  Sun: "sunday",
};

let cachedKey = "";
let cachedNow: Now | null = null;

/** The current weekday and minute in the Country Configuration time zone. */
function readNow(timeZone: string): Now | null {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  const day = WEEKDAY_BY_SHORT[part("weekday") ?? ""];
  if (!day) return null;
  const minutes = Number(part("hour")) * 60 + Number(part("minute"));
  const key = `${day}-${minutes}`;
  if (key !== cachedKey) {
    cachedKey = key;
    cachedNow = { day, minutes };
  }
  return cachedNow;
}

function toMinutes(value: string) {
  const [hours = "0", minutes = "0"] = value.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export function OpeningHoursCard({
  hours,
  timeZone,
  copy,
}: {
  hours: OpeningHours | null;
  timeZone: string;
  copy: OpeningHoursCopy;
}) {
  // Server and first client render show no "today" state, so cached pages
  // never carry a stale open/closed label.
  const now = useSyncExternalStore(
    subscribe,
    () => readNow(timeZone),
    () => null,
  );
  const byDay = new Map(hours?.days.map((entry) => [entry.day, entry.ranges]));
  const todayRanges = now ? byDay.get(now.day) ?? [] : [];
  const isOpen =
    now !== null &&
    todayRanges.some(
      (range) =>
        now.minutes >= toMinutes(range.opens) &&
        now.minutes < toMinutes(range.closes),
    );

  return (
    <section
      aria-labelledby="profile-opening-hours"
      className={profileSurfaceClassName("min-w-0 p-5")}
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          className="flex items-center gap-2.5 font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.02em] text-[#171d1f]"
          id="profile-opening-hours"
        >
          <Clock aria-hidden="true" className="text-[#087f78]" size={18} strokeWidth={2} />
          {copy.title}
        </h2>
        {hours && now ? (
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
            {isOpen ? copy.openNow : copy.closedNow}
          </span>
        ) : null}
      </div>

      {hours === null || hours.days.length === 0 ? (
        <p className="mt-3 text-[0.92rem] text-[#6b8185]">{copy.notProvided}</p>
      ) : (
        <dl className="m-0 mt-4 grid gap-0.5">
          {WEEKDAYS.map((day) => {
            const ranges = byDay.get(day) ?? [];
            const isToday = now?.day === day;
            return (
              <div
                className={cn(
                  "flex items-baseline justify-between gap-4 rounded-lg px-2.5 py-1.5 text-[0.92rem]",
                  isToday && "bg-[#eefaf7]",
                )}
                key={day}
              >
                <dt
                  className={cn(
                    "text-[#29464b]",
                    isToday && "font-bold text-[#0b4f4b]",
                  )}
                >
                  {copy.dayNames[day]}
                </dt>
                <dd
                  className={cn(
                    "m-0 text-end tabular-nums",
                    ranges.length === 0
                      ? "text-[#8a9b9e]"
                      : "font-semibold text-[#142d32]",
                  )}
                  dir="ltr"
                >
                  {ranges.length === 0
                    ? copy.closed
                    : ranges.map((range) => `${range.opens}–${range.closes}`).join(", ")}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}
