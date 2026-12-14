import type { FunctionReturnType } from "convex/server";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { AdminCompanyEditor } from "@/components/workspace/admin-listing-editor";
import { AdminListingMembers } from "@/components/workspace/admin-listing-members";
import { AdminListingStatusActions } from "@/components/workspace/admin-listing-status-actions";
import { AdminListingSummary } from "@/components/workspace/admin-listing-summary";
import { AdminListingTabs } from "@/components/workspace/admin-listing-tabs";
import { AdminPageHeading, adminReviewPanelClass } from "@/components/workspace/admin-review-ui";
import { CompanyPublishAction } from "@/components/workspace/company-publish-action";
import { ProviderAdminHistory } from "@/components/workspace/provider-admin-history";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import type { api } from "@/convex/_generated/api";
import type { AdminListingSection } from "@/domain/admin-listing";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

type CompanyReview = NonNullable<FunctionReturnType<typeof api.companies.queries.getCompanyPublicationReviewBySlug>>;
type ProfileLabels = Awaited<ReturnType<typeof getTranslations<"companyProfile">>>;

function ReviewSection({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section className={`${adminReviewPanelClass} grid content-start gap-3 p-4 sm:p-5`}>
      <h2 className="text-base font-semibold text-[#172e32]">{title}</h2>
      {children}
    </section>
  );
}

function NameList({ entries }: Readonly<{ entries: readonly { slug: string; name: string | null }[] }>) {
  return (
    <ul className="list-disc space-y-1 ps-5 text-sm text-[#345459]">
      {entries.map((item) => item.name && <li className="wrap-anywhere" key={item.slug}><bdi>{item.name}</bdi></li>)}
    </ul>
  );
}

function ContactList({ contacts, labels }: Readonly<{ contacts: CompanyReview["contactMethods"]; labels: ProfileLabels }>) {
  if (contacts.length === 0) return null;
  return (
    <dl className="grid gap-1.5 text-sm text-[#345459]">
      {contacts.map(({ type, value }) => (
        <div className="flex flex-wrap gap-x-2" key={`${type}:${value}`}>
          <dt className="font-semibold">{labels(type)}</dt>
          <dd className="min-w-0 wrap-anywhere"><bdi>{value}</bdi></dd>
        </div>
      ))}
    </dl>
  );
}

