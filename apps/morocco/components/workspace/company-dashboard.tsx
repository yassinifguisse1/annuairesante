"use client";

import { useMutation, useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { catalogLabel } from "@/components/workspace/catalog-label";
import { AffiliationsPanel } from "@/components/workspace/affiliations-panel";
import { CompanyVerificationPanel } from "@/components/workspace/verification-panel";
import { ContactMethodForm } from "@/components/workspace/contact-method-form";
import { DashboardSection } from "@/components/workspace/dashboard-section";
import { DashboardShell } from "@/components/workspace/dashboard-shell";
import {
  GeographyScopeSelector,
  type GeographySelection,
} from "@/components/workspace/geography-scope-selector";
import { LocalizedFieldsTabs } from "@/components/workspace/localized-fields-tabs";
import { ProfileCompletion } from "@/components/workspace/profile-completion";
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
import { companyCompleteness } from "@/domain/provider-completeness";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { providerErrorMessageKey } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

const PAGE = { numItems: 64, cursor: null as string | null };
const CAPABILITIES = [
  "offersSale",
  "offersRental",
  "offersDelivery",
  "offersInstallation",
  "offersMaintenance",
] as const;

type SectionId =
  | "overview"
  | "profile"
  | "categories"
  | "services"
  | "equipment"
  | "branches"
  | "coverage"
  | "contacts"
  | "affiliations"
  | "verification";

export function CompanyDashboard({ slug }: { slug: string }) {
  return (
    <RequireAuth>
      <CompanyDashboardContent slug={slug} />
    </RequireAuth>
  );
}

function CompanyDashboardContent({ slug }: { slug: string }) {
  const t = useTranslations("provider");
  const localeValue = useLocale();
  const locale = isSupportedLocale(localeValue) ? localeValue : "fr";
  const data = useQuery(api.companies.selfService.getCompanyWorkspaceBySlug, {
    slug,
  });
  const [section, setSection] = useState<SectionId>("overview");
  const [notice, setNotice] = useState<string | null>(null);
  const searchParams = useSearchParams();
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

  const items = [
    { kind: "section", id: "overview", label: t("nav.overview") },
    { kind: "section", id: "profile", label: t("nav.companyProfile") },
    { kind: "section", id: "categories", label: t("nav.categories") },
    { kind: "section", id: "services", label: t("nav.services") },
    { kind: "section", id: "equipment", label: t("nav.equipment") },
    { kind: "section", id: "branches", label: t("nav.branches") },
    { kind: "section", id: "coverage", label: t("nav.coverage") },
    { kind: "section", id: "contacts", label: t("nav.contacts") },
    { kind: "section", id: "affiliations", label: t("nav.affiliations") },
    { kind: "section", id: "verification", label: t("nav.verification") },
    {
      kind: "link",
      id: "leads",
      label: t("nav.leads"),
      href: pathnames.workspaceCompanyLeads(data.managed.slug),
    },
  ] as const;

  const checklist = companyCompleteness({
    hasProfile: Boolean(data.managed.headlineFr || data.managed.descriptionFr),
    hasCategory: data.categories.length > 0,
    hasOffer: data.services.length > 0 || data.equipment.length > 0,
    hasContact: data.contactMethods.some((row) => row.status === "active"),
    hasPlace: data.branches.length > 0 || data.serviceAreas.length > 0,
  });

  return (
    <DashboardShell
      activeId={section}
      eyebrow={t("typeCompany")}
      items={items}
      onNavigate={(id) => setSection(id as SectionId)}
      title={data.managed.displayName}
    >
      {statusNotice ? (
        <p className="rounded-xl bg-[#eaf8f4] px-4 py-3 text-sm font-semibold text-[#0f6b54]" role="status">
          {statusNotice}
        </p>
      ) : null}
      {section === "overview" ? (
        <Overview checklist={checklist} onContinue={() => setSection("profile")} onNotice={setNotice} workspace={data} />
      ) : null}
      {section === "profile" ? <ProfileForm workspace={data} /> : null}
      {section === "categories" ? <CategoriesForm locale={locale} workspace={data} /> : null}
      {section === "services" ? <ServicesForm locale={locale} workspace={data} /> : null}
      {section === "equipment" ? <EquipmentForm locale={locale} workspace={data} /> : null}
      {section === "branches" ? <BranchesForm locale={locale} workspace={data} /> : null}
      {section === "coverage" ? <CoverageForm workspace={data} /> : null}
      {section === "contacts" ? <ContactsForm workspace={data} /> : null}
      {section === "affiliations" ? <AffiliationsPanel side="company" companyId={data.managed._id} /> : null}
      {section === "verification" ? (
        <CompanyVerificationPanel
          companyId={data.managed._id}
          membershipRole={data.membershipRole}
          verificationStatus={data.managed.verificationStatus}
        />
      ) : null}
    </DashboardShell>
  );
}

function Overview({
  workspace,
  checklist,
  onContinue,
  onNotice,
}: {
  workspace: {
    managed: {
      _id: Id<"companies">;
      displayName: string;
      profileStatus: "draft" | "pending_review" | "published" | "suspended" | "archived";
    };
    membershipRole: "owner" | "manager" | "sales" | "staff" | null;
  };
  checklist: ReturnType<typeof companyCompleteness>;
  onContinue: () => void;
  onNotice: (value: string | null) => void;
}) {
  const t = useTranslations("provider");
  const submit = useMutation(api.companies.selfService.submitMyCompanyForReview);
  const withdraw = useMutation(api.companies.selfService.withdrawMyCompanyFromReview);
  const [busy, setBusy] = useState(false);

  return (
    <DashboardSection title={workspace.managed.displayName}>
      <div className="flex flex-wrap items-center gap-3">
        <ProviderStatusBadge status={workspace.managed.profileStatus} />
        <p className="text-sm text-[#567176]">
          {t(`statusHelp.${workspace.managed.profileStatus}`)}
        </p>
      </div>
      <ProfileCompletion items={checklist} namespace="companyChecklist" />
      <div className="flex flex-wrap gap-3">
        <button className={primaryButtonClassName} onClick={onContinue} type="button">
          {t("continueSetup")}
        </button>
        {workspace.managed.profileStatus === "draft" ? (
          <button
            className={secondaryButtonClassName}
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void submit({ companyId: workspace.managed._id })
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
              void withdraw({ companyId: workspace.managed._id })
                .then(() => onNotice(t("withdrawn")))
                .finally(() => setBusy(false));
            }}
            type="button"
          >
            {t("withdrawReview")}
          </button>
        ) : null}
      </div>
    </DashboardSection>
  );
}

