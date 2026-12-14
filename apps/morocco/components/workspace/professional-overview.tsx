"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { BriefcaseMedical, Inbox, MapPin, Route } from "lucide-react";
import { useTranslations } from "next-intl";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { ListingOwnerControls, ListingStatusNotice } from "@/components/workspace/listing-control";
import { ProviderFollowUpReminders } from "@/components/workspace/leads/provider-follow-up-reminders";
import { ListingLeadActivity, NewLeadMetric, useListingLeadOverview } from "@/components/workspace/listing-lead-overview";
import {
  ListingChecklistCard,
  ListingMetricCard,
  ListingPublicationCard,
  ListingVerificationCard,
  OverviewRow,
  overviewIconClass,
  useOverviewNameSummary,
} from "@/components/workspace/provider-overview-cards";
import { RecommendedChecklist } from "@/components/workspace/listing-presentation";
import { api } from "@/convex/_generated/api";
import { providerEditorHref, providerWorkspaceSectionHref } from "@/domain/account-navigation";
import {
  completenessPercent,
  hasLocalizedIntro,
  professionalCompleteness,
} from "@/domain/provider-completeness";
import { formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

export type ProfessionalWorkspace = NonNullable<FunctionReturnType<typeof api.professionals.selfService.getProfessionalWorkspaceBySlug>>;

export function ProfessionalOverview({ workspace, locale }: { workspace: ProfessionalWorkspace; locale: AppLocale }) {
  const t = useTranslations("provider");
  const summarizeNames = useOverviewNameSummary(locale);
  const { managed, membershipRole, membershipPermissions, services, locations, serviceAreas } = workspace;
  const canViewLeads = membershipRole !== null && membershipPermissions.includes("leads.manage");
  const isPrePublish =
    managed.profileStatus === "draft" || managed.profileStatus === "pending_review";
  const everPublished = managed.publishedAt !== undefined;
  const canEditListing =
    managed.profileStatus !== "archived" &&
    membershipPermissions.includes("listing.edit");
  const canSubmit = membershipPermissions.includes("listing.submit");
  const leadsHref = pathnames.workspaceProfessionalLeads(managed.slug);
  const submit = useMutation(api.professionals.selfService.submitMyProfessionalForReview);
  const withdraw = useMutation(api.professionals.selfService.withdrawMyProfessionalFromReview);
  const unpublish = useMutation(api.professionals.listingControl.unpublishMyProfessional);
  const archive = useMutation(api.professionals.listingControl.archiveMyProfessional);
  const deleteDraft = useMutation(api.professionals.listingControl.deleteMyDraftProfessional);
  const statusNotice = useQuery(
    api.professionals.listingControl.getMyProfessionalStatusNotice,
    membershipRole === null ? "skip" : { professionalId: managed._id },
  );
  const shouldLoadLeads = canViewLeads && (!isPrePublish || everPublished);
  const leads = useListingLeadOverview(shouldLoadLeads ? { kind: "professional", id: managed._id } : null);
  const locationNames = [...new Set(locations.map(({ city }) => catalogLabel(city, locale)))];
  const areaNames = [...new Set(serviceAreas.map(({ neighborhood, city, provincePrefecture, region }) =>
    catalogLabel(neighborhood ?? city ?? provincePrefecture ?? region, locale),
  ))];
  const customServices = managed.customServices ?? [];
  const allServiceNames = [
    ...services.map((service) => catalogLabel(service, locale)),
    ...customServices,
  ];
  const metrics = [
    { section: "services", icon: BriefcaseMedical, count: allServiceNames.length, detail: summarizeNames(allServiceNames) ?? t("emptyServices") },
    { section: "locations", icon: MapPin, count: locations.length, detail: summarizeNames(locationNames) ?? t("emptyLocations"), accent: "bg-[#eaf0fb] text-[#334e7a]" },
    { section: "coverage", icon: Route, count: serviceAreas.length, detail: summarizeNames(areaNames) ?? t("emptyServiceAreas"), accent: "bg-[#eeeaf7] text-[#554274]" },
  ] as const;

  const verificationCard = (
    <ListingVerificationCard
      href={providerWorkspaceSectionHref(pathnames.workspaceProfessional(managed.slug), "verification")}
      roleNote={membershipRole !== null && membershipRole !== "owner" ? t("listingOverview.verificationManagerNote") : undefined}
      status={managed.verificationStatus}
    />
  );

  const ownerControlsCard = membershipRole === "owner" ? (
    <ListingOwnerControls
      everPublished={everPublished}
      name={managed.displayName}
      onArchive={() => archive({ professionalId: managed._id })}
      onDelete={() => deleteDraft({ professionalId: managed._id })}
      onUnpublish={() => unpublish({ professionalId: managed._id })}
      status={managed.profileStatus}
    />
  ) : null;

  const metricCards = metrics.map(({ section, icon, count, detail, ...style }) => (
    <ListingMetricCard
      {...style}
      detail={detail}
      href={providerEditorHref("professional", managed.slug, section)}
      icon={icon}
      key={section}
      label={t(`nav.${section}`)}
      value={formatNumber(count, locale)}
    />
  ));

  return (
    <div className="@container grid min-w-0 gap-4 sm:gap-5">
      <ListingPublicationCard
        canSubmit={canSubmit}
        listing={managed}
        locale={locale}
        membershipRole={membershipRole}
        onReviewChange={(action) => (action === "submit" ? submit : withdraw)({ professionalId: managed._id })}
        publicHref={pathnames.professional(managed.slug)}
        secondaryAction={
          canEditListing
            ? {
                href: providerEditorHref("professional", managed.slug, "profile"),
                label: t("editActivityProfile"),
                variant: managed.profileStatus === "draft" ? "primary" : "secondary",
              }
            : undefined
        }
      />
      <ListingStatusNotice locale={locale} notice={membershipRole === null ? undefined : statusNotice} />

      {isPrePublish ? (
        <>
          <div className="grid min-w-0 items-start gap-4 sm:gap-5 @3xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
            <div className="grid min-w-0 gap-4 sm:gap-5">
              <ProfileReadinessCard areaNames={areaNames} locale={locale} locationNames={locationNames} workspace={workspace} />
              {/* Before a first publication the checklist already shows what is missing. */}
              {everPublished ? (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-3 sm:gap-4">
                  {metricCards}
                </div>
              ) : null}
            </div>

            <div className="grid min-w-0 gap-4 sm:gap-5">
              {verificationCard}
              {ownerControlsCard}
              {canViewLeads && !everPublished ? (
                <Card className="border-dashed border-[#c9dcd5] bg-[#fafcfb]">
                  <CardHeader className="flex items-center gap-3">
                    <span className={overviewIconClass}><Inbox aria-hidden="true" size={18} /></span>
                    <CardTitle>{t("listingOverview.leadsPendingPublicationTitle")}</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-2">
                    <p className="text-sm leading-relaxed text-[#50676b]">
                      {t("listingOverview.leadsPendingPublication")}
                    </p>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>

          {everPublished ? (
            <div className="grid min-w-0 gap-4 border-t border-[#dce9e3] pt-4 sm:gap-5">
              {canViewLeads && (
                <div className="grid max-w-sm">
                  <NewLeadMetric data={leads} href={leadsHref} />
                </div>
              )}
              {canViewLeads && <ProviderFollowUpReminders provider={{ kind: "professional", id: managed._id }} slug={managed.slug} />}
              <ListingLeadActivity canView={canViewLeads} data={leads} href={leadsHref} locale={locale} />
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-3 sm:gap-4">
            {canViewLeads && <NewLeadMetric data={leads} href={leadsHref} />}
            {metricCards}
          </div>

          <div className="grid min-w-0 items-start gap-4 sm:gap-5 @3xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
            <div className="grid min-w-0 gap-4 sm:gap-5">
              {canViewLeads && <ProviderFollowUpReminders provider={{ kind: "professional", id: managed._id }} slug={managed.slug} />}
              <ListingLeadActivity canView={canViewLeads} data={leads} href={leadsHref} locale={locale} />
            </div>

            <div className="grid min-w-0 gap-4 sm:gap-5">
              <ProfileReadinessCard areaNames={areaNames} locale={locale} locationNames={locationNames} workspace={workspace} />
              {verificationCard}
              {ownerControlsCard}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ProfileReadinessCard({ workspace, locale, locationNames, areaNames }: {
  workspace: ProfessionalWorkspace;
  locale: AppLocale;
  locationNames: string[];
  areaNames: string[];
}) {
  const t = useTranslations("provider");
  const { managed, professions, specialties, services, languages, locations, serviceAreas, contactMethods } = workspace;
  const activeContacts = contactMethods.filter(({ status }) => status === "active");
  const publicContacts = activeContacts.filter(({ isPublic }) => isPublic).length;
  const customProfessions = managed.customProfessions ?? [];
  const customSpecialties = managed.customSpecialties ?? [];
  const customServices = managed.customServices ?? [];
  const customLanguages = managed.customLanguages ?? [];
  const allServiceNames = [
    ...services.map((service) => catalogLabel(service, locale)),
    ...customServices,
  ];
  const allLanguageNames = [
    ...languages.map((language) => catalogLabel(language, locale)),
    ...customLanguages,
  ];
  const hasIntro = hasLocalizedIntro(managed);
  const checklist = professionalCompleteness({
    hasProfile: hasIntro,
    hasProfession: professions.length > 0 || customProfessions.length > 0,
    hasSpecialty: specialties.length > 0 || customSpecialties.length > 0,
    hasService: allServiceNames.length > 0,
    // Only a public contact appears on the published profile.
    hasContact: publicContacts > 0,
    hasPlace: locations.length > 0 || serviceAreas.length > 0,
  });
  const percent = completenessPercent(checklist);
  const summarizeNames = useOverviewNameSummary(locale);

  const profession = professions.find(({ isPrimary }) => isPrimary) ?? professions[0];
  const specialty = specialties.find(({ isPrimary }) => isPrimary) ?? specialties[0];
  const primaryProfessionLabel = profession ? catalogLabel(profession, locale) : customProfessions[0];
  const primarySpecialtyLabel = specialty ? catalogLabel(specialty, locale) : customSpecialties[0];
  const placeSummary = summarizeNames([...new Set([...locationNames, ...areaNames])]);

  const rows = {
    profile: { section: "profile", detail: t(hasIntro ? "professionalOverview.introAdded" : "professionalOverview.addIntro") },
    profession: { section: "profession", detail: primaryProfessionLabel ?? t("professionalOverview.addProfession") },
    specialty: { section: "profession", detail: primarySpecialtyLabel ?? t("professionalOverview.addSpecialty") },
    services: { section: "services", detail: summarizeNames(allServiceNames) ?? t("emptyServices") },
    contact: {
      section: "contacts",
      detail: activeContacts.length ? t("listingOverview.contactSummary", { publicCount: publicContacts, privateCount: activeContacts.length - publicContacts }) : t("emptyContacts"),
    },
    place: { section: locations.length || !serviceAreas.length ? "locations" : "coverage", detail: placeSummary ?? t("professionalOverview.addPlace") },
  } as const;

  const items = checklist.map(({ id, done }) => ({
    id,
    done,
    href: providerEditorHref("professional", managed.slug, rows[id].section),
    label: t(`professionalChecklist.${id}`),
    detail: rows[id].detail,
  }));

  return (
    <ListingChecklistCard defaultOpen={percent < 100} items={items} locale={locale}>
      <h3 className="mt-4 border-t border-[#e6edeb] pt-4 text-sm font-semibold">{t("professionalOverview.practiceDetails")}</h3>
      <ul className="-mx-2 mt-1 grid sm:grid-cols-2 sm:gap-x-4">
        <li className="sm:col-span-2">
          <OverviewRow
            detail={t("professionalOverview.practicalSummary")}
            href={providerEditorHref("professional", managed.slug, "practical")}
            label={t("nav.practical")}
          />
        </li>
        <li><OverviewRow href={providerEditorHref("professional", managed.slug, "languages")} label={t("nav.languages")} detail={summarizeNames(allLanguageNames) ?? t("emptyLanguages")} /></li>
        <li><OverviewRow href={providerEditorHref("professional", managed.slug, "locations")} label={t("nav.locations")} detail={summarizeNames(locationNames) ?? t("emptyLocations")} /></li>
        <li><OverviewRow href={providerEditorHref("professional", managed.slug, "coverage")} label={t("nav.coverage")} detail={summarizeNames(areaNames) ?? t("emptyServiceAreas")} /></li>
        <li><OverviewRow href={providerEditorHref("professional", managed.slug, "affiliations")} label={t("nav.affiliations")} /></li>
      </ul>
      <RecommendedChecklist slug={managed.slug} target={{ kind: "professional", professionalId: managed._id }} />
    </ListingChecklistCard>
  );
}
