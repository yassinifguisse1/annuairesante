"use client";

import { useMutation, useQuery } from "convex/react";
import { ExternalLink } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { catalogLabel } from "@/components/workspace/catalog-label";
import {
  AdminEmptyState,
  AdminOperationsHeader,
  AdminQueueLoading,
  AdminStatusBadge,
  adminOperationsSurface,
} from "@/components/workspace/admin-operations-ui";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { formatDate } from "@/i18n/format";
import { isSupportedLocale, type AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

function resolveLocale(value: string): AppLocale {
  return isSupportedLocale(value) ? value : "fr";
}

export function AdminProfessionalDetailPage({
  slug,
  canPublish,
  canReviewVerification,
}: {
  slug: string;
  canPublish: boolean;
  canReviewVerification: boolean;
}) {
  const t = useTranslations("adminProviders");
  const locale = resolveLocale(useLocale());
  const record = useQuery(api.adminProviders.queries.getAdminProfessionalBySlug, { slug });
  if (record === undefined) return <AdminQueueLoading label={t("loading")} />;
  if (record === null) {
    return <AdminEmptyState action={<Link className={secondaryButtonClassName} href={pathnames.workspaceAdminProfessionals}>{t("backToProfessionals")}</Link>} description={t("notFoundDescription")} title={t("notFoundTitle")} />;
  }
  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="grid gap-5">
        <AdminOperationsHeader
          description={record.headlineEn ?? record.headlineFr ?? record.headlineAr ?? t("professionalsLead")}
          eyebrow={t("professionalsEyebrow")}
          title={record.displayName}
        />
        <div className="flex flex-wrap gap-2">
          <AdminStatusBadge status={record.profileStatus}>{t(`status.${record.profileStatus}`)}</AdminStatusBadge>
          <AdminStatusBadge status={record.verificationStatus}>{t(`verificationStatus.${record.verificationStatus}`)}</AdminStatusBadge>
        </div>
        <Section title={t("overview")}>
          <Fact label={t("profession")} value={record.professions.map((item) => catalogLabel(item, locale)).join(", ") || t("none")} />
          <Fact label={t("specialties")} value={record.specialties.map((item) => catalogLabel(item, locale)).join(", ") || t("none")} />
          <Fact label={t("languages")} value={record.languages.map((item) => catalogLabel(item, locale)).join(", ") || t("none")} />
          <Fact label={t("created")} value={formatDate(record.createdAt, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })} />
        </Section>
        <Section title={t("services")}>
          <ChipList empty={t("none")} items={record.services.map((item) => catalogLabel(item, locale))} />
        </Section>
        <Section title={t("locations")}>
          {record.locations.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.locations.map((location) => (
            <p className="text-sm text-[#29464b]" key={`${location.addressLine1}-${location.city.slug}`}>{location.addressLine1} · {catalogLabel(location.city, locale)}</p>
          ))}
        </Section>
        <Section title={t("serviceAreas")}>
          {record.serviceAreas.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.serviceAreas.map((area, index) => (
            <p className="text-sm text-[#29464b]" key={`${area.scopeLevel}-${index}`}>{[area.region, area.provincePrefecture, area.city, area.neighborhood].filter(Boolean).map((item) => catalogLabel(item!, locale)).join(" · ")}</p>
          ))}
        </Section>
        <Section title={t("contacts")}>
          {record.contacts.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.contacts.map((contact) => (
            <p className="text-sm text-[#29464b]" dir="ltr" key={`${contact.type}-${contact.value}`}>{contact.type}: {contact.value}</p>
          ))}
        </Section>
        <Section title={t("affiliations")}>
          {record.affiliations.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.affiliations.map((item) => (
            <p className="text-sm text-[#29464b]" key={item.slug}>{item.displayName}</p>
          ))}
        </Section>
      </div>
      <aside className={`${adminOperationsSurface} grid h-fit gap-4 p-4`}>
        <div>
          <h2 className="text-sm font-[740] text-[#1b3034]">{t("publication")}</h2>
          <p className="mt-1"><AdminStatusBadge status={record.profileStatus}>{t(`status.${record.profileStatus}`)}</AdminStatusBadge></p>
        </div>
        <div>
          <h2 className="text-sm font-[740] text-[#1b3034]">{t("verification")}</h2>
          <p className="mt-1"><AdminStatusBadge status={record.verificationStatus}>{t(`verificationStatus.${record.verificationStatus}`)}</AdminStatusBadge></p>
          {canReviewVerification ? <Link className={`${secondaryButtonClassName} mt-3`} href={pathnames.workspaceAdminVerification}>{t("verificationQueue")}</Link> : null}
        </div>
        <div>
          <h2 className="text-sm font-[740] text-[#1b3034]">{t("publicVisibility")}</h2>
          <p className="mt-1 text-sm text-[#526b6f]">{record.isPubliclyListed ? t("listed") : t("notListed")}</p>
          {record.isPubliclyListed ? (
            <Link className={`${secondaryButtonClassName} mt-3`} href={pathnames.professional(record.slug)}>
              {t("viewPublicProfile")}
              <ExternalLink aria-hidden="true" size={14} />
            </Link>
          ) : (
            <p className="mt-2 text-xs text-[#60777b]">{t("unpublishedPublic")}</p>
          )}
        </div>
        {canPublish ? (
          <ProviderModeration
            name={record.displayName}
            professionalId={record.id}
            profileStatus={record.profileStatus}
          />
        ) : null}
        <Link className={secondaryButtonClassName} href={pathnames.workspaceAdminProfessionals}>{t("backToProfessionals")}</Link>
      </aside>
    </div>
  );
}

