import { v, type Infer } from "convex/values";

/** Minutes from local midnight, `[start, end)`; rules live in `lib/opening-hours.ts`. */
export const openingIntervalValidator = v.object({ start: v.number(), end: v.number() });

export const dayScheduleValidator = v.union(
  v.object({ kind: v.literal("closed") }),
  v.object({ kind: v.literal("open24h") }),
  v.object({ kind: v.literal("intervals"), intervals: v.array(openingIntervalValidator) }),
);

export const weeklyScheduleValidator = v.object({
  mon: dayScheduleValidator,
  tue: dayScheduleValidator,
  wed: dayScheduleValidator,
  thu: dayScheduleValidator,
  fri: dayScheduleValidator,
  sat: dayScheduleValidator,
  sun: dayScheduleValidator,
});

/**
 * Opening hours as given by the editor or an import. Stored on a listing
 * (its default), a Professional Location or a Company Branch. The weekly
 * schedule sits under `weekly` so date exceptions can be added beside it.
 */
export const openingHoursInputValidator = v.object({
  weekly: weeklyScheduleValidator,
  noteFr: v.optional(v.string()),
  noteAr: v.optional(v.string()),
  noteEn: v.optional(v.string()),
});

export const storedOpeningHoursValidator = openingHoursInputValidator.extend({
  updatedAt: v.number(),
});

/** Public projection: the schedule plus the note in the requested locale. */
export const publicOpeningHoursValidator = v.object({
  weekly: weeklyScheduleValidator,
  note: v.union(v.string(), v.null()),
});

export const openingHoursPlaceValidator = v.union(
  v.object({ kind: v.literal("listing") }),
  v.object({ kind: v.literal("professionalLocation"), id: v.id("professionalLocations") }),
  v.object({ kind: v.literal("companyBranch"), id: v.id("companyBranches") }),
);

export type StoredOpeningHours = Infer<typeof storedOpeningHoursValidator>;
export type PublicOpeningHours = Infer<typeof publicOpeningHoursValidator>;