function ProfileForm({
  workspace,
}: {
  workspace: {
    managed: {
      _id: Id<"companies">;
      displayName: string;
      headlineFr?: string;
      headlineAr?: string;
      headlineEn?: string;
      descriptionFr?: string;
      descriptionAr?: string;
      descriptionEn?: string;
    };
  };
}) {
  const t = useTranslations("provider");
  const update = useMutation(api.companies.mutations.updateCompanyProfile);
  const [state, setState] = useState<SaveState>("idle");
  const [values, setValues] = useState({
    displayName: workspace.managed.displayName,
    headlineFr: workspace.managed.headlineFr ?? "",
    headlineAr: workspace.managed.headlineAr ?? "",
    headlineEn: workspace.managed.headlineEn ?? "",
    descriptionFr: workspace.managed.descriptionFr ?? "",
    descriptionAr: workspace.managed.descriptionAr ?? "",
    descriptionEn: workspace.managed.descriptionEn ?? "",
  });

  return (
    <DashboardSection description={t("untranslatedHint")} title={t("nav.companyProfile")}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setState("saving");
          void update({
            companyId: workspace.managed._id,
            ...values,
          })
            .then(() => setState("saved"))
            .catch(() => setState("error"));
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
            const descriptionKey =
              locale === "ar"
                ? "descriptionAr"
                : locale === "en"
                  ? "descriptionEn"
                  : "descriptionFr";
            return (
              <div className="grid gap-3">
                <input
                  className={fieldClassName}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setValues((current) => ({
                      ...current,
                      [headlineKey]: nextValue,
                    }));
                  }}
                  placeholder={t("headline")}
                  value={values[headlineKey]}
                />
                <textarea
                  className={`${fieldClassName} min-h-32 py-3`}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setValues((current) => ({
                      ...current,
                      [descriptionKey]: nextValue,
                    }));
                  }}
                  placeholder={t("description")}
                  value={values[descriptionKey]}
                />
              </div>
            );
          }}
        </LocalizedFieldsTabs>
        <SaveStatus state={state} />
        <button className={primaryButtonClassName} disabled={state === "saving"} type="submit">
          {t("save")}
        </button>
      </form>
    </DashboardSection>
  );
}

