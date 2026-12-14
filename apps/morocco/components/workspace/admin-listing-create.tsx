"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";

import { catalogLabel } from "@/components/workspace/catalog-label";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { suggestProviderSlug } from "@/domain/provider-slug";
import { isSupportedLocale } from "@/i18n/locales";
import { Link, useRouter } from "@/i18n/navigation";
import { getConvexErrorSuggestion, providerErrorMessageKey } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

const SPECIALTY_OPTIONS = 100;

/**
 * Lets an administrator with `professionals.manage` or `companies.manage`
 * create an unclaimed draft listing, then opens its administration page.
 */
export function AdminListingCreate({ type }: Readonly<{ type: "professional" | "company" }>) {
  const t = useTranslations("adminListingManagement.create");
  const [open, setOpen] = useState(false);

  return (
    <section className="grid gap-3">
      {!open ? (
        <div className="flex flex-wrap gap-3">
          <button className={primaryButtonClassName} onClick={() => setOpen(true)} type="button">
            {t(type === "company" ? "openCompany" : "openProfessional")}
          </button>
          <Link className={secondaryButtonClassName} href={{ pathname: pathnames.workspaceAdminImport, query: { type } }}>
            {t("importCsv")}
          </Link>
        </div>
      ) : (
        <CreateForm onCancel={() => setOpen(false)} type={type} />
      )}
    </section>
  );
}

function CreateForm({ type, onCancel }: Readonly<{ type: "professional" | "company"; onCancel: () => void }>) {
  const t = useTranslations("adminListingManagement.create");
  const providerT = useTranslations("provider");
  const rawLocale = useLocale();
  const locale = isSupportedLocale(rawLocale) ? rawLocale : "fr";
  const router = useRouter();
  const ids = { name: useId(), slug: useId(), profession: useId(), specialty: useId(), category: useId(), hint: useId() };
  const [displayName, setDisplayName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [professionId, setProfessionId] = useState<Id<"professions"> | "">("");
  const [specialtyId, setSpecialtyId] = useState<Id<"specialties"> | "">("");
  const [categoryId, setCategoryId] = useState<Id<"companyCategories"> | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const professions = useQuery(api.taxonomies.queries.listActiveProfessions, type === "professional" ? {} : "skip");
  const specialties = usePaginatedQuery(
    api.taxonomies.queries.listSpecialtiesForProfession,
    type === "professional" && professionId ? { professionId } : "skip",
    { initialNumItems: SPECIALTY_OPTIONS },
  );
  const categories = useQuery(api.taxonomies.queries.listActiveCompanyCategories, type === "company" ? {} : "skip");
  const createProfessional = useMutation(api.professionals.mutations.createProfessional);
  const createCompany = useMutation(api.companies.mutations.createCompany);
  const slugValue = slugTouched ? slug : suggestProviderSlug(displayName);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (type === "professional") {
        await createProfessional({
          displayName: displayName.trim(),
          slug: slugValue,
          ...(professionId ? { primaryProfessionId: professionId } : {}),
          ...(professionId && specialtyId ? { primarySpecialtyId: specialtyId } : {}),
        });
        router.push(pathnames.workspaceAdminProfessionalDetail(slugValue));
      } else {
        await createCompany({
          displayName: displayName.trim(),
          slug: slugValue,
          ...(categoryId ? { primaryCompanyCategoryId: categoryId } : {}),
        });
        router.push(`${pathnames.workspaceAdminCompanyDetail(slugValue)}?view=published`);
      }
    } catch (caught) {
      const suggestion = getConvexErrorSuggestion(caught);
      setError(`${providerT(providerErrorMessageKey(caught))}${suggestion ? ` ${providerT("slugSuggestion", { slug: suggestion })}` : ""}`);
      setBusy(false);
    }
  }

  return (
    <form
      aria-labelledby={`${ids.name}-title`}
      className="grid min-w-0 gap-4 rounded-2xl border border-[#dce6e3] bg-white p-4 sm:p-5"
      onSubmit={submit}
    >
      <div>
        <h2 className="text-lg font-semibold text-[#172e32]" id={`${ids.name}-title`}>
          {t(type === "company" ? "titleCompany" : "titleProfessional")}
        </h2>
        <p className="mt-1 text-sm leading-6 text-[#50676b]">{t("description")}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={ids.name}>
          {t("name")}
          <input
            autoComplete="off"
            className={fieldClassName}
            id={ids.name}
            maxLength={160}
            onChange={(event) => setDisplayName(event.currentTarget.value)}
            required
            value={displayName}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={ids.slug}>
          {t("slug")}
          <input
            aria-describedby={ids.hint}
            className={fieldClassName}
            dir="ltr"
            id={ids.slug}
            maxLength={120}
            onChange={(event) => {
              setSlugTouched(true);
              setSlug(event.currentTarget.value);
            }}
            required
            value={slugValue}
          />
          <span className="text-xs font-normal text-[#50676b]" id={ids.hint}>{t("slugHint")}</span>
        </label>
        {type === "professional" ? (
          <>
            <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={ids.profession}>
              {t("profession")}
              <select
                className={fieldClassName}
                disabled={professions === undefined}
                id={ids.profession}
                onChange={(event) => {
                  setProfessionId(event.currentTarget.value as Id<"professions"> | "");
                  setSpecialtyId("");
                }}
                value={professionId}
              >
                <option value="">{t("none")}</option>
                {professions?.map((profession) => (
                  <option key={profession._id} value={profession._id}>{catalogLabel(profession, locale)}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={ids.specialty}>
              {t("specialty")}
              <select
                className={fieldClassName}
                disabled={!professionId || specialties.results.length === 0}
                id={ids.specialty}
                onChange={(event) => setSpecialtyId(event.currentTarget.value as Id<"specialties"> | "")}
                value={specialtyId}
              >
                <option value="">{t("none")}</option>
                {specialties.results.map((specialty) => (
                  <option key={specialty._id} value={specialty._id}>{catalogLabel(specialty, locale)}</option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <label className="grid gap-1.5 text-sm font-semibold text-[#345459]" htmlFor={ids.category}>
            {t("category")}
            <select
              className={fieldClassName}
              disabled={categories === undefined}
              id={ids.category}
              onChange={(event) => setCategoryId(event.currentTarget.value as Id<"companyCategories"> | "")}
              value={categoryId}
            >
              <option value="">{t("none")}</option>
              {categories?.map((category) => (
                <option key={category._id} value={category._id}>{catalogLabel(category, locale)}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && <p className="rounded-xl bg-[#fff5f5] px-4 py-3 text-sm font-semibold text-[#9b2c2c]" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={primaryButtonClassName} disabled={busy || !displayName.trim() || !slugValue} type="submit">
          {busy ? t("creating") : t("submit")}
        </button>
        <button className={secondaryButtonClassName} disabled={busy} onClick={onCancel} type="button">{t("cancel")}</button>
      </div>
    </form>
  );
}
