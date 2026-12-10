import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildOpeningHoursSpecification,
  closedWeek,
  formatClockTime,
  formatOpeningHoursSpec,
  getOpeningStatus,
  hasOpeningDays,
  normalizeOpeningHours,
  parseOpeningHoursSpec,
  parseTimeInput,
  validateOpeningHours,
  zonedWeekdayAndMinutes,
  type OpeningHours,
  type WeeklySchedule,
} from "./opening-hours.ts";

const CASABLANCA = "Africa/Casablanca";
const t = (hhmm: string) => parseTimeInput(hhmm)!;
const split = { kind: "intervals" as const, intervals: [{ start: t("09:00"), end: t("12:30") }, { start: t("15:00"), end: t("19:00") }] };

/** Mon–Thu split hours, Friday with a long prayer break, Saturday morning, Sunday closed. */
function cabinetHours(): OpeningHours {
  return {
    weekly: {
      mon: split,
      tue: split,
      wed: split,
      thu: split,
      fri: { kind: "intervals", intervals: [{ start: t("09:00"), end: t("12:00") }, { start: t("15:00"), end: t("19:00") }] },
      sat: { kind: "intervals", intervals: [{ start: t("09:00"), end: t("13:00") }] },
      sun: { kind: "closed" },
    },
  };
}

describe("zonedWeekdayAndMinutes", () => {
  it("uses UTC+1 outside Ramadan", () => {
    // Tuesday 10 February 2026, 08:30 UTC = 09:30 in Casablanca.
    assert.deepEqual(zonedWeekdayAndMinutes(Date.parse("2026-02-10T08:30:00Z"), CASABLANCA), { weekday: "tue", minutes: t("09:30") });
  });

  it("uses UTC+0 during the Ramadan time change", () => {
    // Morocco moved to UTC+0 on 15 February 2026 at 03:00 local until 22 March 2026.
    assert.deepEqual(zonedWeekdayAndMinutes(Date.parse("2026-03-10T08:30:00Z"), CASABLANCA), { weekday: "tue", minutes: t("08:30") });
  });

  it("follows the transition instants", () => {
    assert.equal(zonedWeekdayAndMinutes(Date.parse("2026-02-15T01:59:00Z"), CASABLANCA).minutes, t("02:59"));
    assert.equal(zonedWeekdayAndMinutes(Date.parse("2026-02-15T02:00:00Z"), CASABLANCA).minutes, t("02:00"));
    assert.equal(zonedWeekdayAndMinutes(Date.parse("2026-03-22T01:59:00Z"), CASABLANCA).minutes, t("01:59"));
    assert.equal(zonedWeekdayAndMinutes(Date.parse("2026-03-22T02:00:00Z"), CASABLANCA).minutes, t("03:00"));
  });

  it("changes the weekday at local midnight, not UTC midnight", () => {
    // 23:30 UTC on Sunday is already 00:30 Monday in Casablanca (UTC+1).
    assert.deepEqual(zonedWeekdayAndMinutes(Date.parse("2026-06-07T23:30:00Z"), CASABLANCA), { weekday: "mon", minutes: t("00:30") });
  });

  it("is independent of the host time zone", () => {
    const instant = Date.parse("2026-06-01T12:00:00Z");
    assert.deepEqual(zonedWeekdayAndMinutes(instant, "Asia/Tokyo"), { weekday: "mon", minutes: t("21:00") });
    assert.deepEqual(zonedWeekdayAndMinutes(instant, "America/New_York"), { weekday: "mon", minutes: t("08:00") });
  });
});

