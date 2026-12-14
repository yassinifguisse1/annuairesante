"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { BriefcaseMedical, MapPin, Package } from "lucide-react";
import { useTranslations } from "next-intl";

import { useAccountWorkspace } from "@/components/workspace/account-workspace-shell";
import { catalogLabel } from "@/components/workspace/catalog-label";
import { ListingOwnerControls, ListingStatusNotice } from "@/components/workspace/listing-control";
import { ProviderFollowUpReminders } from "@/components/workspace/leads/provider-follow-up-reminders";
import { ListingLeadActivity, NewLeadMetric, useListingLeadOverview } from "@/components/workspace/listing-lead-overview";
import {
  ListingChecklistCard,
  ListingMetricCard,
  ListingPublicationCard,
  ListingVerificationCard,
  useOverviewNameSummary,
} from "@/components/workspace/provider-overview-cards";
import { RecommendedChecklist } from "@/components/workspace/listing-presentation";
import { api } from "@/convex/_generated/api";
import { providerEditorHref, providerWorkspaceSectionHref } from "@/domain/account-navigation";
import { companyCompleteness } from "@/domain/provider-completeness";
import { formatNumber } from "@/i18n/format";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

type CompanyWorkspace = NonNullable<FunctionReturnType<typeof api.companies.selfService.getCompanyWorkspaceBySlug>>;

