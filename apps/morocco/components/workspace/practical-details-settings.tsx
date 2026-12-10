"use client";

import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Check, CircleAlert, LoaderCircle, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { PracticalDetailsSkeleton } from "@/components/loading/account-skeletons";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import { OpeningHoursSettings } from "@/components/workspace/opening-hours-settings";
import { ProfileImageSettings } from "@/components/workspace/profile-image-settings";
import {
  fieldClassName,
  primaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { countryConfig } from "@/config/country";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ProfileImageTarget } from "@/convex/listingMedia/validators";
import type { ConsultationFee } from "@/convex/providers/practicalValidators";
import { cn } from "@/lib/utils";

type Target =
  | { kind: "professional"; id: Id<"professionals"> }
  | { kind: "company"; id: Id<"companies"> };

const labelClassName = "text-sm font-semibold text-[#29464b]";
const hintClassName = "text-sm leading-6 text-[#567176]";

function draftToFee(minimum: string, maximum: string): ConsultationFee | null {
  if (minimum.trim() === "") return null;
  return {
    minimum: Number(minimum),
    ...(maximum.trim() === "" ? {} : { maximum: Number(maximum) }),
  };
}

function Feedback({ kind, message }: { kind: "success" | "error"; message: string }) {
  const Icon = kind === "error" ? CircleAlert : Check;
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm font-medium",
        kind === "error" ? "bg-[#fff1f1] text-[#872e2e]" : "bg-[#eaf6ef] text-[#126044]",
      )}
      role={kind === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
      {message}
    </p>
  );
}

function mediaTarget(target: Target): ProfileImageTarget {
  return target.kind === "professional"
    ? { kind: "professional", professionalId: target.id }
    : { kind: "company", companyId: target.id };
}

/**
 * The Practical details section: the Profile Image (photo or logo), the
 * registration numbers, the Professional's consultation fee and the Opening
 * Hours (listing default and per location or branch).
 */
export function PracticalDetailsSettings({ target }: { target: Target }) {
  const t = useTranslations("practicalDetails.editor");
  const details = useQuery(api.providers.practical.getPracticalDetails, { target });

  if (details === undefined) return <PracticalDetailsSkeleton />;

  const isProfessional = target.kind === "professional";
  const showRegistration = details.registration.applicable.length > 0;
  return (
    <div className="grid min-w-0 gap-4">
      <ProfileImageSettings target={mediaTarget(target)} />
      {showRegistration || isProfessional ? (
        <DashboardSection
          description={t("description")}
          title={t(isProfessional ? "title" : "companyTitle")}
        >
          {showRegistration ? (
            <RegistrationForm initial={details.registration} target={target} />
          ) : null}
          {target.kind === "professional" ? (
            <FeeForm initialFee={details.consultationFee} professionalId={target.id} />
          ) : null}
        </DashboardSection>
      ) : null}
      <OpeningHoursSettings target={mediaTarget(target)} />
    </div>
  );
}

function FeeForm({
  professionalId,
  initialFee,
}: {
  professionalId: Id<"professionals">;
  initialFee: ConsultationFee | null;
}) {
  const t = useTranslations("practicalDetails.editor");
  const common = useTranslations("practicalDetails");
  const update = useMutation(api.providers.practical.updateProfessionalPracticalDetails);
  const [feeMinimum, setFeeMinimum] = useState(initialFee ? String(initialFee.minimum) : "");
  const [feeMaximum, setFeeMaximum] = useState(
    initialFee?.maximum === undefined ? "" : String(initialFee.maximum),
  );
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save() {
    setStatus("saving");
    try {
      await update({ professionalId, consultationFee: draftToFee(feeMinimum, feeMaximum) });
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
                setStatus("idle");
                setFeeMinimum(event.target.value);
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
                setStatus("idle");
                setFeeMaximum(event.target.value);
              }}
              step={1}
              type="number"
              value={feeMaximum}
            />
          </label>
        </div>
      </fieldset>

      {status === "saved" ? <Feedback kind="success" message={t("saved")} /> : null}
      {status === "error" ? <Feedback kind="error" message={t("saveFailed")} /> : null}
      <div className="flex justify-end border-t border-[#dce6e3] pt-4">
        <button
          className={cn(primaryButtonClassName, "active:scale-[0.96]")}
          disabled={status === "saving"}
          type="submit"
        >
          {status === "saving" ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
          ) : null}
          {status === "saving" ? t("saving") : t("save")}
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
  if (error instanceof ConvexError && typeof error.data === "object" && error.data) {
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
  const updateProfessional = useMutation(
    api.providers.practical.updateProfessionalRegistration,
  );
  const updateCompany = useMutation(api.providers.practical.updateCompanyRegistration);
  const isProfessional = target.kind === "professional";
  const fields = (
    [
      { key: "inpe", hint: "inpeHint", inputMode: "numeric", maxLength: 16 },
      { key: "ordreNumber", hint: "ordreHint", inputMode: "text", maxLength: 30 },
      { key: "ice", hint: "iceHint", inputMode: "numeric", maxLength: 19 },
      { key: "rcNumber", hint: "rcHint", inputMode: "text", maxLength: 60 },
    ] as const
  ).filter(({ key }) => initial.applicable.includes(key));
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map(({ key }) => [key, initial[key] ?? ""])),
  );
  const [status, setStatus] = useState<
    "idle" | "saving" | "saved" | "invalid" | "taken" | "failed"
  >("idle");

  async function save() {
    setStatus("saving");
    const value = (key: string) => (values[key]?.trim() ? values[key] : null);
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
      <fieldset className="grid min-w-0 gap-4" disabled={status === "saving" || initial.locked}>
        <legend className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.05rem] font-semibold text-[#171d1f]">
          {t("title")}
        </legend>
        <p className={hintClassName}>
          {t(isProfessional ? "description" : "companyDescription")}
        </p>
        {initial.locked ? (
          <p className="flex items-start gap-2 rounded-lg bg-[#eefaf7] px-3 py-2.5 text-sm font-medium text-[#0b4f4b]">
            <Lock aria-hidden="true" className="mt-0.5 shrink-0" size={16} strokeWidth={2} />
            {t("locked")}
          </p>
        ) : null}
        <div className="grid gap-4 min-[640px]:grid-cols-2">
          {fields.map(({ key, hint, inputMode, maxLength }) => (
            <label className="grid content-start gap-1.5" key={key}>
              <span className={labelClassName}>{t(key)}</span>
              <input
                autoComplete="off"
                className={cn(fieldClassName, "tabular-nums disabled:opacity-70")}
                dir="ltr"
                inputMode={inputMode}
                maxLength={maxLength}
                onChange={(event) => {
                  setStatus("idle");
                  setValues((current) => ({ ...current, [key]: event.target.value }));
                }}
                spellCheck={false}
                value={values[key] ?? ""}
              />
              <span className="text-xs leading-5 text-[#6b8185]">{t(hint)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {status === "saved" ? <Feedback kind="success" message={t("saved")} /> : null}
      {status === "invalid" || status === "taken" || status === "failed" ? (
        <Feedback kind="error" message={t(status)} />
      ) : null}
      {initial.locked ? null : (
        <div className="flex justify-end">
          <button
            className={cn(primaryButtonClassName, "active:scale-[0.96]")}
            disabled={status === "saving"}
            type="submit"
          >
            {status === "saving" ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
            ) : null}
            {t("save")}
          </button>
        </div>
      )}
    </form>
  );
}