describe("getOpeningStatus", () => {
  const hours = cabinetHours();

  it("is open during the morning interval and closes at its end", () => {
    // Monday 1 June 2026, 10:00 local (09:00 UTC).
    assert.deepEqual(getOpeningStatus(hours, Date.parse("2026-06-01T09:00:00Z"), CASABLANCA), {
      state: "open", open24h: false, closesAt: { weekday: "mon", minutes: t("12:30"), dayOffset: 0 },
    });
  });

  it("is closed during the lunch break and reopens the same afternoon", () => {
    assert.deepEqual(getOpeningStatus(hours, Date.parse("2026-06-01T12:00:00Z"), CASABLANCA), {
      state: "closed", opensAt: { weekday: "mon", minutes: t("15:00"), dayOffset: 0 },
    });
  });

  it("treats the end of an interval as closed", () => {
    assert.equal(getOpeningStatus(hours, Date.parse("2026-06-01T11:30:00Z"), CASABLANCA).state, "closed");
    assert.equal(getOpeningStatus(hours, Date.parse("2026-06-01T11:29:00Z"), CASABLANCA).state, "open");
  });

  it("covers the Friday prayer break", () => {
    // Friday 5 June 2026, 13:00 local.
    assert.deepEqual(getOpeningStatus(hours, Date.parse("2026-06-05T12:00:00Z"), CASABLANCA), {
      state: "closed", opensAt: { weekday: "fri", minutes: t("15:00"), dayOffset: 0 },
    });
  });

  it("skips a closed Sunday to Monday morning", () => {
    // Saturday 6 June 2026, 14:00 local.
    assert.deepEqual(getOpeningStatus(hours, Date.parse("2026-06-06T13:00:00Z"), CASABLANCA), {
      state: "closed", opensAt: { weekday: "mon", minutes: t("09:00"), dayOffset: 2 },
    });
  });

  it("applies the Ramadan offset: 08:30 UTC is still before opening", () => {
    // Tuesday 10 March 2026, 08:30 UTC = 08:30 local (UTC+0): not yet open.
    assert.deepEqual(getOpeningStatus(hours, Date.parse("2026-03-10T08:30:00Z"), CASABLANCA), {
      state: "closed", opensAt: { weekday: "tue", minutes: t("09:00"), dayOffset: 0 },
    });
    // The same UTC time outside Ramadan is 09:30 local: open.
    assert.equal(getOpeningStatus(hours, Date.parse("2026-03-24T08:30:00Z"), CASABLANCA).state, "open");
  });

  it("joins an interval to midnight with the next day's interval from 00:00", () => {
    const night: OpeningHours = { weekly: { ...closedWeek(), fri: { kind: "intervals", intervals: [{ start: t("20:00"), end: 1440 }] }, sat: { kind: "intervals", intervals: [{ start: 0, end: t("02:00") }] } } };
    // Friday 5 June 2026, 23:00 local.
    assert.deepEqual(getOpeningStatus(night, Date.parse("2026-06-05T22:00:00Z"), CASABLANCA), {
      state: "open", open24h: false, closesAt: { weekday: "sat", minutes: t("02:00"), dayOffset: 1 },
    });
    // Saturday 01:00 local is open from the night before.
    assert.equal(getOpeningStatus(night, Date.parse("2026-06-06T00:00:00Z"), CASABLANCA).state, "open");
  });

  it("reports a place open 24h every day as never closing", () => {
    const always: OpeningHours = { weekly: Object.fromEntries(Object.keys(closedWeek()).map((day) => [day, { kind: "open24h" }])) as WeeklySchedule };
    assert.deepEqual(getOpeningStatus(always, Date.parse("2026-06-05T22:00:00Z"), CASABLANCA), { state: "open", open24h: true, closesAt: null });
  });

  it("closes a 24h day at midnight before a closed day", () => {
    const pharmacy: OpeningHours = { weekly: { ...closedWeek(), sat: { kind: "open24h" } } };
    assert.deepEqual(getOpeningStatus(pharmacy, Date.parse("2026-06-06T12:00:00Z"), CASABLANCA), {
      state: "open", open24h: true, closesAt: { weekday: "sat", minutes: 1440, dayOffset: 0 },
    });
  });

  it("never opens when every day is closed", () => {
    assert.deepEqual(getOpeningStatus({ weekly: closedWeek() }, Date.now(), CASABLANCA), { state: "closed", opensAt: null });
  });

  it("finds the same weekday next week when only today's interval has passed", () => {
    const once: OpeningHours = { weekly: { ...closedWeek(), mon: { kind: "intervals", intervals: [{ start: t("09:00"), end: t("10:00") }] } } };
    assert.deepEqual(getOpeningStatus(once, Date.parse("2026-06-01T12:00:00Z"), CASABLANCA), {
      state: "closed", opensAt: { weekday: "mon", minutes: t("09:00"), dayOffset: 7 },
    });
  });
});

describe("validateOpeningHours", () => {
  it("accepts split hours and touching intervals", () => {
    assert.deepEqual(validateOpeningHours(cabinetHours()), []);
    assert.deepEqual(validateOpeningHours({ weekly: { ...closedWeek(), mon: { kind: "intervals", intervals: [{ start: 540, end: 720 }, { start: 720, end: 900 }] } } }), []);
  });

  for (const [name, intervals, code] of [
    ["overlapping intervals", [{ start: 540, end: 780 }, { start: 720, end: 900 }], "overlap"],
    ["an end before the start (after midnight)", [{ start: 1200, end: 120 }], "end_before_start"],
    ["an empty interval", [{ start: 540, end: 540 }], "end_before_start"],
    ["more than four intervals", [0, 1, 2, 3, 4].map((index) => ({ start: index * 120, end: index * 120 + 60 })), "too_many_intervals"],
    ["times outside the day", [{ start: 540, end: 1500 }], "invalid_time"],
    ["a start at 24:00", [{ start: 1440, end: 1440 }], "invalid_time"],
    ["fractional minutes", [{ start: 540.5, end: 600 }], "invalid_time"],
    ["no interval", [], "no_intervals"],
  ] as const) {
    it(`rejects ${name}`, () => {
      const issues = validateOpeningHours({ weekly: { ...closedWeek(), wed: { kind: "intervals", intervals: [...intervals] } } });
      assert.equal(issues[0]?.code, code);
      assert.equal(issues[0]?.day, "wed");
    });
  }

  it("limits notes", () => {
    assert.equal(validateOpeningHours({ weekly: closedWeek(), noteAr: "x".repeat(281) })[0]?.code, "note_too_long");
  });

  it("normalizes interval order and notes", () => {
    const normalized = normalizeOpeningHours({
      weekly: { ...closedWeek(), mon: { kind: "intervals", intervals: [{ start: 900, end: 1140 }, { start: 540, end: 750 }] } },
      noteFr: "  Sur   rendez-vous ",
      noteEn: "   ",
    });
    assert.deepEqual(normalized.weekly.mon, { kind: "intervals", intervals: [{ start: 540, end: 750 }, { start: 900, end: 1140 }] });
    assert.equal(normalized.noteFr, "Sur rendez-vous");
    assert.equal("noteEn" in normalized, false);
  });

  it("does not count a fully closed week as hours", () => {
    assert.equal(hasOpeningDays({ weekly: closedWeek() }), false);
    assert.equal(hasOpeningDays(cabinetHours()), true);
    assert.equal(hasOpeningDays(null), false);
  });
});

