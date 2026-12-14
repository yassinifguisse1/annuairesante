/**
 * Opening hours: the weekly schedule model, its validation, the CSV import
 * format, and the "open now / closes at / opens at" computation.
 *
 * Pure and dependency-free so the Convex backend, the browser and the node
 * test runner can all import it. The timezone is always passed in (from
 * Country Configuration); nothing here reads the host or browser timezone.
 *
 * Times are minutes from local midnight. An interval is `[start, end)` with
 * `0 <= start < end <= 1440`; `1440` means "until midnight". Closing after
 * midnight is not stored as one interval: split it into "until 24:00" and a
 * next-day interval from 00:00. `getOpeningStatus` joins such intervals.
 *
 * The schedule sits under `weekly` so special-date exceptions and holidays
 * can be added later beside it without changing stored weekly data.
 */

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const MINUTES_PER_DAY = 1440;
export const MAX_INTERVALS_PER_DAY = 4;
export const OPENING_HOURS_NOTE_MAX = 280;

export type OpeningInterval = { start: number; end: number };
export type DaySchedule =
  | { kind: "closed" }
  | { kind: "open24h" }
  | { kind: "intervals"; intervals: OpeningInterval[] };
export type WeeklySchedule = Record<Weekday, DaySchedule>;
export type OpeningHours = {
  weekly: WeeklySchedule;
  noteFr?: string;
  noteAr?: string;
  noteEn?: string;
};

export type OpeningHoursIssueCode =
  | "no_intervals"
  | "too_many_intervals"
  | "invalid_time"
  | "end_before_start"
  | "overlap"
  | "note_too_long";

export type OpeningHoursIssue = {
  code: OpeningHoursIssueCode;
  day?: Weekday;
  field?: "noteFr" | "noteAr" | "noteEn";
};

export function closedWeek(): WeeklySchedule {
  return Object.fromEntries(WEEKDAYS.map((day) => [day, { kind: "closed" }])) as WeeklySchedule;
}

function isMinute(value: number) {
  return Number.isInteger(value) && value >= 0 && value <= MINUTES_PER_DAY;
}

/** Problems with one day's schedule. Intervals must not overlap; touching (12:00–12:00) is fine. */
export function validateDaySchedule(day: Weekday, schedule: DaySchedule): OpeningHoursIssue[] {
  if (schedule.kind !== "intervals") return [];
  const { intervals } = schedule;
  if (intervals.length === 0) return [{ code: "no_intervals", day }];
  const issues: OpeningHoursIssue[] = [];
  if (intervals.length > MAX_INTERVALS_PER_DAY) issues.push({ code: "too_many_intervals", day });
  for (const interval of intervals) {
    if (!isMinute(interval.start) || !isMinute(interval.end) || interval.start === MINUTES_PER_DAY) {
      issues.push({ code: "invalid_time", day });
    } else if (interval.end <= interval.start) {
      issues.push({ code: "end_before_start", day });
    }
  }
  if (issues.length > 0) return issues;
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index]!.start < sorted[index - 1]!.end) {
      issues.push({ code: "overlap", day });
      break;
    }
  }
  return issues;
}

export function validateOpeningHours(hours: OpeningHours): OpeningHoursIssue[] {
  const issues = WEEKDAYS.flatMap((day) => validateDaySchedule(day, hours.weekly[day]));
  for (const field of ["noteFr", "noteAr", "noteEn"] as const) {
    const note = hours[field];
    if (note !== undefined && note.length > OPENING_HOURS_NOTE_MAX) issues.push({ code: "note_too_long", field });
  }
  return issues;
}

/** Sorts intervals, trims notes and drops empty ones. Call after validation. */
export function normalizeOpeningHours(hours: OpeningHours): OpeningHours {
  const weekly = Object.fromEntries(WEEKDAYS.map((day) => {
    const schedule = hours.weekly[day];
    return [day, schedule.kind === "intervals"
      ? { kind: "intervals", intervals: [...schedule.intervals].sort((a, b) => a.start - b.start).map(({ start, end }) => ({ start, end })) }
      : { kind: schedule.kind }];
  })) as WeeklySchedule;
  const notes: Partial<Pick<OpeningHours, "noteFr" | "noteAr" | "noteEn">> = {};
  for (const field of ["noteFr", "noteAr", "noteEn"] as const) {
    const note = hours[field]?.trim().replace(/\s+/g, " ");
    if (note) notes[field] = note;
  }
  return { weekly, ...notes };
}

/** True when at least one day is open. A week marked closed every day counts as no hours. */
export function hasOpeningDays(hours: OpeningHours | null | undefined) {
  return hours != null && WEEKDAYS.some((day) => hours.weekly[day].kind !== "closed");
}

// ---------------------------------------------------------------------------
// Time zone

