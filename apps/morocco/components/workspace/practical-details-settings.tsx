"use client";

import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import {
  Check,
  CircleAlert,
  IdCard,
  ImageUp,
  LoaderCircle,
  Lock,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, useId, useMemo, useRef, useState } from "react";

import { PracticalDetailsSkeleton } from "@/components/loading/account-skeletons";
import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  ALLOWED_PROFILE_IMAGE_TYPES,
  MAXIMUM_PROFILE_IMAGE_BYTES,
  WEEKDAYS,
  type ConsultationFee,
  type OpeningHours,
  type Weekday,
} from "@/convex/providers/practicalValidators";
import { providerEditorHref } from "@/domain/account-navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Target =
  | { kind: "professional"; id: Id<"professionals"> }
  | { kind: "company"; id: Id<"companies"> };

type Range = { opens: string; closes: string };
type DayDraft = { open: boolean; ranges: Range[] };
type HoursDraft = Record<Weekday, DayDraft>;

const DEFAULT_RANGE: Range = { opens: "09:00", closes: "18:00" };
const labelClassName = "text-sm font-semibold text-[#29464b]";
const hintClassName = "text-sm leading-6 text-[#567176]";

function hoursToDraft(hours: OpeningHours | null): HoursDraft {
  const byDay = new Map(hours?.days.map((entry) => [entry.day, entry.ranges]));
  return Object.fromEntries(
    WEEKDAYS.map((day) => {
      const ranges = byDay.get(day) ?? [];
      return [
        day,
        ranges.length > 0
          ? { open: true, ranges }
          : { open: false, ranges: [DEFAULT_RANGE] },
      ];
    }),
  ) as HoursDraft;
}

function draftToHours(draft: HoursDraft): OpeningHours | null {
  const days = WEEKDAYS.flatMap((day) =>
    draft[day].open ? [{ day, ranges: draft[day].ranges }] : [],
  );
  return days.length > 0 ? { days } : null;
}

function sameHours(a: OpeningHours | null, b: OpeningHours | null): boolean {
  const aDays = a?.days ?? [];
  const bDays = b?.days ?? [];
  if (aDays.length !== bDays.length) return false;
  return aDays.every((entry, idx) => {
    const other = bDays[idx];
    if (
      !other ||
      entry.day !== other.day ||
      entry.ranges.length !== other.ranges.length
    ) {
      return false;
    }
    return entry.ranges.every(
      (range, rIdx) =>
        range.opens === other.ranges[rIdx]?.opens &&
        range.closes === other.ranges[rIdx]?.closes,
    );
  });
}

function draftToFee(minimum: string, maximum: string): ConsultationFee | null {
  if (minimum.trim() === "") return null;
  return {
    minimum: Number(minimum),
    ...(maximum.trim() === "" ? {} : { maximum: Number(maximum) }),
  };
}

function Feedback({
  kind,
  message,
}: {
  kind: "success" | "error";
  message: string;
}) {
  const Icon = kind === "error" ? CircleAlert : Check;
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm font-medium",
        kind === "error"
          ? "bg-[#fff1f1] text-[#872e2e]"
          : "bg-[#eaf6ef] text-[#126044]",
      )}
      role={kind === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
      {message}
    </p>
  );
}