function PublicCompanyFacts({ company, labels }: Readonly<{ company: CompanyReview; labels: ProfileLabels }>) {
  const categories = company.categories.filter((item) => item.name);
  const services = [
    ...company.services.filter((item) => item.name),
    ...company.customServices.map((name) => ({ slug: `custom:${name}`, name })),
  ];
  const equipment = company.equipment.filter((item) => item.name);
  const areas = company.serviceAreas.map(({ neighborhood, city, provincePrefecture, region }) => ({
    slug: (neighborhood ?? city ?? provincePrefecture ?? region).slug,
    name: neighborhood?.name ?? city?.name ?? provincePrefecture?.name ?? region.name,
  })).filter((item) => item.name);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {categories.length > 0 && (
        <ReviewSection title={labels("categories")}><NameList entries={categories} /></ReviewSection>
      )}
      {services.length > 0 && (
        <ReviewSection title={labels("services")}><NameList entries={services} /></ReviewSection>
      )}
      {equipment.length > 0 && (
        <ReviewSection title={labels("equipment")}>
          <ul className="grid gap-2 text-sm text-[#345459]">
            {equipment.map((item) => (
              <li className="rounded-lg bg-[#f4f8f7] px-3 py-2" key={item.productSlug}>
                <p className="font-semibold wrap-anywhere"><bdi>{item.name}</bdi></p>
                <p className="mt-1 text-[#50676b]">{[
                  item.offersSale && labels("sale"),
                  item.offersRental && labels("rental"),
                  item.offersDelivery && labels("delivery"),
                  item.offersInstallation && labels("installation"),
                  item.offersMaintenance && labels("maintenance"),
                ].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        </ReviewSection>
      )}
      {company.contactMethods.length > 0 && (
        <ReviewSection title={labels("publicContacts")}><ContactList contacts={company.contactMethods} labels={labels} /></ReviewSection>
      )}
      {company.branches.length > 0 && (
        <ReviewSection title={labels("branches")}>
          <ul className="grid gap-3 text-sm text-[#345459]">
            {company.branches.map(({ branchLabel, location, contactMethods, isPrimary }) => (
              <li className="grid gap-1 rounded-lg bg-[#f4f8f7] p-3" key={JSON.stringify([location, branchLabel])}>
                {branchLabel && <p className="font-semibold wrap-anywhere"><bdi>{branchLabel}</bdi></p>}
                <p className="wrap-anywhere" dir="auto">{[
                  location.addressLine1, location.addressLine2, location.postalCode, location.city.name,
                ].filter(Boolean).join(", ")}</p>
                {isPrimary && <p className="text-xs font-semibold text-[#50676b]">{labels("primaryBranch")}</p>}
                <ContactList contacts={contactMethods} labels={labels} />
              </li>
            ))}
          </ul>
        </ReviewSection>
      )}
      {areas.length > 0 && (
        <ReviewSection title={labels("serviceAreas")}><NameList entries={areas} /></ReviewSection>
      )}
      {company.affiliations.length > 0 && (
        <ReviewSection title={labels("affiliatedProfessionals")}>
          <NameList entries={company.affiliations.map(({ slug, displayName }) => ({ slug, name: displayName }))} />
        </ReviewSection>
      )}
    </div>
  );
}

export async function CompanyPublicationDetail({ company, locale, returnToPublished, section }: Readonly<{
  company: CompanyReview;
  locale: AppLocale;
  returnToPublished: boolean;
  section: AdminListingSection<"company">;
}>) {
  const [t, labels, tableLabels] = await Promise.all([
    getTranslations({ locale, namespace: "companyPublication" }),
    getTranslations({ locale, namespace: "companyProfile" }),
    getTranslations({ locale, namespace: "adminListingsTable" }),
  ]);
  const profileStatus = company.profileStatus;
  const backToPublished = returnToPublished && company.canBrowsePublished;
  const query: Record<string, string> = backToPublished ? { view: "published" } : {};

  return (
    <div className="grid min-w-0 gap-5">
      <Link
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]"
        href={{
          pathname: pathnames.workspaceAdminCompanies,
          query: backToPublished ? { view: "published" } : undefined,
        }}
      >
        <ArrowLeft aria-hidden="true" className="rtl:rotate-180" size={17} />
        {t(backToPublished ? "backToPublished" : "backToQueue")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4 [&_h1]:wrap-anywhere">
        <AdminPageHeading title={company.displayName} {...(company.headline ? { description: company.headline } : {})} />
        {profileStatus === "pending_review" && (
          <CompanyPublishAction companyId={company.companyId} locale={locale} name={company.displayName} revision={company.revision} />
        )}
        {profileStatus === "published" && (
          <Link className={secondaryButtonClassName} href={pathnames.company(company.slug)} prefetch={false} rel="noopener noreferrer" target="_blank">
            {t("viewPublished")}
            <span className="sr-only"> · {tableLabels("opensNewTab")}</span>
            <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
          </Link>
        )}
      </div>

      <AdminListingTabs
        canEdit={company.canBrowsePublished}
        canManageMembers={company.canManageMembers}
        query={query}
        section={section}
        slug={company.slug}
        type="company"
      />

      {section === "members" ? (
        company.canManageMembers && (
          <AdminListingMembers name={company.displayName} target={{ type: "company", id: company.companyId }} />
        )
      ) : section !== "overview" && company.canBrowsePublished ? (
        <AdminCompanyEditor query={query} section={section} slug={company.slug} />
      ) : (
        <CompanyOverview company={company} labels={labels} locale={locale} t={t} />
      )}
    </div>
  );
}

function CompanyOverview({ company, labels, locale, t }: Readonly<{
  company: CompanyReview;
  locale: AppLocale;
  labels: ProfileLabels;
  t: Awaited<ReturnType<typeof getTranslations<"companyPublication">>>;
}>) {
  return (
    <>
      <AdminListingSummary listing={company} locale={locale} />

      <AdminListingStatusActions
        allowPublish={company.profileStatus !== "pending_review"}
        name={company.displayName}
        status={company.profileStatus}
        target={{ type: "company", id: company.companyId }}
      />

      <ReviewSection title={t("publicProfile")}>
        <p className="text-sm text-[#50676b]">{t("reviewLocale")}</p>
        {company.description && <p className="max-w-prose text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere" dir="auto">{company.description}</p>}
        {!company.headline && !company.description && <p className="text-sm text-[#50676b]">{t("noNarrative")}</p>}
      </ReviewSection>
      <PublicCompanyFacts company={company} labels={labels} />
      {company.historyKinds.length > 0 && (
        <ProviderAdminHistory kinds={company.historyKinds} target={{ companyId: company.companyId }} />
      )}
    </>
  );
}
