"use client";

import { useMutation, useQuery } from "convex/react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { SettingsCardSkeleton } from "@/components/loading/account-skeletons";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import { LocalizedFieldsTabs } from "@/components/workspace/localized-fields-tabs";
import {
  SettingsActionButton,
  SettingsFeedback,
  useSettingsAction,
} from "@/components/workspace/settings-controls";
import { fieldClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ProfileImageTarget } from "@/convex/listingMedia/validators";
import type { AppLocale } from "@/i18n/locales";
import {
  MAX_INTERVALS_PER_DAY,
  MINUTES_PER_DAY,
  OPENING_HOURS_NOTE_MAX,
  WEEKDAYS,
  closedWeek,
  parseTimeInput,
  toTimeInput,
  validateOpeningHours,
  type DaySchedule,
  type OpeningHours,
  type OpeningHoursIssueCode,
  type Weekday,
} from "@/lib/opening-hours";

type PlaceRef =
  | { kind: "listing" }
  | { kind: "professionalLocation"; id: Id<"professionalLocations"> }
  | { kind: "companyBranch"; id: Id<"companyBranches"> };

type Draft = { weekly: Record<Weekday, DayDraft>; noteFr: string; noteAr: string; noteEn: string };
type DayDraft =
  | { kind: "closed" }
  | { kind: "open24h" }
  | { kind: "intervals"; intervals: { start: string; end: string }[] };

const noteField = { fr: "noteFr", ar: "noteAr", en: "noteEn" } as const satisfies Record<AppLocale, string>;
const WEEKDAYS_ONLY: readonly Weekday[] = ["tue", "wed", "thu", "fri"];

function toDraft(hours: OpeningHours | null): Draft {
  const weekly = hours?.weekly ?? closedWeek();
  return {
    weekly: Object.fromEntries(WEEKDAYS.map((day) => {
      const schedule = weekly[day];
      return [day, schedule.kind === "intervals"
        ? {
          kind: "intervals",
          intervals: schedule.intervals.map((interval) => ({
            start: toTimeInput(interval.start),
            // A time input cannot show 24:00: midnight at the end of a day is 00:00.
            end: interval.end === MINUTES_PER_DAY ? "00:00" : toTimeInput(interval.end),
          })),
        }
        : { kind: schedule.kind }];
    })) as Record<Weekday, DayDraft>,
    noteFr: hours?.noteFr ?? "",
    noteAr: hours?.noteAr ?? "",
    noteEn: hours?.noteEn ?? "",
  };
}

function toHours(draft: Draft): OpeningHours {
  const weekly = Object.fromEntries(WEEKDAYS.map((day): [Weekday, DaySchedule] => {
    const value = draft.weekly[day];
    if (value.kind !== "intervals") return [day, { kind: value.kind }];
    return [day, {
      kind: "intervals",
      intervals: value.intervals.map((interval) => {
        const start = parseTimeInput(interval.start) ?? Number.NaN;
        const end = parseTimeInput(interval.end) ?? Number.NaN;
        // "00:00" as a closing time means the end of the day.
        return { start, end: end === 0 && start > 0 ? MINUTES_PER_DAY : end };
      }),
    }];
  })) as Record<Weekday, DaySchedule>;
  return {
    weekly,
    ...(draft.noteFr.trim() ? { noteFr: draft.noteFr } : {}),
    ...(draft.noteAr.trim() ? { noteAr: draft.noteAr } : {}),
    ...(draft.noteEn.trim() ? { noteEn: draft.noteEn } : {}),
  };
}

function placeKey(place: PlaceRef) {
  return place.kind === "listing" ? "listing" : place.id;
}

/**
 * Opening hours editor: the listing default plus an override per practice
 * location or branch. Day by day: closed, open 24h, or up to four intervals.
 * Saved hours are public immediately.
 */