export function PracticalDetailsSettings({
  target,
  name,
  slug,
  professionSectionHref,
}: {
  target: Target;
  name: string;
  slug: string;
  professionSectionHref?: ComponentProps<typeof Link>["href"];
}) {
  const t = useTranslations("practicalDetails.editor");
  const registrationT = useTranslations("practicalDetails.registration");
  const details = useQuery(api.providers.practical.getPracticalDetails, {
    target,
  });

  if (details === undefined) return <PracticalDetailsSkeleton />;

  const isProfessional = target.kind === "professional";
  const professionHref =
    professionSectionHref ?? providerEditorHref("professional", slug, "profession");

  return (
    <DashboardSection
      description={t("description")}
      title={t(isProfessional ? "title" : "companyTitle")}
    >
      <ProfileImageField
        imageUrl={details.imageUrl}
        name={name}
        slug={slug}
        target={target}
      />
      {details.registration.applicable.length > 0 ? (
        <RegistrationForm initial={details.registration} target={target} />
      ) : isProfessional ? (
        <div className="grid gap-3 border-t border-[#dce6e3] pt-5">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-4">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eaf4f1] text-[#09645f]">
                <IdCard aria-hidden="true" size={18} strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#142d32]">
                  {registrationT("requiresRegulatedProfessionTitle")}
                </h3>
                <p className="mt-1 text-sm leading-6 text-[#567176]">
                  {registrationT("requiresRegulatedProfessionHint")}
                </p>
              </div>
            </div>
            <Link
              className={`${secondaryButtonClassName} shrink-0`}
              href={professionHref}
            >
              {registrationT("goToProfessionSection")}
            </Link>
          </div>
        </div>
      ) : null}
      <HoursAndFeeForm
        initialFee={details.consultationFee}
        initialHours={details.openingHours}
        target={target}
      />
    </DashboardSection>
  );
}

function ProfileImageField({
  target,
  imageUrl,
  name,
  slug,
}: {
  target: Target;
  imageUrl: string | null;
  name: string;
  slug: string;
}) {
  const t = useTranslations("practicalDetails.editor");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const generateUploadUrl = useMutation(
    api.providers.practical.generateProfileImageUploadUrl,
  );
  const setProfileImage = useMutation(api.providers.practical.setProfileImage);
  const removeProfileImage = useMutation(
    api.providers.practical.removeProfileImage,
  );
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isPerson = target.kind === "professional";

  async function upload(file: File) {
    setError(null);
    if (
      !(ALLOWED_PROFILE_IMAGE_TYPES as readonly string[]).includes(file.type)
    ) {
      setError(t("imageWrongType"));
      return;
    }
    if (file.size > MAXIMUM_PROFILE_IMAGE_BYTES) {
      setError(t("imageTooLarge"));
      return;
    }
    setBusy("upload");
    try {
      const uploadUrl = await generateUploadUrl({ target });
      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!response.ok) throw new Error("Upload failed");
      const { storageId } = (await response.json()) as {
        storageId: Id<"_storage">;
      };
      const result = await setProfileImage({
        target,
        storageId,
        contentType: file.type,
      });
      if (result === "rejected") setError(t("imageWrongType"));
    } catch {
      setError(t("imageFailed"));
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function remove() {
    setError(null);
    setBusy("remove");
    try {
      await removeProfileImage({ target });
    } catch {
      setError(t("imageFailed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-3">
      <span className={labelClassName}>{t(isPerson ? "photo" : "logo")}</span>
      <div className="flex flex-wrap items-center gap-4">
        <ProviderMonogram
          imageUrl={imageUrl}
          name={name}
          seed={slug}
          shape={isPerson ? "person" : "organization"}
          size="lg"
        />
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            <input
              accept={ALLOWED_PROFILE_IMAGE_TYPES.join(",")}
              className="sr-only"
              disabled={busy !== null}
              id={inputId}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
              }}
              ref={inputRef}
              type="file"
            />
            <label
              className={cn(
                secondaryButtonClassName,
                "cursor-pointer active:scale-[0.96]",
                busy !== null && "pointer-events-none opacity-60",
              )}
              htmlFor={inputId}
            >
              {busy === "upload" ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="animate-spin"
                  size={16}
                />
              ) : (
                <ImageUp aria-hidden="true" size={16} strokeWidth={2} />
              )}
              {busy === "upload"
                ? t("uploading")
                : t(imageUrl ? "replace" : "upload")}
            </label>
            {imageUrl ? (
              <button
                className={cn(
                  secondaryButtonClassName,
                  "active:scale-[0.96]",
                )}
                disabled={busy !== null}
                onClick={() => void remove()}
                type="button"
              >
                {busy === "remove" ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="animate-spin"
                    size={16}
                  />
                ) : (
                  <Trash2 aria-hidden="true" size={16} strokeWidth={2} />
                )}
                {t("remove")}
              </button>
            ) : null}
          </div>
          <p className={hintClassName}>{t("imageHint")}</p>
        </div>
      </div>
      {error ? <Feedback kind="error" message={error} /> : null}
    </div>
  );
}

