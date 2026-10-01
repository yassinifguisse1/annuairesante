"use client";

import { useMutation, useQuery } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";

import { RequireAuth } from "@/components/workspace/require-auth";
import { SelectField } from "@/components/ui/select";
import { cardClassName, primaryButtonClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { isSupportedLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

const fieldClassName = "min-h-12 w-full min-w-0 rounded-xl border border-[#142d3220] bg-[#fcfcfa] px-4 text-base text-[#142d32] outline-none focus:border-[#087f78] focus:ring-3 focus:ring-[#087f7820]";

export function AccountSettings() {
  return <RequireAuth><AccountSettingsContent /></RequireAuth>;
}

function AccountSettingsContent() {
  const t = useTranslations("account");
  const auth = useTranslations("auth");
  const currentUser = useQuery(api.users.queries.getCurrentUser, {});
  const updatePreferences = useMutation(api.users.mutations.updateMyPreferences);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saving = useRef(false);
  const id = useId();

  if (!currentUser) {
    return <p role="status">{auth("provisioning")}</p>;
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const preferredLocale = String(data.get("preferredLocale"));
    if (!isSupportedLocale(preferredLocale)) {
      setStatus("error");
      return;
    }
    saving.current = true;
    setStatus("saving");
    try {
      const updated = await updatePreferences({
        displayName: String(data.get("displayName")),
        preferredLocale,
      });
      const nameInput = form.elements.namedItem("displayName");
      if (nameInput instanceof HTMLInputElement) nameInput.value = updated.displayName;
      setStatus("saved");
    } catch {
      setStatus("error");
    } finally {
      saving.current = false;
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-[40rem] gap-6">
      <header>
        <p className="text-xs font-bold tracking-wider text-[#087f78] uppercase">{t("eyebrow")}</p>
        <h1 className="mt-2 text-3xl font-medium tracking-tight text-[#171d1f]">{t("title")}</h1>
      </header>
      <section className={cardClassName} aria-labelledby={`${id}-preferences`}>
        <div className="mb-6 min-w-0 rounded-2xl bg-[#f4fbf9] p-4">
          <p className="break-words text-lg font-semibold text-[#171d1f]">{currentUser.displayName}</p>
          <p className="mt-1 break-all text-sm text-[#567176]" dir="auto">{currentUser.email}</p>
        </div>
        <h2 id={`${id}-preferences`} className="text-xl font-medium text-[#171d1f]">{t("preferences")}</h2>
        <form
          className="mt-5 grid gap-4"
          onSubmit={handleSave}
          onChange={() => { if (!saving.current) setStatus("idle"); }}
          aria-busy={status === "saving"}
        >
          <fieldset className="m-0 grid min-w-0 gap-4 border-0 p-0" disabled={status === "saving"}>
            <div className="grid gap-2">
              <label className="text-sm font-semibold text-[#29464b]" htmlFor={`${id}-name`}>{auth("displayName")}</label>
              <input className={fieldClassName} id={`${id}-name`} name="displayName" autoComplete="name" defaultValue={currentUser.displayName} minLength={1} maxLength={100} required />
            </div>
            <div className="grid gap-2">
              <label className="text-sm font-semibold text-[#29464b]" htmlFor={`${id}-locale`}>{auth("preferredLocale")}</label>
              <SelectField
                className={fieldClassName}
                defaultValue={currentUser.preferredLocale}
                id={`${id}-locale`}
                name="preferredLocale"
                options={[
                  { value: "fr", label: auth("localeFr") },
                  { value: "ar", label: auth("localeAr") },
                  { value: "en", label: auth("localeEn") },
                ]}
              />
              <p className="text-sm leading-6 text-[#567176]">{t("languageHint")}</p>
            </div>
            <button className={`${primaryButtonClassName} mt-2 w-full`} type="submit">
              {status === "saving" ? <LoaderCircle aria-hidden="true" size={18} className="animate-spin motion-reduce:animate-none" /> : null}
              {status === "saving" ? auth("submitting") : auth("savePreferences")}
            </button>
          </fieldset>
          {status === "error" ? <p role="alert" className="text-sm font-semibold text-[#9b2c2c]">{auth("preferencesError")}</p> : null}
          <p role="status" aria-live="polite" className="text-sm font-semibold text-[#09645f]">{status === "saved" ? auth("preferencesSaved") : ""}</p>
        </form>
      </section>
      <Link className={secondaryButtonClassName} href={pathnames.workspaceHome}>{t("backToWorkspace")}</Link>
    </div>
  );
}