export function OpeningHoursSettings({ target }: Readonly<{ target: ProfileImageTarget }>) {
  const t = useTranslations("provider.hours");
  const data = useQuery(api.openingHours.queries.getManagedOpeningHours, { target });
  const [selected, setSelected] = useState<string>("listing");
  const selectId = useId();

  if (data === undefined) return <SettingsCardSkeleton name="provider-opening-hours" rows={7} />;
  if (data === null) return null;

  const places: { ref: PlaceRef; label: string; hours: OpeningHours | null }[] = [
    { ref: { kind: "listing" }, label: t("defaultPlace"), hours: data.listing },
    ...data.places.map((place) => ({
      ref: place.place as PlaceRef,
      label: [place.label, place.addressLine1].filter(Boolean).join(" — ") || t("unnamedPlace"),
      hours: place.hours,
    })),
  ];
  const current = places.find((place) => placeKey(place.ref) === selected) ?? places[0]!;

  return (
    <DashboardSection description={t("description")} title={t("title")}>
      <div className="grid gap-5">
        {places.length > 1 ? (
          <label className="grid gap-1.5" htmlFor={selectId}>
            <span className="text-sm font-semibold text-[#29464b]">{t("placeLabel")}</span>
            <select
              className={fieldClassName}
              id={selectId}
              onChange={(event) => setSelected(event.target.value)}
              value={placeKey(current.ref)}
            >
              {places.map((place) => (
                <option key={placeKey(place.ref)} value={placeKey(place.ref)}>
                  {place.label}
                  {place.ref.kind !== "listing" && place.hours === null ? ` (${t("usesDefault")})` : ""}
                </option>
              ))}
            </select>
            {current.ref.kind !== "listing" ? (
              <span className="text-xs text-[#567176]">{t("placeHint")}</span>
            ) : null}
          </label>
        ) : null}
        <HoursForm hours={current.hours} key={placeKey(current.ref)} place={current.ref} target={target} />
      </div>
    </DashboardSection>
  );
}