describe("opening hours import format", () => {
  it("parses ranges, split intervals, 24h and closed days", () => {
    const parsed = parseOpeningHoursSpec("mon-fri 09:00-12:30,15:00-19:00; sat 09:00-13:00; sun closed");
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.hours.weekly.wed, split);
    assert.deepEqual(parsed.hours.weekly.sat, { kind: "intervals", intervals: [{ start: 540, end: 780 }] });
    assert.deepEqual(parsed.hours.weekly.sun, { kind: "closed" });
    const pharmacy = parseOpeningHoursSpec("Mon-Sun 24h");
    assert.ok(pharmacy.ok);
    assert.deepEqual(pharmacy.hours.weekly.thu, { kind: "open24h" });
  });

  it("closes days that are not listed and accepts 24:00", () => {
    const parsed = parseOpeningHoursSpec("sat 20:00-24:00");
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.hours.weekly.mon, { kind: "closed" });
    assert.deepEqual(parsed.hours.weekly.sat, { kind: "intervals", intervals: [{ start: 1200, end: 1440 }] });
  });

  for (const [value, error] of [
    ["", "invalid_format"],
    ["monday 09:00-12:00", "invalid_format"],
    ["xyz 09:00-12:00", "invalid_day"],
    ["fri-mon 09:00-12:00", "invalid_day"],
    ["mon-fri 09:00-12:00; wed closed", "duplicate_day"],
    ["mon 9am-12", "invalid_time"],
    ["mon 25:00-26:00", "invalid_time"],
    ["fri 20:00-02:00", "crosses_midnight"],
    ["mon 09:00-09:00", "end_before_start"],
    ["mon 09:00-13:00,12:00-15:00", "overlap"],
    ["mon 08:00-09:00,10:00-11:00,12:00-13:00,14:00-15:00,16:00-17:00", "too_many_intervals"],
  ] as const) {
    it(`rejects "${value}" with ${error}`, () => {
      assert.deepEqual(parseOpeningHoursSpec(value), { ok: false, error });
    });
  }

  it("round-trips through the writer", () => {
    const spec = formatOpeningHoursSpec(cabinetHours().weekly);
    assert.equal(spec, "mon-thu 09:00-12:30,15:00-19:00; fri 09:00-12:00,15:00-19:00; sat 09:00-13:00; sun closed");
    const parsed = parseOpeningHoursSpec(spec);
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.hours.weekly, cabinetHours().weekly);
  });
});

describe("display helpers", () => {
  it("formats clock times per locale", () => {
    assert.equal(formatClockTime(540, "fr-MA"), "09:00");
    assert.equal(formatClockTime(1140, "en-MA"), "19:00");
    assert.equal(formatClockTime(1440, "fr-MA"), "24:00");
    assert.match(formatClockTime(930, "ar-MA"), /15.?:.?30|١٥:٣٠/);
  });

  it("builds schema.org opening hours, grouping days and skipping closed ones", () => {
    const specification = buildOpeningHoursSpecification(cabinetHours().weekly);
    const opens = specification.map((entry) => `${entry.opens}-${entry.closes}:${entry.dayOfWeek.length}`);
    assert.deepEqual(opens, ["09:00-12:30:4", "15:00-19:00:5", "09:00-12:00:1", "09:00-13:00:1"]);
    assert.ok(specification.every((entry) => !entry.dayOfWeek.includes("https://schema.org/Sunday")));
  });

  it("writes a 24h day as 00:00–23:59", () => {
    assert.deepEqual(buildOpeningHoursSpecification({ ...closedWeek(), sun: { kind: "open24h" } }), [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["https://schema.org/Sunday"], opens: "00:00", closes: "23:59" },
    ]);
  });
});