function HoursAndFeeForm({
  target,
  initialHours,
  initialFee,
}: {
  target: Target;
  initialHours: OpeningHours | null;
  initialFee: ConsultationFee | null;
}) {
  const t = useTranslations("practicalDetails.editor");
  const days = useTranslations("practicalDetails.days");
  const common = useTranslations("practicalDetails");
  const providerT = useTranslations("provider");
  const updateProfessional = useMutation(
    api.providers.practical.updateProfessionalPracticalDetails,
  );
  const updateCompany = useMutation(
    api.providers.practical.updateCompanyPracticalDetails,
  );

  // Server baseline: null local drafts automatically live-sync when clean.
  const serverHours = useMemo(() => hoursToDraft(initialHours), [initialHours]);
  const serverNormalizedHours = useMemo(
    () => draftToHours(serverHours),
    [serverHours],
  );
  const serverFeeMinimum = initialFee ? String(initialFee.minimum) : "";
  const serverFeeMaximum =
    initialFee?.maximum === undefined ? "" : String(initialFee.maximum);

  const [hoursDraft, setHoursDraft] = useState<HoursDraft | null>(null);
  const [feeMinDraft, setFeeMinDraft] = useState<string | null>(null);
  const [feeMaxDraft, setFeeMaxDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const isProfessional = target.kind === "professional";

  const hours = hoursDraft ?? serverHours;
  const feeMinimum = feeMinDraft ?? serverFeeMinimum;
  const feeMaximum = feeMaxDraft ?? serverFeeMaximum;

  const hoursDirty = !sameHours(draftToHours(hours), serverNormalizedHours);
  const normalizedFeeMin = feeMinimum.trim();
  const normalizedFeeMax = normalizedFeeMin === "" ? "" : feeMaximum.trim();
  const feeDirty =
    isProfessional &&
    (normalizedFeeMin !== serverFeeMinimum ||
      normalizedFeeMax !== serverFeeMaximum);
  const dirty = hoursDirty || feeDirty;

  function applyHours(next: HoursDraft) {
    setStatus("idle");
    setHoursDraft(
      sameHours(draftToHours(next), serverNormalizedHours) ? null : next,
    );
  }

  function updateDay(day: Weekday, next: Partial<DayDraft>) {
    applyHours({ ...hours, [day]: { ...hours[day], ...next } });
  }

  function updateRange(day: Weekday, index: number, next: Partial<Range>) {
    updateDay(day, {
      ranges: hours[day].ranges.map((range, position) =>
        position === index ? { ...range, ...next } : range,
      ),
    });
  }

  function discard() {
    setHoursDraft(null);
    setFeeMinDraft(null);
    setFeeMaxDraft(null);
    setStatus("idle");
  }

  async function save() {
    if (!dirty || status === "saving") return;
    setStatus("saving");
    try {
      const openingHours = draftToHours(hours);
      if (target.kind === "professional") {
        await updateProfessional({
          professionalId: target.id,
          openingHours,
          consultationFee: draftToFee(feeMinimum, feeMaximum),
        });
      } else {
        await updateCompany({ companyId: target.id, openingHours });
      }
      setHoursDraft(null);
      setFeeMinDraft(null);
      setFeeMaxDraft(null);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  return (
    <form
      aria-busy={status === "saving"}
      className="grid gap-6 border-t border-[#dce6e3] pt-5"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <fieldset className="grid min-w-0 gap-3" disabled={status === "saving"}>
        <legend className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.05rem] font-semibold text-[#171d1f]">
          {common("openingHours")}
        </legend>
        <p className={hintClassName}>{t("hoursHint")}</p>
        <ul className="m-0 grid list-none gap-2 p-0">
          {WEEKDAYS.map((day) => {
            const draft = hours[day];
            return (
              <li
                className="grid gap-3 rounded-xl bg-[#f7faf9] p-3 min-[720px]:grid-cols-[10rem_minmax(0,1fr)] min-[720px]:items-start"
                key={day}
              >
                <label className="flex min-h-11 items-center gap-3 text-[0.95rem] font-semibold text-[#142d32]">
                  <input
                    checked={draft.open}
                    className="size-5 accent-[#087f78]"
                    onChange={(event) =>
                      updateDay(day, { open: event.target.checked })
                    }
                    type="checkbox"
                  />
                  {days(day)}
                </label>
                {draft.open ? (
                  <div className="grid gap-2">
                    {draft.ranges.map((range, index) => (
                      <div
                        className="flex flex-wrap items-center gap-2"
                        key={index}
                      >
                        <label
                          className="sr-only"
                          htmlFor={`${day}-${index}-opens`}
                        >
                          {`${days(day)} ${t("opens")}`}
                        </label>
                        <input
                          className={cn(
                            fieldClassName,
                            "min-h-11 w-[8.5rem] tabular-nums",
                          )}
                          id={`${day}-${index}-opens`}
                          onChange={(event) =>
                            updateRange(day, index, {
                              opens: event.target.value,
                            })
                          }
                          required
                          step={300}
                          type="time"
                          value={range.opens}
                        />
                        <span aria-hidden="true" className="text-[#6b8185]">
                          –
                        </span>
                        <label
                          className="sr-only"
                          htmlFor={`${day}-${index}-closes`}
                        >
                          {`${days(day)} ${t("closes")}`}
                        </label>
                        <input
                          className={cn(
                            fieldClassName,
                            "min-h-11 w-[8.5rem] tabular-nums",
                          )}
                          id={`${day}-${index}-closes`}
                          onChange={(event) =>
                            updateRange(day, index, {
                              closes: event.target.value,
                            })
                          }
                          required
                          step={300}
                          type="time"
                          value={range.closes}
                        />
                        {index > 0 ? (
                          <button
                            aria-label={t("removeBreak")}
                            className="grid size-11 place-items-center rounded-full text-[#567176] transition-colors hover:bg-white hover:text-[#7a1f1f]"
                            onClick={() =>
                              updateDay(day, {
                                ranges: draft.ranges.slice(0, 1),
                              })
                            }
                            type="button"
                          >
                            <X aria-hidden="true" size={18} strokeWidth={2} />
                          </button>
                        ) : null}
                      </div>
                    ))}
                    {draft.ranges.length < 2 ? (
                      <button
                        className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-[#087f78] transition-colors hover:bg-white"
                        onClick={() =>
                          updateDay(day, {
                            ranges: [
                              ...draft.ranges,
                              { opens: "15:00", closes: "19:00" },
                            ],
                          })
                        }
                        type="button"
                      >
                        <Plus aria-hidden="true" size={16} strokeWidth={2} />
                        {t("addBreak")}
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <p className="m-0 flex min-h-11 items-center text-sm text-[#8a9b9e]">
                    {common("closed")}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <button
          className={cn(secondaryButtonClassName, "w-fit active:scale-[0.96]")}
          onClick={() => {
            const monday = hours.monday;
            const next = { ...hours };
            for (const day of [
              "tuesday",
              "wednesday",
              "thursday",
              "friday",
            ] as const) {
              next[day] = {
                open: monday.open,
                ranges: monday.ranges.map((r) => ({ ...r })),
              };
            }
            applyHours(next);
          }}
          type="button"
        >
          {t("copyToWeekdays")}
        </button>
      </fieldset>

      {isProfessional ? (
        <fieldset className="grid min-w-0 gap-3" disabled={status === "saving"}>
          <legend className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.05rem] font-semibold text-[#171d1f]">
            {common("consultationFee")}
          </legend>
          <p className={hintClassName}>
            {t("feeHint", { currency: countryConfig.currency })}
          </p>
          <div className="grid gap-3 min-[560px]:grid-cols-2">
            <label className="grid gap-1.5">
              <span className={labelClassName}>{t("feeMinimum")}</span>
              <input
                className={cn(fieldClassName, "tabular-nums")}
                inputMode="numeric"
                min={1}
                onChange={(event) => {
                  const next = event.target.value;
                  setStatus("idle");
                  setFeeMinDraft(next === serverFeeMinimum ? null : next);
                }}
                step={1}
                type="number"
                value={feeMinimum}
              />
            </label>
            <label className="grid gap-1.5">
              <span className={labelClassName}>{t("feeMaximum")}</span>
              <input
                className={cn(fieldClassName, "tabular-nums")}
                disabled={feeMinimum.trim() === ""}
                inputMode="numeric"
                min={feeMinimum || 1}
                onChange={(event) => {
                  const next = event.target.value;
                  setStatus("idle");
                  setFeeMaxDraft(next === serverFeeMaximum ? null : next);
                }}
                step={1}
                type="number"
                value={feeMaximum}
              />
            </label>
          </div>
        </fieldset>
      ) : null}

      {status === "saved" ? (
        <Feedback kind="success" message={t("saved")} />
      ) : null}
      {status === "error" ? (
        <Feedback kind="error" message={t("saveFailed")} />
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#dce6e3] pt-4">
        {dirty ? (
          <span
            className="me-auto inline-flex items-center gap-1.5 rounded-full border border-[#e7c98f] bg-[#fff8ea] px-3 py-1 text-xs font-semibold text-[#6d4510]"
            role="status"
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[#b07a1c]"
            />
            {providerT("settings.unsavedChanges")}
          </span>
        ) : null}
        {dirty ? (
          <button
            className={secondaryButtonClassName}
            disabled={status === "saving"}
            onClick={discard}
            type="button"
          >
            {providerT("settings.discard")}
          </button>
        ) : null}
        <button
          className={cn(primaryButtonClassName, "active:scale-[0.96]")}
          disabled={status === "saving" || !dirty}
          type="submit"
        >
          {status === "saving" ? (
            <LoaderCircle
              aria-hidden="true"
              className="animate-spin"
              size={16}
            />
          ) : null}
          {status === "saving"
            ? t("saving")
            : t(isProfessional ? "save" : "saveCompany")}
        </button>
      </div>
    </form>
  );
}

type Registration = {
  inpe: string | null;
  ordreNumber: string | null;
  ice: string | null;
  rcNumber: string | null;
  locked: boolean;
  applicable: readonly ("inpe" | "ordreNumber" | "ice" | "rcNumber")[];
};

function errorCode(error: unknown): string | undefined {
  if (
    error instanceof ConvexError &&
    typeof error.data === "object" &&
    error.data
  ) {
    const code = (error.data as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function RegistrationForm({
  target,
  initial,
}: {
  target: Target;
  initial: Registration;
}) {
  const t = useTranslations("practicalDetails.registration");
  const providerT = useTranslations("provider");
  const updateProfessional = useMutation(
    api.providers.practical.updateProfessionalRegistration,
  );
  const updateCompany = useMutation(
    api.providers.practical.updateCompanyRegistration,
  );
  const isProfessional = target.kind === "professional";
  const fields = (
    [
      { key: "inpe", hint: "inpeHint", inputMode: "numeric", maxLength: 16 },
      {
        key: "ordreNumber",
        hint: "ordreHint",
        inputMode: "text",
        maxLength: 30,
      },
      { key: "ice", hint: "iceHint", inputMode: "numeric", maxLength: 19 },
      { key: "rcNumber", hint: "rcHint", inputMode: "text", maxLength: 60 },
    ] as const
  ).filter(({ key }) => initial.applicable.includes(key));

  // Unmodified keys stay omitted so remote updates live-sync safely when clean.
  const [draftValues, setDraftValues] = useState<
    Partial<Record<string, string>>
  >({});
  const [status, setStatus] = useState<
    "idle" | "saving" | "saved" | "invalid" | "taken" | "failed"
  >("idle");

  function valueFor(key: (typeof fields)[number]["key"]) {
    return draftValues[key] ?? initial[key] ?? "";
  }

  const dirty = fields.some(
    ({ key }) => valueFor(key).trim() !== (initial[key] ?? "").trim(),
  );

  function discard() {
    setDraftValues({});
    setStatus("idle");
  }

  async function save() {
    if (!dirty || status === "saving" || initial.locked) return;
    setStatus("saving");
    const value = (key: "inpe" | "ordreNumber" | "ice" | "rcNumber") => {
      const current = draftValues[key] ?? initial[key] ?? "";
      return current.trim() ? current : null;
    };
    try {
      if (target.kind === "professional") {
        await updateProfessional({
          professionalId: target.id,
          inpe: value("inpe"),
          ordreNumber: value("ordreNumber"),
        });
      } else {
        await updateCompany({
          companyId: target.id,
          ice: value("ice"),
          rcNumber: value("rcNumber"),
        });
      }
      setDraftValues({});
      setStatus("saved");
    } catch (error) {
      const code = errorCode(error);
      setStatus(
        code === "INVALID_REGISTRATION_NUMBER"
          ? "invalid"
          : code === "REGISTRATION_NUMBER_TAKEN"
            ? "taken"
            : "failed",
      );
    }
  }

  return (
    <form
      aria-busy={status === "saving"}
      className="grid gap-4 border-t border-[#dce6e3] pt-5"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <fieldset
        className="grid min-w-0 gap-4"
        disabled={status === "saving" || initial.locked}
      >
        <legend className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.05rem] font-semibold text-[#171d1f]">
          {t("title")}
        </legend>
        <p className={hintClassName}>
          {t(isProfessional ? "description" : "companyDescription")}
        </p>
        {initial.locked ? (
          <p className="flex items-start gap-2 rounded-lg bg-[#eefaf7] px-3 py-2.5 text-sm font-medium text-[#0b4f4b]">
            <Lock
              aria-hidden="true"
              className="mt-0.5 shrink-0"
              size={16}
              strokeWidth={2}
            />
            {t("locked")}
          </p>
        ) : null}
        <div className="grid gap-4 min-[640px]:grid-cols-2">
          {fields.map(({ key, hint, inputMode, maxLength }) => (
            <label className="grid content-start gap-1.5" key={key}>
              <span className={labelClassName}>{t(key)}</span>
              <input
                autoComplete="off"
                className={cn(
                  fieldClassName,
                  "tabular-nums disabled:opacity-70",
                )}
                dir="ltr"
                inputMode={inputMode}
                maxLength={maxLength}
                onChange={(event) => {
                  const nextVal = event.target.value;
                  const serverVal = initial[key] ?? "";
                  setStatus("idle");
                  setDraftValues((current) => {
                    if (nextVal === serverVal) {
                      const next = { ...current };
                      delete next[key];
                      return next;
                    }
                    return { ...current, [key]: nextVal };
                  });
                }}
                spellCheck={false}
                value={valueFor(key)}
              />
              <span className="text-xs leading-5 text-[#6b8185]">
                {t(hint)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {status === "saved" ? (
        <Feedback kind="success" message={t("saved")} />
      ) : null}
      {status === "invalid" || status === "taken" || status === "failed" ? (
        <Feedback kind="error" message={t(status)} />
      ) : null}
      {initial.locked ? null : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {dirty ? (
            <span
              className="me-auto inline-flex items-center gap-1.5 rounded-full border border-[#e7c98f] bg-[#fff8ea] px-3 py-1 text-xs font-semibold text-[#6d4510]"
              role="status"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[#b07a1c]"
              />
              {providerT("settings.unsavedChanges")}
            </span>
          ) : null}
          {dirty ? (
            <button
              className={secondaryButtonClassName}
              disabled={status === "saving"}
              onClick={discard}
              type="button"
            >
              {providerT("settings.discard")}
            </button>
          ) : null}
          <button
            className={cn(primaryButtonClassName, "active:scale-[0.96]")}
            disabled={status === "saving" || !dirty}
            type="submit"
          >
            {status === "saving" ? (
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin"
                size={16}
              />
            ) : null}
            {t("save")}
          </button>
        </div>
      )}
    </form>
  );
}
