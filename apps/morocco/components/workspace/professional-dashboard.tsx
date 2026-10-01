"use client";

import { useMutation, useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { SelectField } from "@/components/ui/select";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import { ProfessionalVerificationPanel } from "@/components/workspace/verification-panel";
import { ContactMethodForm } from "@/components/workspace/contact-method-form";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import { DashboardShell } from "@/components/workspace/dashboard-shell";
import { GeographyScopeSelector, type GeographySelection } from "@/components/workspace/geography-scope-selector";
import { LocalizedFieldsTabs } from "@/components/workspace/localized-fields-tabs";
import { ProfileCompletion } from "@/components/workspace/profile-completion";
import { ProfessionalSettingsLayout } from "@/components/workspace/professional-settings-navigation";
import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import { RequireAuth } from "@/components/workspace/require-auth";
import { SaveStatus, type SaveState } from "@/components/workspace/save-status";
import {
  fieldClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { FunctionReturnType } from "convex/server";
import {
  professionalCompleteness,
} from "@/domain/provider-completeness";
import {
  isProfessionalSettingsSection,
  type ProfessionalSettingsSectionId,
} from "@/domain/professional-settings-navigation";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { useRouter } from "@/i18n/navigation";
import { providerErrorMessageKey } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

const PAGE = { numItems: 64, cursor: null as string | null };

type SectionId =
  | "overview"
  | "profile"
  | "profession"
  | "services"
  | "languages"
  | "locations"
  | "coverage"
  | "contacts"
  | "affiliations"
  | "verification";

const PROFESSIONAL_SECTIONS = new Set<SectionId>([
  "overview",
  "profile",
  "profession",
  "services",
  "languages",
  "locations",
  "coverage",
  "contacts",
  "affiliations",
  "verification",
]);

function resolveProfessionalSection(value: string | null): SectionId {
  return value && PROFESSIONAL_SECTIONS.has(value as SectionId)
    ? (value as SectionId)
    : "overview";
}

export function ProfessionalDashboard({ slug }: { slug: string }) {
  return (
    <RequireAuth>
      <ProfessionalDashboardContent slug={slug} />
    </RequireAuth>
  );
}

function ProfessionalDashboardContent({ slug }: { slug: string }) {
  const t = useTranslations("provider");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const data = useQuery(
    api.professionals.selfService.getProfessionalWorkspaceBySlug,
    { slug },
  );
  const searchParams = useSearchParams();
  const router = useRouter();
  const section = resolveProfessionalSection(searchParams.get("section"));
  const [notice, setNotice] = useState<string | null>(null);
  const createdNotice =
    searchParams.get("created") === "1"
      ? `${t("created")} ${t("createdNext")}`
      : null;
  const statusNotice = notice ?? createdNotice;

  if (data === undefined) return null;
  if (data === null) {
    return (
      <div className="mx-auto max-w-[36rem] rounded-[1.35rem] border border-[#142d3214] bg-white p-6">
        <h1 className="text-2xl font-medium text-[#171d1f]">{t("accessDenied")}</h1>
        <p className="mt-2 text-sm leading-6 text-[#567176]">
          {t("accessDeniedDescription")}
        </p>
      </div>
    );
  }

  const checklist = professionalCompleteness({
    hasProfile: Boolean(data.managed.headlineFr || data.managed.bioFr),
    hasProfession: data.professions.length > 0,
    hasSpecialty: data.specialties.length > 0,
    hasService: data.services.length > 0,
    hasContact: data.contactMethods.some((row) => row.status === "active"),
    hasPlace: data.locations.length > 0 || data.serviceAreas.length > 0,
  });
  const selectSection = (nextSection: SectionId) => {
    router.replace(
      nextSection === "overview"
        ? pathnames.workspaceProfessional(data.managed.slug)
        : `${pathnames.workspaceProfessional(data.managed.slug)}?section=${nextSection}`,
    );
  };
  const settingsSection = isProfessionalSettingsSection(section)
    ? section
    : null;
  const settingsContent = settingsSection
    ? renderProfessionalSettingsSection(settingsSection, data, locale)
    : null;

  return (
    <DashboardShell
      eyebrow={t("typeProfessional")}
      title={data.managed.displayName}
    >
      {statusNotice ? (
        <p className="rounded-xl bg-[#eaf8f4] px-4 py-3 text-sm font-semibold text-[#0f6b54]" role="status">
          {statusNotice}
        </p>
      ) : null}
      {section === "overview" ? (
        <Overview
          checklist={checklist}
          onContinue={() => selectSection("profile")}
          onNotice={setNotice}
          workspace={data}
        />
      ) : null}
      {settingsSection ? (
        <ProfessionalSettingsLayout
          activeSection={settingsSection}
          slug={data.managed.slug}
        >
          {settingsContent}
        </ProfessionalSettingsLayout>
      ) : null}
      {section === "verification" ? (
        <ProfessionalVerificationPanel
          membershipRole={data.membershipRole}
          professionalId={data.managed._id}
          verificationStatus={data.managed.verificationStatus}
        />
      ) : null}
    </DashboardShell>
  );
}

type Workspace = NonNullable<
  FunctionReturnType<typeof api.professionals.selfService.getProfessionalWorkspaceBySlug>
>;

function renderProfessionalSettingsSection(
  section: ProfessionalSettingsSectionId,
  workspace: Workspace,
  locale: AppLocale,
) {
  switch (section) {
    case "profile":
      return <ProfileForm workspace={workspace} />;
    case "profession":
      return <ProfessionForm locale={locale} workspace={workspace} />;
    case "services":
      return <ServicesForm locale={locale} workspace={workspace} />;
    case "languages":
      return <LanguagesForm locale={locale} workspace={workspace} />;
    case "locations":
      return <LocationsForm locale={locale} workspace={workspace} />;
    case "coverage":
      return <CoverageForm workspace={workspace} />;
    case "contacts":
      return <ContactsForm workspace={workspace} />;
    case "affiliations":
      return (
        <AffiliationsPanel
          side="professional"
          professionalId={workspace.managed._id}
        />
      );
  }
}

function Overview({
  workspace,
  checklist,
  onContinue,
  onNotice,
}: {
  workspace: Workspace;
  checklist: ReturnType<typeof professionalCompleteness>;
  onContinue: () => void;
  onNotice: (value: string | null) => void;
}) {
  const t = useTranslations("provider");
  const submit = useMutation(
    api.professionals.selfService.submitMyProfessionalForReview,
  );
  const withdraw = useMutation(
    api.professionals.selfService.withdrawMyProfessionalFromReview,
  );
  const [busy, setBusy] = useState(false);

  return (
    <DashboardSection title={t("hello", { name: workspace.managed.displayName })}>
      <div className="flex flex-wrap items-center gap-3">
        <ProviderStatusBadge status={workspace.managed.profileStatus} />
        <p className="text-sm text-[#567176]">
          {t(`statusHelp.${workspace.managed.profileStatus}`)}
        </p>
      </div>
      <ProfileCompletion items={checklist} namespace="professionalChecklist" />
      <div className="flex flex-wrap gap-3">
        <button className={primaryButtonClassName} onClick={onContinue} type="button">
          {t("continueProfile")}
        </button>
        {workspace.managed.profileStatus === "draft" ? (
          <button
            className={secondaryButtonClassName}
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void submit({ professionalId: workspace.managed._id })
                .then(() => onNotice(t("submitted")))
                .finally(() => setBusy(false));
            }}
            type="button"
          >
            {t("submitForReview")}
          </button>
        ) : null}
        {workspace.managed.profileStatus === "pending_review" ? (
          <button
            className={secondaryButtonClassName}
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void withdraw({ professionalId: workspace.managed._id })
                .then(() => onNotice(t("withdrawn")))
                .finally(() => setBusy(false));
            }}
            type="button"
          >
            {t("withdrawReview")}
          </button>
        ) : null}
      </div>
      {workspace.membershipRole ? (
        <p className="text-sm text-[#567176]">
          {t("membershipRole")}: {t(`role.${workspace.membershipRole}`)}
        </p>
      ) : null}
    </DashboardSection>
  );
}

