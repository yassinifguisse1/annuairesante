import type { AnalyticsRange } from "./validators";

export type MonthBucket = {
  period: string;
  startAt: number;
  endAt: number;
};

const RANGE_MONTHS: Record<AnalyticsRange, number> = {
  "6_months": 6,
  "12_months": 12,
};

function periodKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

/** Fixed UTC calendar months make persisted buckets deterministic across runtimes. */
export function buildMonthBuckets(
  range: AnalyticsRange,
  now = Date.now(),
): MonthBucket[] {
  const current = new Date(now);
  const count = RANGE_MONTHS[range];
  const buckets: MonthBucket[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const start = new Date(
      Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - offset, 1),
    );
    const end = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1),
    );
    buckets.push({
      period: periodKey(start.getUTCFullYear(), start.getUTCMonth()),
      startAt: start.getTime(),
      endAt: end.getTime(),
    });
  }

  return buckets;
}
