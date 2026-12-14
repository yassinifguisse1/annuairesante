import type { FunctionReturnType } from "convex/server";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { PublicContactList } from "@/components/public-profile/public-contact-list";
import { AdminProfessionalEditor } from "@/components/workspace/admin-listing-editor";
import { AdminListingMembers } from "@/components/workspace/admin-listing-members";
import { AdminListingStatusActions } from "@/components/workspace/admin-listing-status-actions";
import { AdminListingFact, AdminListingSummary } from "@/components/workspace/admin-listing-summary";
import { AdminListingTabs } from "@/components/workspace/admin-listing-tabs";
import { AdminPageHeading, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { ProviderAdminHistory } from "@/components/workspace/provider-admin-history";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type { api } from "@/convex/_generated/api";
import type { AdminListingSection } from "@/domain/admin-listing";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

type Profile = NonNullable<FunctionReturnType<typeof api.professionals.queries.getProfessionalOverviewAdmin>>;

function FactNames({ label, items }: Readonly<{ label: string; items: { name: string | null }[] }>) {
  const names = items.flatMap(({ name }) => name ? [name] : []);
  return names.length > 0 && <AdminListingFact label={label}><bdi>{names.join(" · ")}</bdi></AdminListingFact>;
}

export async function ProfessionalAdminDetail({ professional, locale, section }: Readonly<{
  professional: Profile;
  locale: AppLocale;
  section: AdminListingSection<"professional">;
}>) {
  const [t, table, listing, admin] = await Promise.all([
    getTranslations({ locale, namespace: "professionalAdminDetail" }),
    getTranslations({ locale, namespace: "adminListingsTable" }),
    getTranslations({ locale, namespace: "professionals.admin" }),
    getTranslations({ locale, namespace: "workspace.admin.sections" }),
  ]);

  return (
    <div className="grid min-w-0 gap-5">
      <Link
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]"
        href={professional.canBrowsePublished
          ? { pathname: pathnames.workspaceAdminProfessionals, query: { view: "published" } }
          : pathnames.workspace.admin}
      >
        <ArrowLeft aria-hidden="true" className="rtl:rotate-180" size={17} />
        {professional.canBrowsePublished ? t("back") : admin("overview")}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminPageHeading title={professional.displayName} {...(professional.headline ? { description: professional.headline } : {})} />
        {professional.profileStatus === "published" && (
          <Link className={secondaryButtonClassName} href={pathnames.professional(professional.slug)} prefetch={false} rel="noopener noreferrer" target="_blank">
            {listing("viewPublicProfile")}
            <span className="sr-only"> · {table("opensNewTab")}</span>
            <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
          </Link>
        )}
      </div>

      <AdminListingTabs
        canEdit
        canManageMembers={professional.canManageMembers}
        section={section}
        slug={professional.slug}
        type="professional"
      />

      {section === "members" ? (
        professional.canManageMembers && (
          <AdminListingMembers name={professional.displayName} target={{ type: "professional", id: professional.professionalId }} />
        )
      ) : section !== "overview" ? (
        <AdminProfessionalEditor section={section} slug={professional.slug} />
      ) : (
        <ProfessionalOverview locale={locale} professional={professional} />
      )}
    </div>
  );
}

async function ProfessionalOverview({ professional, locale }: Readonly<{ professional: Profile; locale: AppLocale }>) {
  const [t, profile] = await Promise.all([
    getTranslations({ locale, namespace: "professionalAdminDetail" }),
    getTranslations({ locale, namespace: "profile" }),
  ]);

  return (
    <>
      <AdminListingSummary listing={professional} locale={locale} />

      {professional.canBrowsePublished && (
        <AdminListingStatusActions
          name={professional.displayName}
          publicationRevision={professional.publicationRevision}
          status={professional.profileStatus}
          target={{ type: "professional", id: professional.professionalId }}
        />
      )}

      <section aria-labelledby="professional-listing-profile" className={`${adminReviewPanelClass} grid gap-4 p-4 sm:p-6`}>
        <h2 className="text-lg font-semibold text-[#172e32]" id="professional-listing-profile">{t("profile")}</h2>
        {professional.bio && (
          <p className="max-w-prose text-sm leading-6 whitespace-pre-wrap text-[#345459] wrap-anywhere" dir="auto">{professional.bio}</p>
        )}
        <dl className="grid gap-4 sm:grid-cols-2">
          <FactNames items={professional.professions} label={profile("professions")} />
          <FactNames items={professional.specialties} label={profile("specialties")} />
          <FactNames items={professional.services} label={profile("services")} />
          <FactNames items={professional.languages} label={profile("languages")} />
          <FactNames items={professional.serviceAreas.map((area) => ({ name: area.neighborhood?.name ?? area.city?.name ?? area.provincePrefecture?.name ?? area.region.name }))} label={profile("serviceAreas")} />
          <FactNames items={professional.affiliations.map(({ displayName }) => ({ name: displayName }))} label={profile("affiliations")} />
          {professional.locations.length > 0 && (
            <AdminListingFact label={profile("physicalLocations")}>
              <ul className="grid gap-1.5">
                {professional.locations.map((location, index) => {
                  const address = [location.addressLine1, location.addressLine2, location.postalCode, location.city.name].filter(Boolean).join(", ");
                  return <li key={`${address}:${index}`}><bdi>{address}</bdi></li>;
                })}
              </ul>
            </AdminListingFact>
          )}
          {professional.contactMethods.length > 0 && (
            <AdminListingFact label={profile("publicContacts")}>
              <PublicContactList
                contacts={professional.contactMethods}
                labels={{ phone: profile("phone"), whatsapp: profile("whatsapp"), email: profile("email"), website: profile("website") }}
              />
            </AdminListingFact>
          )}
        </dl>
      </section>

      {professional.historyKinds.length > 0 && (
        <ProviderAdminHistory kinds={professional.historyKinds} target={{ professionalId: professional.professionalId }} />
      )}
    </>
  );
}
