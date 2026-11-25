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