function ProfileForm({ workspace }: { workspace: Workspace }) {
  const t = useTranslations("provider");
  const update = useMutation(api.professionals.mutations.updateProfessionalProfile);
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState({
    displayName: workspace.managed.displayName,
    firstName: workspace.managed.firstName ?? "",
    lastName: workspace.managed.lastName ?? "",
    headlineFr: workspace.managed.headlineFr ?? "",
    headlineAr: workspace.managed.headlineAr ?? "",
    headlineEn: workspace.managed.headlineEn ?? "",
    bioFr: workspace.managed.bioFr ?? "",
    bioAr: workspace.managed.bioAr ?? "",
    bioEn: workspace.managed.bioEn ?? "",
  });

  return (
    <DashboardSection description={t("untranslatedHint")} title={t("nav.profile")}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setState("saving");
          setError(null);
          void update({
            professionalId: workspace.managed._id,
            displayName: values.displayName,
            firstName: values.firstName,
            lastName: values.lastName,
            headlineFr: values.headlineFr,
            headlineAr: values.headlineAr,
            headlineEn: values.headlineEn,
            bioFr: values.bioFr,
            bioAr: values.bioAr,
            bioEn: values.bioEn,
          })
            .then(() => setState("saved"))
            .catch((caught) => {
              setState("error");
              setError(t(providerErrorMessageKey(caught)));
            });
        }}
      >
        <label className="grid gap-1.5">
          <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
            {t("publicName")}
          </span>
          <input
            className={fieldClassName}
            onChange={(event) =>
              setValues((current) => ({ ...current, displayName: event.target.value }))
            }
            value={values.displayName}
          />
        </label>
        <LocalizedFieldsTabs>
          {(locale) => {
            const headlineKey =
              locale === "ar"
                ? "headlineAr"
                : locale === "en"
                  ? "headlineEn"
                  : "headlineFr";
            const bioKey =
              locale === "ar" ? "bioAr" : locale === "en" ? "bioEn" : "bioFr";
            return (
            <div className="grid gap-3">
              <label className="grid gap-1.5">
                <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                  {t("headline")}
                </span>
                <input
                  className={fieldClassName}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setValues((current) => ({
                      ...current,
                      [headlineKey]: nextValue,
                    }));
                  }}
                  value={values[headlineKey]}
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-[0.78rem] font-[740] tracking-[0.04em] text-[#567176] uppercase">
                  {t("biography")}
                </span>
                <textarea
                  className={`${fieldClassName} min-h-32 py-3`}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setValues((current) => ({
                      ...current,
                      [bioKey]: nextValue,
                    }));
                  }}
                  value={values[bioKey]}
                />
              </label>
            </div>
            );
          }}
        </LocalizedFieldsTabs>
        {error ? <p className="text-sm font-semibold text-[#9b2c2c]">{error}</p> : null}
        <SaveStatus state={state} />
        <button className={primaryButtonClassName} disabled={state === "saving"} type="submit">
          {t("save")}
        </button>
      </form>
    </DashboardSection>
  );
}