export function AdminCompanyDetailPage({
  slug,
  canPublish,
  canReviewVerification,
}: {
  slug: string;
  canPublish: boolean;
  canReviewVerification: boolean;
}) {
  const t = useTranslations("adminProviders");
  const locale = resolveLocale(useLocale());
  const record = useQuery(api.adminProviders.queries.getAdminCompanyBySlug, { slug });
  if (record === undefined) return <AdminQueueLoading label={t("loading")} />;
  if (record === null) {
    return <AdminEmptyState action={<Link className={secondaryButtonClassName} href={pathnames.workspaceAdminCompanies}>{t("backToCompanies")}</Link>} description={t("notFoundDescription")} title={t("notFoundTitle")} />;
  }
  return (
    <div className="mx-auto grid w-full max-w-[86rem] gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="grid gap-5">
        <AdminOperationsHeader description={record.headlineEn ?? record.headlineFr ?? record.headlineAr ?? t("companiesLead")} eyebrow={t("companiesEyebrow")} title={record.displayName} />
        <div className="flex flex-wrap gap-2">
          <AdminStatusBadge status={record.profileStatus}>{t(`status.${record.profileStatus}`)}</AdminStatusBadge>
          <AdminStatusBadge status={record.verificationStatus}>{t(`verificationStatus.${record.verificationStatus}`)}</AdminStatusBadge>
        </div>
        <Section title={t("overview")}>
          <Fact label={t("category")} value={record.categories.map((item) => catalogLabel(item, locale)).join(", ") || t("none")} />
          <Fact label={t("created")} value={formatDate(record.createdAt, locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Casablanca" })} />
        </Section>
        <Section title={t("branches")}>
          {record.branches.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.branches.map((branch) => (
            <p className="text-sm text-[#29464b]" key={`${branch.location.addressLine1}-${branch.location.city.slug}`}>
              {branch.branchLabel ?? catalogLabel(branch.location.city, locale)} · {branch.isPublic ? t("publicBranch") : t("privateBranch")}
            </p>
          ))}
        </Section>
        <Section title={t("services")}><ChipList empty={t("none")} items={record.services.map((item) => catalogLabel(item, locale))} /></Section>
        <Section title={t("equipment")}><ChipList empty={t("none")} items={record.equipment.map((item) => catalogLabel(item, locale))} /></Section>
        <Section title={t("serviceAreas")}>
          {record.serviceAreas.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.serviceAreas.map((area, index) => (
            <p className="text-sm text-[#29464b]" key={`${area.scopeLevel}-${index}`}>{[area.region, area.city].filter(Boolean).map((item) => catalogLabel(item!, locale)).join(" · ")}</p>
          ))}
        </Section>
        <Section title={t("contacts")}>
          {record.contacts.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.contacts.map((contact) => (
            <p className="text-sm text-[#29464b]" dir="ltr" key={`${contact.type}-${contact.value}`}>{contact.type}: {contact.value}</p>
          ))}
        </Section>
        <Section title={t("affiliations")}>
          {record.affiliations.length === 0 ? <p className="text-sm text-[#60777b]">{t("none")}</p> : record.affiliations.map((item) => (
            <p className="text-sm text-[#29464b]" key={item.slug}>{item.displayName}</p>
          ))}
        </Section>
      </div>
      <aside className={`${adminOperationsSurface} grid h-fit gap-4 p-4`}>
        <div>
          <h2 className="text-sm font-[740] text-[#1b3034]">{t("publication")}</h2>
          <p className="mt-1"><AdminStatusBadge status={record.profileStatus}>{t(`status.${record.profileStatus}`)}</AdminStatusBadge></p>
        </div>
        <div>
          <h2 className="text-sm font-[740] text-[#1b3034]">{t("verification")}</h2>
          <p className="mt-1"><AdminStatusBadge status={record.verificationStatus}>{t(`verificationStatus.${record.verificationStatus}`)}</AdminStatusBadge></p>
          {canReviewVerification ? <Link className={`${secondaryButtonClassName} mt-3`} href={pathnames.workspaceAdminVerification}>{t("verificationQueue")}</Link> : null}
        </div>
        <div>
          <h2 className="text-sm font-[740] text-[#1b3034]">{t("publicVisibility")}</h2>
          <p className="mt-1 text-sm text-[#526b6f]">{record.isPubliclyListed ? t("listed") : t("notListed")}</p>
          {record.isPubliclyListed ? (
            <Link className={`${secondaryButtonClassName} mt-3`} href={pathnames.company(record.slug)}>
              {t("viewPublicProfile")}
              <ExternalLink aria-hidden="true" size={14} />
            </Link>
          ) : (
            <p className="mt-2 text-xs text-[#60777b]">{t("unpublishedPublic")}</p>
          )}
        </div>
        {canPublish ? (
          <ProviderModeration
            companyId={record.id}
            name={record.displayName}
            profileStatus={record.profileStatus}
          />
        ) : null}
        <Link className={secondaryButtonClassName} href={pathnames.workspaceAdminCompanies}>{t("backToCompanies")}</Link>
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={`${adminOperationsSurface} grid gap-3 p-4`}>
      <h2 className="text-base font-[740] text-[#1b3034]">{title}</h2>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <p className="text-sm text-[#29464b]"><span className="font-[740] text-[#60777b]">{label}: </span>{value}</p>
  );
}

function ChipList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-[#60777b]">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li className="rounded-full bg-[#eef6f4] px-3 py-1 text-xs font-[700] text-[#09645f]" key={item}>{item}</li>
      ))}
    </ul>
  );
}

