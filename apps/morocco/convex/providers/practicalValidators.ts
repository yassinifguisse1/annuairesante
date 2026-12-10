import { v, type Infer } from "convex/values";

/**
 * Practical details shared by Professionals and Companies: a weekly opening
 * schedule, an indicative consultation fee and the profile image limits.
 * Pure helpers only, so they can run in queries, mutations and tests.
 */

export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export const weekdayValidator = v.union(
  v.literal("monday"),
  v.literal("tuesday"),
  v.literal("wednesday"),
  v.literal("thursday"),
  v.literal("friday"),
  v.literal("saturday"),
  v.literal("sunday"),
);

export const openingRangeValidator = v.object({
  opens: v.string(),
  closes: v.string(),
});

/** Days that are absent from `days` are closed. */
export const openingHoursValidator = v.object({
  days: v.array(
    v.object({
      day: weekdayValidator,
      ranges: v.array(openingRangeValidator),
    }),
  ),
});

/** Whole amounts in the Country Configuration currency. */
export const consultationFeeValidator = v.object({
  minimum: v.number(),
  maximum: v.optional(v.number()),
});

export type OpeningHours = Infer<typeof openingHoursValidator>;
export type ConsultationFee = Infer<typeof consultationFeeValidator>;

export const MAXIMUM_RANGES_PER_DAY = 2;
export const MAXIMUM_CONSULTATION_FEE = 100_000;
export const MAXIMUM_PROFILE_IMAGE_BYTES = 3 * 1024 * 1024;
export const ALLOWED_PROFILE_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

type Fail = (code: string, message: string) => never;

function minutes(value: string, fail: Fail): number {
  const match = TIME_PATTERN.exec(value);
  if (!match) {
    fail("INVALID_OPENING_HOURS", "Times must use the 24-hour HH:MM format.");
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Normalizes a schedule: days in week order, ranges sorted, no empty days.
 * Rejects overlapping, reversed or overnight ranges.
 */
export function sanitizeOpeningHours(
  value: OpeningHours,
  fail: Fail,
): OpeningHours {
  const seen = new Set<Weekday>();
  for (const entry of value.days) {
    if (seen.has(entry.day)) {
      fail("INVALID_OPENING_HOURS", "Each day can appear only once.");
    }
    seen.add(entry.day);
    if (entry.ranges.length > MAXIMUM_RANGES_PER_DAY) {
      fail(
        "INVALID_OPENING_HOURS",
        `A day can have at most ${MAXIMUM_RANGES_PER_DAY} opening ranges.`,
      );
    }
  }

  const days = value.days
    .filter((entry) => entry.ranges.length > 0)
    .map((entry) => {
      const ranges = entry.ranges
        .map((range) => ({
          opens: range.opens,
          closes: range.closes,
          start: minutes(range.opens, fail),
          end: minutes(range.closes, fail),
        }))
        .sort((a, b) => a.start - b.start);
      ranges.forEach((range, index) => {
        if (range.end <= range.start) {
          fail(
            "INVALID_OPENING_HOURS",
            "Closing time must be after opening time.",
          );
        }
        const previous = ranges[index - 1];
        if (previous && range.start < previous.end) {
          fail("INVALID_OPENING_HOURS", "Opening ranges must not overlap.");
        }
      });
      return {
        day: entry.day,
        ranges: ranges.map(({ opens, closes }) => ({ opens, closes })),
      };
    })
    .sort((a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day));

  return { days };
}

export function sanitizeConsultationFee(
  value: ConsultationFee,
  fail: Fail,
): ConsultationFee {
  const isAmount = (amount: number) =>
    Number.isInteger(amount) && amount > 0 && amount <= MAXIMUM_CONSULTATION_FEE;
  if (!isAmount(value.minimum)) {
    fail(
      "INVALID_CONSULTATION_FEE",
      `Fees must be whole amounts between 1 and ${MAXIMUM_CONSULTATION_FEE}.`,
    );
  }
  if (value.maximum === undefined || value.maximum === value.minimum) {
    return { minimum: value.minimum };
  }
  if (!isAmount(value.maximum) || value.maximum < value.minimum) {
    fail(
      "INVALID_CONSULTATION_FEE",
      "The maximum fee must be a whole amount above the minimum fee.",
    );
  }
  return { minimum: value.minimum, maximum: value.maximum };
}

export function isAllowedProfileImageType(
  value: string,
): value is (typeof ALLOWED_PROFILE_IMAGE_TYPES)[number] {
  return (ALLOWED_PROFILE_IMAGE_TYPES as readonly string[]).includes(value);
}