function ProfessionForm({
  workspace,
  locale,
}: {
  workspace: Workspace;
  locale: AppLocale;
}) {
  const t = useTranslations("provider");
  const professions = useQuery(api.taxonomies.queries.listActiveProfessions, {});
  const [professionId, setProfessionId] = useState<Id<"professions"> | "">("");
  const specialties = useQuery(
    api.taxonomies.queries.listSpecialtiesForProfession,
    professionId ? { professionId, paginationOpts: PAGE } : "skip",
  );
  const assignProfession = useMutation(api.professionals.relations.assignProfession);
  const removeProfession = useMutation(api.professionals.relations.removeProfession);
  const assignSpecialty = useMutation(api.professionals.relations.assignSpecialty);
  const removeSpecialty = useMutation(api.professionals.relations.removeSpecialty);
  const [specialtyId, setSpecialtyId] = useState<Id<"specialties"> | "">("");
  const [error, setError] = useState<string | null>(null);

  return (
    <DashboardSection title={t("nav.profession")}>
      <ul className="grid gap-2">
        {workspace.professions.map((row) => (
          <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row.professionId}>
            <span>
              {catalogLabel(row, locale)}
              {row.isPrimary ? ` · ${t("isPrimary")}` : ""}
            </span>
            <button
              className="text-sm font-bold text-[#9b2c2c]"
              onClick={() =>
                void removeProfession({
                  professionalId: workspace.managed._id,
                  professionId: row.professionId,
                }).catch((caught) => setError(t(providerErrorMessageKey(caught))))
              }
              type="button"
            >
              {t("remove")}
            </button>
          </li>
        ))}
      </ul>
      <div className="grid gap-3 min-[640px]:grid-cols-[1fr_auto]">
        <SelectField
          className={fieldClassName}
          onValueChange={(value) =>
            setProfessionId(value as Id<"professions"> | "")
          }
          options={[
            { value: "", label: t("selectPlaceholder") },
            ...(professions ?? []).map((profession) => ({
              value: profession._id,
              label: catalogLabel(profession, locale),
            })),
          ]}
          value={professionId}
        />
        <button
          className={primaryButtonClassName}
          disabled={!professionId}
          onClick={() => {
            if (!professionId) return;
            void assignProfession({
              professionalId: workspace.managed._id,
              professionId,
              isPrimary: workspace.professions.length === 0,
            }).catch((caught) => setError(t(providerErrorMessageKey(caught))));
          }}
          type="button"
        >
          {t("addProfession")}
        </button>
      </div>
      <div className="grid gap-3 min-[640px]:grid-cols-[1fr_auto]">
        <SelectField
          className={fieldClassName}
          disabled={!professionId}
          onValueChange={(value) =>
            setSpecialtyId(value as Id<"specialties"> | "")
          }
          options={[
            { value: "", label: t("selectSpecialty") },
            ...(specialties?.page ?? []).map((specialty) => ({
              value: specialty._id,
              label: catalogLabel(specialty, locale),
            })),
          ]}
          value={specialtyId}
        />
        <button
          className={secondaryButtonClassName}
          disabled={!professionId || !specialtyId}
          onClick={() => {
            if (!professionId || !specialtyId) return;
            void assignSpecialty({
              professionalId: workspace.managed._id,
              professionId,
              specialtyId,
            }).catch((caught) => setError(t(providerErrorMessageKey(caught))));
          }}
          type="button"
        >
          {t("addSpecialty")}
        </button>
      </div>
      <ul className="grid gap-2">
        {workspace.specialties.map((row) => (
          <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row.specialtyId}>
            <span>{catalogLabel(row, locale)}</span>
            <button
              className="text-sm font-bold text-[#9b2c2c]"
              onClick={() =>
                void removeSpecialty({
                  professionalId: workspace.managed._id,
                  specialtyId: row.specialtyId,
                }).catch((caught) => setError(t(providerErrorMessageKey(caught))))
              }
              type="button"
            >
              {t("remove")}
            </button>
          </li>
        ))}
      </ul>
      {error ? <p className="text-sm font-semibold text-[#9b2c2c]">{error}</p> : null}
    </DashboardSection>
  );
}