const weekdayByShortName: Record<string, Weekday> = {
  Mon: "mon", Tue: "tue", Wed: "wed", Thu: "thu", Fri: "fri", Sat: "sat", Sun: "sun",
};
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function zonedFormatter(timeZone: string) {
  let formatter = formatterCache.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** The local weekday and minutes from midnight of an instant in the given IANA time zone. */
export function zonedWeekdayAndMinutes(instant: Date | number, timeZone: string): { weekday: Weekday; minutes: number } {
  const parts = zonedFormatter(timeZone).formatToParts(typeof instant === "number" ? new Date(instant) : instant);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekday = weekdayByShortName[read("weekday")];
  if (weekday === undefined) throw new Error(`Unsupported time zone: ${timeZone}`);
  return { weekday, minutes: (Number(read("hour")) % 24) * 60 + Number(read("minute")) };
}

function dayAfter(day: Weekday, offset: number): Weekday {
  return WEEKDAYS[(WEEKDAYS.indexOf(day) + offset) % 7]!;
}

function intervalsOf(schedule: DaySchedule): OpeningInterval[] {
  if (schedule.kind === "closed") return [];
  if (schedule.kind === "open24h") return [{ start: 0, end: MINUTES_PER_DAY }];
  return [...schedule.intervals].sort((a, b) => a.start - b.start);
}

export type OpeningMoment = {
  weekday: Weekday;
  minutes: number;
  /** 0 today, 1 tomorrow, up to 7 (same weekday next week). */
  dayOffset: number;
};

export type OpeningStatus =
  | { state: "open"; open24h: boolean; closesAt: OpeningMoment | null }
  | { state: "closed"; opensAt: OpeningMoment | null };

/**
 * Whether the schedule is open at `instant` in `timeZone`, with the next change.
 * `closesAt` is null when the place never closes (open 24h every day);
 * `opensAt` is null when it never opens.
 */
export function getOpeningStatus(hours: OpeningHours, instant: Date | number, timeZone: string): OpeningStatus {
  const now = zonedWeekdayAndMinutes(instant, timeZone);
  const today = intervalsOf(hours.weekly[now.weekday]);
  const current = today.find((interval) => interval.start <= now.minutes && now.minutes < interval.end);

  if (current) {
    // Follow intervals that run to midnight into the next day's interval from 00:00.
    let end = current.end;
    let offset = 0;
    while (end === MINUTES_PER_DAY && offset < 7) {
      const next = intervalsOf(hours.weekly[dayAfter(now.weekday, offset + 1)]).find((interval) => interval.start === 0);
      if (!next) break;
      offset += 1;
      end = next.end;
    }
    const open24h = hours.weekly[now.weekday].kind === "open24h";
    if (end === MINUTES_PER_DAY && offset === 7) return { state: "open", open24h, closesAt: null };
    return {
      state: "open",
      open24h,
      closesAt: { weekday: dayAfter(now.weekday, offset), minutes: end, dayOffset: offset },
    };
  }

  const laterToday = today.find((interval) => interval.start > now.minutes);
  if (laterToday) return { state: "closed", opensAt: { weekday: now.weekday, minutes: laterToday.start, dayOffset: 0 } };
  for (let offset = 1; offset <= 7; offset += 1) {
    const weekday = dayAfter(now.weekday, offset);
    const first = intervalsOf(hours.weekly[weekday])[0];
    if (first) return { state: "closed", opensAt: { weekday, minutes: first.start, dayOffset: offset } };
  }
  return { state: "closed", opensAt: null };
}

// ---------------------------------------------------------------------------
// Display

/** "09:00" style clock time in the given Intl locale; 1440 shows as midnight (24:00 / 00:00 per locale). */
export function formatClockTime(minutes: number, intlLocale: string) {
  const clamped = minutes >= MINUTES_PER_DAY ? 0 : minutes;
  const text = new Intl.DateTimeFormat(intlLocale, {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(Date.UTC(2000, 0, 1, 0, clamped)));
  return minutes >= MINUTES_PER_DAY ? text.replace(/^(\D*)00/, "$124") : text;
}

/** "HH:MM" for inputs and the CSV format. */
export function toTimeInput(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Parses "HH:MM" (or "H:MM", "HHhMM"); "24:00" is accepted as end of day. */
export function parseTimeInput(value: string): number | null {
  const match = /^(\d{1,2})[:hH](\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes > 0)) return null;
  return hours * 60 + minutes;
}

// ---------------------------------------------------------------------------
// CSV import format: "mon-fri 09:00-12:30,15:00-19:00; sat 09:00-13:00; sun closed"

export type OpeningHoursParseError =
  | "invalid_day"
  | "duplicate_day"
  | "invalid_time"
  | "crosses_midnight"
  | "invalid_format"
  | OpeningHoursIssueCode;

/**
 * Parses the import format. Groups are separated by `;`, each is a day or
 * day range (`mon`…`sun`, no wrap-around) followed by `closed`, `24h` or
 * comma-separated `HH:MM-HH:MM` intervals. Days not listed are closed.
 * An interval ending before it starts (closing after midnight) is rejected.
 */
export function parseOpeningHoursSpec(value: string): { ok: true; hours: OpeningHours } | { ok: false; error: OpeningHoursParseError } {
  const weekly = closedWeek();
  const seen = new Set<Weekday>();
  const groups = value.split(";").map((group) => group.trim()).filter((group) => group.length > 0);
  if (groups.length === 0) return { ok: false, error: "invalid_format" };
  for (const group of groups) {
    const match = /^([a-z]{3})(?:\s*-\s*([a-z]{3}))?\s+(.+)$/i.exec(group);
    if (!match) return { ok: false, error: "invalid_format" };
    const first = WEEKDAYS.indexOf(match[1]!.toLowerCase() as Weekday);
    const last = match[2] === undefined ? first : WEEKDAYS.indexOf(match[2].toLowerCase() as Weekday);
    if (first < 0 || last < 0 || last < first) return { ok: false, error: "invalid_day" };
    const body = match[3]!.trim().toLowerCase();
    let schedule: DaySchedule;
    if (body === "closed") schedule = { kind: "closed" };
    else if (body === "24h") schedule = { kind: "open24h" };
    else {
      const intervals: OpeningInterval[] = [];
      for (const part of body.split(",").map((item) => item.trim())) {
        const range = /^(\S+)\s*-\s*(\S+)$/.exec(part);
        if (!range) return { ok: false, error: "invalid_format" };
        const start = parseTimeInput(range[1]!);
        const end = parseTimeInput(range[2]!);
        if (start === null || end === null || start === MINUTES_PER_DAY) return { ok: false, error: "invalid_time" };
        if (end <= start) return { ok: false, error: end < start ? "crosses_midnight" : "end_before_start" };
        intervals.push({ start, end });
      }
      schedule = { kind: "intervals", intervals };
    }
    for (let index = first; index <= last; index += 1) {
      const day = WEEKDAYS[index]!;
      if (seen.has(day)) return { ok: false, error: "duplicate_day" };
      seen.add(day);
      weekly[day] = schedule;
    }
  }
  const hours = { weekly };
  const issue = validateOpeningHours(hours)[0];
  if (issue) return { ok: false, error: issue.code };
  return { ok: true, hours: normalizeOpeningHours(hours) };
}

function sameSchedule(a: DaySchedule, b: DaySchedule) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Days grouped into runs of consecutive days with the same schedule. */
export function groupWeekdays(weekly: WeeklySchedule): { days: Weekday[]; schedule: DaySchedule }[] {
  const groups: { days: Weekday[]; schedule: DaySchedule }[] = [];
  for (const day of WEEKDAYS) {
    const last = groups.at(-1);
    if (last && sameSchedule(last.schedule, weekly[day])) last.days.push(day);
    else groups.push({ days: [day], schedule: weekly[day] });
  }
  return groups;
}

/** Writes the import format; `parseOpeningHoursSpec(formatOpeningHoursSpec(x))` returns x's schedule. */
export function formatOpeningHoursSpec(weekly: WeeklySchedule) {
  return groupWeekdays(weekly).map(({ days, schedule }) => {
    const range = days.length === 1 ? days[0] : `${days[0]}-${days.at(-1)}`;
    const body = schedule.kind === "closed" ? "closed"
      : schedule.kind === "open24h" ? "24h"
        : schedule.intervals.map((interval) => `${toTimeInput(interval.start)}-${toTimeInput(interval.end)}`).join(",");
    return `${range} ${body}`;
  }).join("; ");
}

// ---------------------------------------------------------------------------
// Structured data

const schemaDayNames: Record<Weekday, string> = {
  mon: "https://schema.org/Monday",
  tue: "https://schema.org/Tuesday",
  wed: "https://schema.org/Wednesday",
  thu: "https://schema.org/Thursday",
  fri: "https://schema.org/Friday",
  sat: "https://schema.org/Saturday",
  sun: "https://schema.org/Sunday",
};

/** schema.org `openingHoursSpecification` entries; closed days are omitted, 24h is 00:00–23:59. */
export function buildOpeningHoursSpecification(weekly: WeeklySchedule) {
  const byInterval = new Map<string, { opens: string; closes: string; days: Weekday[] }>();
  for (const day of WEEKDAYS) {
    for (const interval of intervalsOf(weekly[day])) {
      const opens = toTimeInput(interval.start);
      const closes = interval.end === MINUTES_PER_DAY ? "23:59" : toTimeInput(interval.end);
      const key = `${opens}-${closes}`;
      const entry = byInterval.get(key) ?? { opens, closes, days: [] };
      entry.days.push(day);
      byInterval.set(key, entry);
    }
  }
  return [...byInterval.values()].map((entry) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: entry.days.map((day) => schemaDayNames[day]),
    opens: entry.opens,
    closes: entry.closes,
  }));
}