export function CompanyOverview({ workspace, locale }: { workspace: CompanyWorkspace; locale: AppLocale }) {
  const t = useTranslations("provider");
  const summarizeNames = useOverviewNameSummary(locale);
  const { activities } = useAccountWorkspace();
  const { managed, membershipRole, membershipPermissions, categories, services, equipment, branches, serviceAreas, contactMethods } = workspace;
  const hasCrmPermission =
    membershipPermissions.includes("leads.manage") ||
    membershipPermissions.includes("leads.assigned");
  const canViewLeads =
    hasCrmPermission &&
    activities.some((activity) => activity.type === "company" && activity.slug === managed.slug && activity.canViewLeads && activity.canManageListing);
  const canSubmit = membershipPermissions.includes("listing.submit");
  const leadsHref = pathnames.workspaceCompanyLeads(managed.slug);
  const submit = useMutation(api.companies.selfService.submitMyCompanyForReview);
  const withdraw = useMutation(api.companies.selfService.withdrawMyCompanyFromReview);
  const unpublish = useMutation(api.companies.listingControl.unpublishMyCompany);
  const archive = useMutation(api.companies.listingControl.archiveMyCompany);
  const deleteDraft = useMutation(api.companies.listingControl.deleteMyDraftCompany);
  const statusNotice = useQuery(
    api.companies.listingControl.getMyCompanyStatusNotice,
    membershipRole === null ? "skip" : { companyId: managed._id },
  );
  const leads = useListingLeadOverview(canViewLeads ? { kind: "company", id: managed._id } : null);

  const serviceNames = [
    ...services.map((service) => catalogLabel(service, locale)),
    ...(managed.customServices ?? []),
  ];
  const activeBranches = branches.filter(({ status }) => status === "active");
  const publicContacts = contactMethods.filter(({ status, isPublic }) => status === "active" && isPublic).length;
  const primaryCategory = categories.find(({ isPrimary }) => isPrimary) ?? categories[0];
  const hasIntro = Boolean(managed.headlineFr || managed.descriptionFr);
  const checklist = companyCompleteness({
    hasProfile: hasIntro,
    hasCategory: categories.length > 0,
    hasOffer: serviceNames.length > 0 || equipment.length > 0,
    hasContact: publicContacts > 0,
    hasPlace: activeBranches.length > 0 || serviceAreas.length > 0,
  });

  const branchNames = activeBranches
    .sort((left, right) => Number(right.isPrimary) - Number(left.isPrimary))
    .map(({ branchLabel, city }) => branchLabel?.trim() || catalogLabel(city, locale));
  const areaNames = serviceAreas.map(({ neighborhood, city, provincePrefecture, region }) =>
    catalogLabel(neighborhood ?? city ?? provincePrefecture ?? region, locale),
  );
  const placeSummary = summarizeNames([...new Set([...branchNames, ...areaNames])]);
  const rows = {
    profile: { section: "profile", detail: t(hasIntro ? "companyOverview.introAdded" : "companyOverview.addIntro") },
    category: { section: "categories", detail: primaryCategory ? catalogLabel(primaryCategory, locale) : t("emptyCategories") },
    offer: {
      section: equipment.length && !serviceNames.length ? "equipment" : "services",
      detail: serviceNames.length || equipment.length
        ? t("companyOverview.offerSummary", { services: serviceNames.length, equipment: equipment.length })
        : t("companyOverview.addOffer"),
    },
    contact: { section: "contacts", detail: t("companyOverview.publicContacts", { count: publicContacts }) },
    place: { section: activeBranches.length || !serviceAreas.length ? "branches" : "coverage", detail: placeSummary ?? t("companyOverview.addPlace") },
  } as const;

  const items = checklist.map(({ id, done }) => ({
    id,
    done,
    label: t(`companyChecklist.${id}`),
    detail: rows[id].detail,
    href: providerEditorHref("company", managed.slug, rows[id].section),
  }));
  const operations = [
    { section: "services", icon: BriefcaseMedical, count: serviceNames.length, detail: summarizeNames(serviceNames) ?? t("emptyServices") },
    { section: "equipment", icon: Package, count: equipment.length, detail: summarizeNames(equipment.map((entry) => catalogLabel(entry, locale))) ?? t("emptyEquipment"), accent: "bg-[#eeeaf7] text-[#554274]" },
    { section: "branches", icon: MapPin, count: activeBranches.length, detail: summarizeNames(branchNames) ?? t("companyOverview.emptyActiveBranches"), accent: "bg-[#eaf0fb] text-[#334e7a]" },
  ] as const;

  // Before a first publication there is nothing to count: the checklist leads.
  const isFirstDraft =
    managed.publishedAt === undefined &&
    (managed.profileStatus === "draft" || managed.profileStatus === "pending_review");
  const checklistCard = (
    <ListingChecklistCard defaultOpen={isFirstDraft} items={items} locale={locale}>
      <RecommendedChecklist slug={managed.slug} target={{ kind: "company", companyId: managed._id }} />
    </ListingChecklistCard>
  );

  return (
    <div className="@container grid min-w-0 gap-4 sm:gap-5">
      <ListingPublicationCard
        canSubmit={canSubmit}
        listing={managed}
        locale={locale}
        membershipCustomRoleName={workspace.membershipCustomRoleName}
        membershipRole={membershipRole}
        onReviewChange={(action) => (action === "submit" ? submit : withdraw)({ companyId: managed._id })}
        publicHref={pathnames.company(managed.slug)}
      />
      <ListingStatusNotice locale={locale} notice={membershipRole === null ? undefined : statusNotice} />

      {isFirstDraft ? null : <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-3 sm:gap-4">
        {canViewLeads && <NewLeadMetric data={leads} href={leadsHref} />}
        {operations.map(({ section, icon, count, detail, ...style }) => (
          <ListingMetricCard
            {...style}
            detail={detail}
            href={providerEditorHref("company", managed.slug, section)}
            icon={icon}
            key={section}
            label={t(`nav.${section}`)}
            value={formatNumber(count, locale)}
          />
        ))}
      </div>}

      <div className="grid min-w-0 items-start gap-4 sm:gap-5 @3xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4 sm:gap-5">
          {isFirstDraft ? checklistCard : (
            <>
              {canViewLeads && <ProviderFollowUpReminders provider={{ kind: "company", id: managed._id }} slug={managed.slug} />}
              <ListingLeadActivity canView={canViewLeads} data={leads} href={leadsHref} locale={locale} />
            </>
          )}
        </div>
        <div className="grid min-w-0 gap-4 sm:gap-5">
          {isFirstDraft ? null : checklistCard}
          <ListingVerificationCard
            href={providerWorkspaceSectionHref(pathnames.workspaceCompany(managed.slug), "verification")}
            roleNote={membershipRole !== null && membershipRole !== "owner" ? t("listingOverview.verificationManagerNote") : undefined}
            status={managed.verificationStatus}
          />
          {membershipRole === "owner" && (
            <ListingOwnerControls
              everPublished={managed.publishedAt !== undefined}
              name={managed.displayName}
              onArchive={() => archive({ companyId: managed._id })}
              onDelete={() => deleteDraft({ companyId: managed._id })}
              onUnpublish={() => unpublish({ companyId: managed._id })}
              status={managed.profileStatus}
            />
          )}
        </div>
      </div>

    </div>
  );
}