function ServicesForm({
  workspace,
  locale,
}: {
  workspace: Workspace;
  locale: AppLocale;
}) {
  const t = useTranslations("provider");
  const categories = useQuery(api.taxonomies.queries.listActiveServiceCategories, {});
  const [categoryId, setCategoryId] = useState<Id<"serviceCategories"> | "">("");
  const services = useQuery(
    api.taxonomies.queries.listServicesByCategory,
    categoryId ? { serviceCategoryId: categoryId, paginationOpts: PAGE } : "skip",
  );
  const assign = useMutation(api.professionals.relations.assignService);
  const remove = useMutation(api.professionals.relations.removeService);
  const [serviceId, setServiceId] = useState<Id<"services"> | "">("");
  const [error, setError] = useState<string | null>(null);

  return (
    <DashboardSection title={t("nav.services")}>
      {workspace.services.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyServices")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.services.map((row) => (
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row.serviceId}>
              <span>{catalogLabel(row, locale)}</span>
              <button
                className="text-sm font-bold text-[#9b2c2c]"
                onClick={() =>
                  void remove({
                    professionalId: workspace.managed._id,
                    serviceId: row.serviceId,
                  })
                }
                type="button"
              >
                {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <SelectField
        className={fieldClassName}
        onValueChange={(value) =>
          setCategoryId(value as Id<"serviceCategories"> | "")
        }
        options={[
          { value: "", label: t("serviceCategory") },
          ...(categories ?? []).map((category) => ({
            value: category._id,
            label: catalogLabel(category, locale),
          })),
        ]}
        value={categoryId}
      />
      <div className="grid gap-3 min-[640px]:grid-cols-[1fr_auto]">
        <SelectField
          className={fieldClassName}
          onValueChange={(value) =>
            setServiceId(value as Id<"services"> | "")
          }
          options={[
            { value: "", label: t("selectPlaceholder") },
            ...(services?.page ?? []).map((service) => ({
              value: service._id,
              label: catalogLabel(service, locale),
            })),
          ]}
          value={serviceId}
        />
        <button
          className={primaryButtonClassName}
          disabled={!serviceId}
          onClick={() => {
            if (!serviceId) return;
            void assign({
              professionalId: workspace.managed._id,
              serviceId,
            }).catch((caught) => setError(t(providerErrorMessageKey(caught))));
          }}
          type="button"
        >
          {t("addService")}
        </button>
      </div>
      {error ? <p className="text-sm font-semibold text-[#9b2c2c]">{error}</p> : null}
    </DashboardSection>
  );
}

function LanguagesForm({
  workspace,
  locale,
}: {
  workspace: Workspace;
  locale: AppLocale;
}) {
  const t = useTranslations("provider");
  const languages = useQuery(api.professionals.queries.listSpokenLanguages, {});
  const assign = useMutation(api.professionals.relations.assignLanguage);
  const remove = useMutation(api.professionals.relations.removeLanguage);
  const [languageId, setLanguageId] = useState<Id<"languages"> | "">("");

  return (
    <DashboardSection title={t("nav.languages")}>
      {workspace.languages.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyLanguages")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.languages.map((row) => (
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row.languageId}>
              <span>{catalogLabel(row, locale)}</span>
              <button
                className="text-sm font-bold text-[#9b2c2c]"
                onClick={() =>
                  void remove({
                    professionalId: workspace.managed._id,
                    languageId: row.languageId,
                  })
                }
                type="button"
              >
                {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 min-[640px]:grid-cols-[1fr_auto]">
        <SelectField
          className={fieldClassName}
          onValueChange={(value) =>
            setLanguageId(value as Id<"languages"> | "")
          }
          options={[
            { value: "", label: t("selectPlaceholder") },
            ...(languages ?? []).map((language) => ({
              value: language._id,
              label: catalogLabel(language, locale),
            })),
          ]}
          value={languageId}
        />
        <button
          className={primaryButtonClassName}
          disabled={!languageId}
          onClick={() => {
            if (!languageId) return;
            void assign({
              professionalId: workspace.managed._id,
              languageId,
            });
          }}
          type="button"
        >
          {t("addLanguage")}
        </button>
      </div>
    </DashboardSection>
  );
}

function LocationsForm({
  workspace,
}: {
  workspace: Workspace;
  locale: AppLocale;
}) {
  const t = useTranslations("provider");
  const createLocation = useMutation(
    api.professionals.selfService.createMyProfessionalLocation,
  );
  const archiveLocation = useMutation(
    api.professionals.selfService.archiveMyProfessionalLocation,
  );
  const [geo, setGeo] = useState<GeographySelection>({ scopeLevel: "city" });
  const [addressLine1, setAddressLine1] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <DashboardSection
      description={t("professionalLocationsHelp")}
      title={t("nav.locations")}
    >
      {workspace.locations.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyLocations")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.locations.map((row) => (
            <li className="rounded-xl border border-[#142d3214] px-3 py-3" key={row.locationId}>
              <p className="font-semibold text-[#171d1f]">{row.addressLine1}</p>
              <p className="text-sm text-[#567176]">{row.city.nameFr}</p>
              <button
                className="mt-2 text-sm font-bold text-[#9b2c2c]"
                onClick={() =>
                  void archiveLocation({
                    professionalId: workspace.managed._id,
                    locationId: row.locationId,
                  })
                }
                type="button"
              >
                {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <GeographyScopeSelector mode="location" onChange={setGeo} value={geo} />
      <input
        className={fieldClassName}
        onChange={(event) => setAddressLine1(event.target.value)}
        placeholder={t("addressLine1")}
        value={addressLine1}
      />
      <button
        className={primaryButtonClassName}
        disabled={busy || !geo.regionId || !geo.provincePrefectureId || !geo.cityId || !addressLine1}
        onClick={() => {
          if (!geo.regionId || !geo.provincePrefectureId || !geo.cityId) return;
          setBusy(true);
          void createLocation({
            professionalId: workspace.managed._id,
            regionId: geo.regionId,
            provincePrefectureId: geo.provincePrefectureId,
            cityId: geo.cityId,
            ...(geo.neighborhoodId ? { neighborhoodId: geo.neighborhoodId } : {}),
            addressLine1,
            isPrimary: workspace.locations.length === 0,
          })
            .then(() => setAddressLine1(""))
            .catch((caught) => setError(t(providerErrorMessageKey(caught))))
            .finally(() => setBusy(false));
        }}
        type="button"
      >
        {t("addLocation")}
      </button>
      {error ? <p className="text-sm font-semibold text-[#9b2c2c]">{error}</p> : null}
    </DashboardSection>
  );
}

function CoverageForm({ workspace }: { workspace: Workspace }) {
  const t = useTranslations("provider");
  const addArea = useMutation(api.professionals.coverage.addServiceArea);
  const removeArea = useMutation(api.professionals.coverage.removeServiceArea);
  const [geo, setGeo] = useState<GeographySelection>({ scopeLevel: "city" });
  const [error, setError] = useState<string | null>(null);

  return (
    <DashboardSection
      description={t("professionalServiceAreasHelp")}
      title={t("nav.coverage")}
    >
      {workspace.serviceAreas.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyServiceAreas")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.serviceAreas.map((row) => (
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row.serviceAreaId}>
              <span>
                {row.city?.nameFr ?? row.provincePrefecture?.nameFr ?? row.region.nameFr}
              </span>
              <button
                className="text-sm font-bold text-[#9b2c2c]"
                onClick={() => void removeArea({ serviceAreaId: row.serviceAreaId })}
                type="button"
              >
                {t("remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <GeographyScopeSelector mode="coverage" onChange={setGeo} value={geo} />
      <button
        className={primaryButtonClassName}
        disabled={!geo.regionId}
        onClick={() => {
          if (!geo.regionId) return;
          void addArea({
            professionalId: workspace.managed._id,
            scopeLevel: geo.scopeLevel,
            regionId: geo.regionId,
            ...(geo.provincePrefectureId
              ? { provincePrefectureId: geo.provincePrefectureId }
              : {}),
            ...(geo.cityId ? { cityId: geo.cityId } : {}),
            ...(geo.neighborhoodId ? { neighborhoodId: geo.neighborhoodId } : {}),
          }).catch((caught) => setError(t(providerErrorMessageKey(caught))));
        }}
        type="button"
      >
        {t("addServiceArea")}
      </button>
      {error ? <p className="text-sm font-semibold text-[#9b2c2c]">{error}</p> : null}
    </DashboardSection>
  );
}

function ContactsForm({ workspace }: { workspace: Workspace }) {
  const t = useTranslations("provider");
  const add = useMutation(api.professionals.contacts.addContactMethod);
  const archive = useMutation(api.professionals.contacts.archiveContactMethod);
  const [busy, setBusy] = useState(false);

  return (
    <DashboardSection title={t("nav.contacts")}>
      {workspace.contactMethods.filter((row) => row.status === "active").length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyContacts")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.contactMethods
            .filter((row) => row.status === "active")
            .map((row) => (
              <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row._id}>
                <span>
                  {t(`contactTypes.${row.type}`)} · {row.value} ·{" "}
                  {row.isPublic ? t("isPublic") : t("isPrivate")}
                </span>
                <button
                  className="text-sm font-bold text-[#9b2c2c]"
                  onClick={() => void archive({ contactMethodId: row._id })}
                  type="button"
                >
                  {t("remove")}
                </button>
              </li>
            ))}
        </ul>
      )}
      <ContactMethodForm
        submitting={busy}
        onSubmit={async (draft) => {
          setBusy(true);
          try {
            await add({
              professionalId: workspace.managed._id,
              type: draft.type,
              value: draft.value,
              isPublic: draft.isPublic,
              isPrimary: draft.isPrimary,
            });
          } finally {
            setBusy(false);
          }
        }}
      />
    </DashboardSection>
  );
}