function HoursForm({
  target,
  place,
  hours,
}: Readonly<{ target: ProfileImageTarget; place: PlaceRef; hours: OpeningHours | null }>) {
  const t = useTranslations("provider.hours");
  const days = useTranslations("openingHours.days");
  const provider = useTranslations("provider");
  const setOpeningHours = useMutation(api.openingHours.mutations.setOpeningHours);
  const action = useSettingsAction();
  const [draft, setDraft] = useState<Draft>(() => toDraft(hours));
  const [dirty, setDirty] = useState(false);

  const candidate = toHours(draft);
  const issues = validateOpeningHours(candidate);
  const dayIssue = (day: Weekday): OpeningHoursIssueCode | undefined => issues.find((issue) => issue.day === day)?.code;

  function update(next: Draft) {
    action.clear();
    setDraft(next);
    setDirty(true);
  }
  function setDay(day: Weekday, value: DayDraft) {
    update({ ...draft, weekly: { ...draft.weekly, [day]: value } });
  }

  async function save() {
    if (issues.length > 0) return;
    const saved = await action.run("save", () => setOpeningHours({ target, place, hours: candidate }));
    if (saved) setDirty(false);
  }
  async function clear() {
    const saved = await action.run("save", () => setOpeningHours({ target, place, hours: null }));
    if (saved) {
      setDraft(toDraft(null));
      setDirty(false);
    }
  }

  return (
    <form
      aria-busy={action.busy}
      className="grid gap-4"
      data-testid="opening-hours-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <ul className="m-0 grid list-none gap-3 p-0">
        {WEEKDAYS.map((day) => {
          const value = draft.weekly[day];
          const issue = dayIssue(day);
          const errorId = `hours-${day}-error`;
          return (
            <li
              className="grid gap-3 rounded-xl border border-[#142d3214] bg-[#fbfcfb] p-3 min-[640px]:grid-cols-[8rem_minmax(0,1fr)] min-[640px]:items-start"
              data-day={day}
              key={day}
            >
              <div className="flex items-center justify-between gap-2 min-[640px]:block">
                <span className="font-semibold text-[#171d1f]" id={`hours-${day}-label`}>{days(day)}</span>
                {day === "mon" ? (
                  <button
                    className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[#087f78] underline-offset-2 hover:underline min-[640px]:mt-1"
                    onClick={() => update({
                      ...draft,
                      weekly: { ...draft.weekly, ...Object.fromEntries(WEEKDAYS_ONLY.map((other) => [other, structuredClone(draft.weekly.mon)])) },
                    })}
                    type="button"
                  >
                    <Copy aria-hidden="true" size={14} />
                    {t("copyMonday")}
                  </button>
                ) : null}
              </div>
              <div className="grid min-w-0 gap-2">
                <div aria-labelledby={`hours-${day}-label`} className="grid grid-cols-3 gap-1 rounded-full border border-[#142d3214] bg-[#f4f7f6] p-1" role="radiogroup">
                  {(["closed", "intervals", "open24h"] as const).map((kind) => (
                    <label
                      className="flex min-h-9 cursor-pointer items-center justify-center rounded-full px-2 text-center text-xs font-semibold text-[#29464b] has-checked:bg-white has-checked:text-[#09645f] has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-[#087f78]"
                      key={kind}
                    >
                      <input
                        checked={value.kind === kind}
                        className="sr-only"
                        name={`hours-${day}-kind`}
                        onChange={() => setDay(day, kind === "intervals"
                          ? { kind, intervals: value.kind === "intervals" && value.intervals.length > 0 ? value.intervals : [{ start: "09:00", end: "18:00" }] }
                          : { kind })}
                        type="radio"
                        value={kind}
                      />
                      {t(`kinds.${kind}`)}
                    </label>
                  ))}
                </div>
                {value.kind === "intervals" ? (
                  <div className="grid gap-2">
                    {value.intervals.map((interval, index) => (
                      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2" key={index}>
                        <label className="grid gap-1 text-xs font-semibold text-[#567176]">
                          {t("opens")}
                          <input
                            aria-describedby={issue ? errorId : undefined}
                            aria-invalid={issue ? true : undefined}
                            className={`${fieldClassName} min-h-11 px-3`}
                            dir="ltr"
                            onChange={(event) => setDay(day, {
                              kind: "intervals",
                              intervals: value.intervals.map((entry, at) => at === index ? { ...entry, start: event.target.value } : entry),
                            })}
                            required
                            step={300}
                            type="time"
                            value={interval.start}
                          />
                        </label>
                        <label className="grid gap-1 text-xs font-semibold text-[#567176]">
                          {t("closes")}
                          <input
                            aria-describedby={issue ? errorId : undefined}
                            aria-invalid={issue ? true : undefined}
                            className={`${fieldClassName} min-h-11 px-3`}
                            dir="ltr"
                            onChange={(event) => setDay(day, {
                              kind: "intervals",
                              intervals: value.intervals.map((entry, at) => at === index ? { ...entry, end: event.target.value } : entry),
                            })}
                            required
                            step={300}
                            type="time"
                            value={interval.end}
                          />
                        </label>
                        <button
                          aria-label={t("removeInterval", { day: days(day), index: index + 1 })}
                          className="grid size-11 place-items-center rounded-xl text-[#872e2e] hover:bg-[#fff1f1] disabled:opacity-40"
                          disabled={value.intervals.length === 1}
                          onClick={() => setDay(day, { kind: "intervals", intervals: value.intervals.filter((_, at) => at !== index) })}
                          type="button"
                        >
                          <Trash2 aria-hidden="true" size={16} />
                        </button>
                      </div>
                    ))}
                    {value.intervals.length < MAX_INTERVALS_PER_DAY ? (
                      <button
                        className="inline-flex min-h-9 items-center gap-1 justify-self-start text-sm font-semibold text-[#087f78] underline-offset-2 hover:underline"
                        onClick={() => {
                          const last = value.intervals.at(-1);
                          setDay(day, { kind: "intervals", intervals: [...value.intervals, { start: last?.end ?? "14:00", end: "" }] });
                        }}
                        type="button"
                      >
                        <Plus aria-hidden="true" size={15} />
                        {t("addInterval")}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {issue ? (
                  <p className="text-sm font-medium text-[#872e2e]" id={errorId} role="alert">{t(`issues.${issue}`)}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <details className="rounded-xl border border-[#142d3214] p-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#29464b]">{t("noteTitle")}</summary>
        <div className="mt-3">
          <LocalizedFieldsTabs>
            {(locale) => (
              <label className="grid gap-1.5">
                <span className="text-xs text-[#567176]">{t("noteHint", { max: OPENING_HOURS_NOTE_MAX })}</span>
                <textarea
                  className={`${fieldClassName} min-h-20 py-3`}
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  lang={locale}
                  maxLength={OPENING_HOURS_NOTE_MAX}
                  onChange={(event) => update({ ...draft, [noteField[locale]]: event.target.value })}
                  value={draft[noteField[locale]]}
                />
              </label>
            )}
          </LocalizedFieldsTabs>
        </div>
      </details>

      <p className="text-xs text-[#567176]">{t("midnightHint")}</p>
      <SettingsFeedback feedback={action.feedback} />
      <div className="flex flex-wrap justify-end gap-2 border-t border-[#dce6e3] pt-4">
        {hours !== null ? (
          <button className={secondaryButtonClassName} disabled={action.busy} onClick={() => void clear()} type="button">
            {t(place.kind === "listing" ? "clear" : "useDefault")}
          </button>
        ) : null}
        {dirty ? (
          <button
            className={secondaryButtonClassName}
            disabled={action.busy}
            onClick={() => {
              setDraft(toDraft(hours));
              setDirty(false);
              action.clear();
            }}
            type="button"
          >
            {provider("settings.discard")}
          </button>
        ) : null}
        <SettingsActionButton action="save" disabled={!dirty || issues.length > 0} pending={action.busy} type="submit">
          {provider("save")}
        </SettingsActionButton>
      </div>
    </form>
  );
}