function ProviderModeration({
  name,
  professionalId,
  companyId,
  profileStatus,
}: {
  name: string;
  professionalId?: string;
  companyId?: string;
  profileStatus: "draft" | "pending_review" | "published" | "suspended" | "archived";
}) {
  const t = useTranslations("adminProviders");
  const publishProfessional = useMutation(api.professionals.mutations.publishProfessional);
  const suspendProfessional = useMutation(api.professionals.mutations.suspendProfessional);
  const archiveProfessional = useMutation(api.professionals.mutations.archiveProfessional);
  const publishCompany = useMutation(api.companies.mutations.publishCompany);
  const suspendCompany = useMutation(api.companies.mutations.suspendCompany);
  const archiveCompany = useMutation(api.companies.mutations.archiveCompany);
  const [error, setError] = useState<string | null>(null);

  async function run(action: "publish" | "suspend" | "archive") {
    setError(null);
    try {
      if (professionalId) {
        const id = professionalId as never;
        if (action === "publish") await publishProfessional({ professionalId: id });
        if (action === "suspend") await suspendProfessional({ professionalId: id });
        if (action === "archive") await archiveProfessional({ professionalId: id });
      }
      if (companyId) {
        const id = companyId as never;
        if (action === "publish") await publishCompany({ companyId: id });
        if (action === "suspend") await suspendCompany({ companyId: id });
        if (action === "archive") await archiveCompany({ companyId: id });
      }
    } catch (caught) {
      const code = getConvexErrorCode(caught);
      setError(code === "FORBIDDEN" ? t("errors.forbidden") : t("errors.generic"));
    }
  }

  return (
    <div className="grid gap-2">
      {profileStatus === "pending_review" || profileStatus === "draft" || profileStatus === "suspended" ? (
        <ApprovalDialog
          cancelLabel={t("cancel")}
          confirmLabel={t("confirmPublish")}
          description={t("publishDialogDescription", { name })}
          onConfirm={() => run("publish")}
          title={t("publishDialogTitle")}
          triggerLabel={t("publish")}
        />
      ) : null}
      {profileStatus !== "suspended" && profileStatus !== "archived" ? (
        <ApprovalDialog
          cancelLabel={t("cancel")}
          confirmLabel={t("confirmSuspend")}
          description={t("suspendDialogDescription", { name })}
          onConfirm={() => run("suspend")}
          title={t("suspendDialogTitle")}
          triggerLabel={t("suspend")}
        />
      ) : null}
      {profileStatus !== "archived" ? (
        <ApprovalDialog
          cancelLabel={t("cancel")}
          confirmLabel={t("confirmArchive")}
          description={t("archiveDialogDescription", { name })}
          onConfirm={() => run("archive")}
          title={t("archiveDialogTitle")}
          triggerLabel={t("archive")}
        />
      ) : null}
      {error ? <p className="text-xs font-semibold text-[#9b2c2c]">{error}</p> : null}
    </div>
  );
}
