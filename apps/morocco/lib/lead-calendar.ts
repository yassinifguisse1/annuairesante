import { countryConfig } from "../config/country";

const monthFormatter = new Intl.DateTimeFormat("en", {
  timeZone: countryConfig.timeZone,
  year: "numeric",
  month: "numeric",
});
const dayInMilliseconds = 24 * 60 * 60 * 1000;

// A UTC date encodes the local year and month for the query and chart labels.
export function leadMonthKey(timestamp: number) {
  const parts = monthFormatter.formatToParts(timestamp);
  const year = Number(parts.find(({ type }) => type === "year")?.value);
  const month = Number(parts.find(({ type }) => type === "month")?.value);
  return Date.UTC(year, month - 1, 1);
}

// Find the first instant of the local month, including changes to the UTC offset.
export function leadMonthBoundary(monthKey: number) {
  let lower = monthKey - dayInMilliseconds;
  let upper = monthKey + dayInMilliseconds;
  while (upper - lower > 1) {
    const midpoint = Math.floor((lower + upper) / 2);
    if (leadMonthKey(midpoint) < monthKey) lower = midpoint;
    else upper = midpoint;
  }
  return upper;
}

const dateFormatter = new Intl.DateTimeFormat("en-CA-u-ca-gregory-nu-latn", {
  timeZone: countryConfig.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function leadCalendarDate(timestamp: number) {
  const parts = dateFormatter.formatToParts(timestamp);
  const year = parts.find(({ type }) => type === "year")?.value.padStart(4, "0");
  const month = parts.find(({ type }) => type === "month")?.value;
  const day = parts.find(({ type }) => type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function isLeadCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-CA-u-ca-gregory-nu-latn", {
  timeZone: countryConfig.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function leadLocalDateTime(timestamp: number) {
  const parts = Object.fromEntries(dateTimeFormatter.formatToParts(timestamp).map(({ type, value }) => [type, value]));
  return `${parts.year?.padStart(4, "0")}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function parseLeadLocalDateTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !isLeadCalendarDate(value.slice(0, 10))) return null;
  const utc = Date.parse(value + ":00Z");
  if (!Number.isFinite(utc)) return null;
  // Sample both sides of the local day to cover offset changes. If a wall time
  // occurs twice, use its earlier instant. Skipped local times do not resolve.
  const candidates = [-dayInMilliseconds, 0, dayInMilliseconds].map((delta) => {
    const sample = utc + delta;
    return utc - (Date.parse(leadLocalDateTime(sample) + ":00Z") - sample);
  }).filter((timestamp) => Number.isFinite(timestamp) && leadLocalDateTime(timestamp) === value);
  return candidates.length ? Math.min(...candidates) : null;
}

export function leadFollowUpDeadline(dueDate: string, dueAt?: number) {
  if (dueAt !== undefined) return dueAt;
  return (parseLeadLocalDateTime(dueDate + "T23:59") ?? Date.parse(dueDate + "T23:59:00Z")) + 59_999;
}

export function leadFollowUpTiming(dueDate: string, dueAt: number | undefined, now: number) {
  if (leadFollowUpDeadline(dueDate, dueAt) < now) return "overdue";
  return dueDate === leadCalendarDate(now) ? "dueToday" : "scheduled";
}