function CategoriesForm({
  workspace,
  locale,
}: {
  locale: AppLocale;
  workspace: {
    managed: { _id: Id<"companies"> };
    categories: Array<{
      companyCategoryId: Id<"companyCategories">;
      nameFr: string;
      nameAr: string;
      nameEn?: string;
      isPrimary: boolean;
    }>;
  };
}) {
  const t = useTranslations("provider");
  const categories = useQuery(api.taxonomies.queries.listActiveCompanyCategories, {});
  const assign = useMutation(api.companies.relations.assignCompanyCategory);
  const remove = useMutation(api.companies.relations.removeCompanyCategory);
  const [categoryId, setCategoryId] = useState<Id<"companyCategories"> | "">("");
  const [error, setError] = useState<string | null>(null);

  return (
    <DashboardSection title={t("nav.categories")}>
      {workspace.categories.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyCategories")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.categories.map((row) => (
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row.companyCategoryId}>
              <span>
                {catalogLabel(row, locale)}
                {row.isPrimary ? ` · ${t("isPrimary")}` : ""}
              </span>
              <button
                className="text-sm font-bold text-[#9b2c2c]"
                onClick={() =>
                  void remove({
                    companyId: workspace.managed._id,
                    companyCategoryId: row.companyCategoryId,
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
        <select
          className={fieldClassName}
          onChange={(event) =>
            setCategoryId(event.target.value as Id<"companyCategories"> | "")
          }
          value={categoryId}
        >
          <option value="">{t("selectPlaceholder")}</option>
          {(categories ?? []).map((category) => (
            <option key={category._id} value={category._id}>
              {catalogLabel(category, locale)}
            </option>
          ))}
        </select>
        <button
          className={primaryButtonClassName}
          disabled={!categoryId}
          onClick={() => {
            if (!categoryId) return;
            void assign({
              companyId: workspace.managed._id,
              companyCategoryId: categoryId,
              isPrimary: workspace.categories.length === 0,
            }).catch((caught) => setError(t(providerErrorMessageKey(caught))));
          }}
          type="button"
        >
          {t("addCategory")}
        </button>
      </div>
      {error ? <p className="text-sm font-semibold text-[#9b2c2c]">{error}</p> : null}
    </DashboardSection>
  );
}

function ServicesForm({
  workspace,
  locale,
}: {
  locale: AppLocale;
  workspace: {
    managed: { _id: Id<"companies"> };
    services: Array<{
      serviceId: Id<"services">;
      nameFr: string;
      nameAr: string;
      nameEn?: string;
    }>;
  };
}) {
  const t = useTranslations("provider");
  const categories = useQuery(api.taxonomies.queries.listActiveServiceCategories, {});
  const [categoryId, setCategoryId] = useState<Id<"serviceCategories"> | "">("");
  const services = useQuery(
    api.taxonomies.queries.listServicesByCategory,
    categoryId ? { serviceCategoryId: categoryId, paginationOpts: PAGE } : "skip",
  );
  const assign = useMutation(api.companies.relations.assignCompanyService);
  const remove = useMutation(api.companies.relations.removeCompanyService);
  const [serviceId, setServiceId] = useState<Id<"services"> | "">("");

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
                    companyId: workspace.managed._id,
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
      <select
        className={fieldClassName}
        onChange={(event) =>
          setCategoryId(event.target.value as Id<"serviceCategories"> | "")
        }
        value={categoryId}
      >
        <option value="">{t("serviceCategory")}</option>
        {(categories ?? []).map((category) => (
          <option key={category._id} value={category._id}>
            {catalogLabel(category, locale)}
          </option>
        ))}
      </select>
      <div className="grid gap-3 min-[640px]:grid-cols-[1fr_auto]">
        <select
          className={fieldClassName}
          onChange={(event) =>
            setServiceId(event.target.value as Id<"services"> | "")
          }
          value={serviceId}
        >
          <option value="">{t("selectPlaceholder")}</option>
          {(services?.page ?? []).map((service) => (
            <option key={service._id} value={service._id}>
              {catalogLabel(service, locale)}
            </option>
          ))}
        </select>
        <button
          className={primaryButtonClassName}
          disabled={!serviceId}
          onClick={() => {
            if (!serviceId) return;
            void assign({
              companyId: workspace.managed._id,
              serviceId,
            });
          }}
          type="button"
        >
          {t("addService")}
        </button>
      </div>
    </DashboardSection>
  );
}

function EquipmentForm({
  workspace,
  locale,
}: {
  locale: AppLocale;
  workspace: {
    managed: { _id: Id<"companies"> };
    equipment: Array<{
      equipmentTypeId: Id<"equipmentTypes">;
      nameFr: string;
      nameAr: string;
      nameEn?: string;
      offersSale: boolean;
      offersRental: boolean;
      offersDelivery: boolean;
      offersInstallation: boolean;
      offersMaintenance: boolean;
    }>;
  };
}) {
  const t = useTranslations("provider");
  const categories = useQuery(api.taxonomies.queries.listActiveEquipmentCategories, {});
  const [categoryId, setCategoryId] = useState<Id<"equipmentCategories"> | "">("");
  const types = useQuery(
    api.taxonomies.queries.listEquipmentTypesByCategory,
    categoryId
      ? { equipmentCategoryId: categoryId, paginationOpts: PAGE }
      : "skip",
  );
  const upsert = useMutation(api.companies.equipment.upsertCompanyEquipment);
  const archive = useMutation(api.companies.equipment.archiveCompanyEquipment);
  const [typeId, setTypeId] = useState<Id<"equipmentTypes"> | "">("");
  const [caps, setCaps] = useState<Record<(typeof CAPABILITIES)[number], boolean>>({
    offersSale: true,
    offersRental: false,
    offersDelivery: false,
    offersInstallation: false,
    offersMaintenance: false,
  });

  return (
    <DashboardSection title={t("nav.equipment")}>
      {workspace.equipment.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyEquipment")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.equipment.map((row) => (
            <li className="rounded-xl border border-[#142d3214] px-3 py-3" key={row.equipmentTypeId}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{catalogLabel(row, locale)}</span>
                <button
                  className="text-sm font-bold text-[#9b2c2c]"
                  onClick={() =>
                    void archive({
                      companyId: workspace.managed._id,
                      equipmentTypeId: row.equipmentTypeId,
                    })
                  }
                  type="button"
                >
                  {t("remove")}
                </button>
              </div>
              <p className="mt-1 text-sm text-[#567176]">
                {CAPABILITIES.filter((key) => row[key])
                  .map((key) => t(`capability.${key}`))
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      )}
      <select
        className={fieldClassName}
        onChange={(event) =>
          setCategoryId(event.target.value as Id<"equipmentCategories"> | "")
        }
        value={categoryId}
      >
        <option value="">{t("equipmentCategory")}</option>
        {(categories ?? []).map((category) => (
          <option key={category._id} value={category._id}>
            {catalogLabel(category, locale)}
          </option>
        ))}
      </select>
      <select
        className={fieldClassName}
        onChange={(event) =>
          setTypeId(event.target.value as Id<"equipmentTypes"> | "")
        }
        value={typeId}
      >
        <option value="">{t("equipmentType")}</option>
        {(types?.page ?? []).map((type) => (
          <option key={type._id} value={type._id}>
            {catalogLabel(type, locale)}
          </option>
        ))}
      </select>
      <div className="grid gap-2">
        {CAPABILITIES.map((key) => (
          <label className="flex items-center gap-2 text-sm font-medium text-[#29464b]" key={key}>
            <input
              checked={caps[key]}
              onChange={(event) =>
                setCaps((current) => ({ ...current, [key]: event.target.checked }))
              }
              type="checkbox"
            />
            {t(`capability.${key}`)}
          </label>
        ))}
      </div>
      <button
        className={primaryButtonClassName}
        disabled={!typeId || !CAPABILITIES.some((key) => caps[key])}
        onClick={() => {
          if (!typeId) return;
          void upsert({
            companyId: workspace.managed._id,
            equipmentTypeId: typeId,
            ...caps,
          });
        }}
        type="button"
      >
        {t("addEquipment")}
      </button>
    </DashboardSection>
  );
}

function BranchesForm({
  workspace,
}: {
  locale: AppLocale;
  workspace: {
    managed: { _id: Id<"companies"> };
    branches: Array<{
      _id: Id<"companyBranches">;
      branchLabel?: string;
      isPrimary: boolean;
      isPublic: boolean;
      status: "active" | "inactive" | "archived";
      addressLine1: string;
      city: { nameFr: string };
      contactMethods: Array<{
        _id: Id<"branchContactMethods">;
        type: "phone" | "whatsapp" | "email" | "website";
        value: string;
        isPublic: boolean;
        status: "active" | "archived";
      }>;
    }>;
  };
}) {
  const t = useTranslations("provider");
  const createBranch = useMutation(api.companies.selfService.createMyCompanyBranch);
  const archiveBranch = useMutation(api.companies.selfService.archiveMyCompanyBranch);
  const addBranchContact = useMutation(api.companies.contacts.addBranchContactMethod);
  const [geo, setGeo] = useState<GeographySelection>({ scopeLevel: "city" });
  const [addressLine1, setAddressLine1] = useState("");
  const [label, setLabel] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);

  return (
    <DashboardSection description={t("companyLocationsHelp")} title={t("nav.branches")}>
      {workspace.branches.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyBranches")}</p>
      ) : (
        <ul className="grid gap-3">
          {workspace.branches.map((branch) => (
            <li className="rounded-xl border border-[#142d3214] p-4" key={branch._id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#171d1f]">
                    {branch.branchLabel || branch.addressLine1}
                  </p>
                  <p className="text-sm text-[#567176]">
                    {branch.city.nameFr}
                    {branch.isPrimary ? ` · ${t("isPrimary")}` : ""}
                    {branch.isPublic ? ` · ${t("isPublic")}` : ` · ${t("isPrivate")}`}
                  </p>
                </div>
                <button
                  className="text-sm font-bold text-[#9b2c2c]"
                  onClick={() =>
                    void archiveBranch({
                      companyId: workspace.managed._id,
                      branchId: branch._id,
                    })
                  }
                  type="button"
                >
                  {t("remove")}
                </button>
              </div>
              <p className="mt-3 text-xs font-[740] tracking-[0.04em] text-[#567176] uppercase">
                {t("branchContacts")}
              </p>
              <ul className="mt-2 grid gap-1 text-sm">
                {branch.contactMethods
                  .filter((row) => row.status === "active")
                  .map((contact) => (
                    <li key={contact._id}>
                      {t(`contactTypes.${contact.type}`)} · {contact.value}
                    </li>
                  ))}
              </ul>
              <div className="mt-3">
                <ContactMethodForm
                  submitting={busy}
                  onSubmit={async (draft) => {
                    setBusy(true);
                    try {
                      await addBranchContact({
                        companyId: workspace.managed._id,
                        branchId: branch._id,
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
              </div>
            </li>
          ))}
        </ul>
      )}
      <input
        className={fieldClassName}
        onChange={(event) => setLabel(event.target.value)}
        placeholder={t("branchLabel")}
        value={label}
      />
      <GeographyScopeSelector mode="location" onChange={setGeo} value={geo} />
      <input
        className={fieldClassName}
        onChange={(event) => setAddressLine1(event.target.value)}
        placeholder={t("addressLine1")}
        value={addressLine1}
      />
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          checked={isPublic}
          onChange={(event) => setIsPublic(event.target.checked)}
          type="checkbox"
        />
        {t("isPublic")}
      </label>
      <button
        className={primaryButtonClassName}
        disabled={busy || !geo.regionId || !geo.provincePrefectureId || !geo.cityId || !addressLine1}
        onClick={() => {
          if (!geo.regionId || !geo.provincePrefectureId || !geo.cityId) return;
          setBusy(true);
          void createBranch({
            companyId: workspace.managed._id,
            regionId: geo.regionId,
            provincePrefectureId: geo.provincePrefectureId,
            cityId: geo.cityId,
            ...(geo.neighborhoodId ? { neighborhoodId: geo.neighborhoodId } : {}),
            addressLine1,
            ...(label ? { branchLabel: label } : {}),
            isPublic,
            isPrimary: workspace.branches.length === 0,
          })
            .then(() => {
              setAddressLine1("");
              setLabel("");
            })
            .finally(() => setBusy(false));
        }}
        type="button"
      >
        {t("addBranch")}
      </button>
    </DashboardSection>
  );
}

function CoverageForm({
  workspace,
}: {
  workspace: {
    managed: { _id: Id<"companies"> };
    serviceAreas: Array<{
      serviceAreaId: Id<"companyServiceAreas">;
      region: { nameFr: string };
      provincePrefecture?: { nameFr: string };
      city?: { nameFr: string };
    }>;
  };
}) {
  const t = useTranslations("provider");
  const addArea = useMutation(api.companies.coverage.addCompanyServiceArea);
  const archiveArea = useMutation(api.companies.coverage.archiveCompanyServiceArea);
  const [geo, setGeo] = useState<GeographySelection>({ scopeLevel: "city" });

  return (
    <DashboardSection
      description={t("companyServiceAreasHelp")}
      title={t("nav.coverage")}
    >
      {workspace.serviceAreas.length === 0 ? (
        <p className="text-sm text-[#567176]">{t("emptyServiceAreas")}</p>
      ) : (
        <ul className="grid gap-2">
          {workspace.serviceAreas.map((row) => (
            <li className="flex items-center justify-between gap-3 rounded-xl border border-[#142d3214] px-3 py-3" key={row.serviceAreaId}>
              <span>
                {row.city?.nameFr ??
                  row.provincePrefecture?.nameFr ??
                  row.region.nameFr}
              </span>
              <button
                className="text-sm font-bold text-[#9b2c2c]"
                onClick={() =>
                  void archiveArea({
                    companyId: workspace.managed._id,
                    serviceAreaId: row.serviceAreaId,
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
      <GeographyScopeSelector mode="coverage" onChange={setGeo} value={geo} />
      <button
        className={primaryButtonClassName}
        disabled={!geo.regionId}
        onClick={() => {
          if (!geo.regionId) return;
          void addArea({
            companyId: workspace.managed._id,
            scopeLevel: geo.scopeLevel,
            regionId: geo.regionId,
            ...(geo.provincePrefectureId
              ? { provincePrefectureId: geo.provincePrefectureId }
              : {}),
            ...(geo.cityId ? { cityId: geo.cityId } : {}),
            ...(geo.neighborhoodId ? { neighborhoodId: geo.neighborhoodId } : {}),
          });
        }}
        type="button"
      >
        {t("addServiceArea")}
      </button>
    </DashboardSection>
  );
}

function ContactsForm({
  workspace,
}: {
  workspace: {
    managed: { _id: Id<"companies"> };
    contactMethods: Array<{
      _id: Id<"companyContactMethods">;
      type: "phone" | "whatsapp" | "email" | "website";
      value: string;
      isPublic: boolean;
      status: "active" | "archived";
    }>;
  };
}) {
  const t = useTranslations("provider");
  const add = useMutation(api.companies.contacts.addCompanyContactMethod);
  const archive = useMutation(api.companies.contacts.archiveCompanyContactMethod);
  const [busy, setBusy] = useState(false);

  return (
    <DashboardSection
      description={t("companyContactsHelp")}
      title={t("nav.contacts")}
    >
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
                  onClick={() =>
                    void archive({
                      companyId: workspace.managed._id,
                      contactMethodId: row._id,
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
      <ContactMethodForm
        submitting={busy}
        onSubmit={async (draft) => {
          setBusy(true);
          try {
            await add({
              companyId: workspace.managed._id,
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
