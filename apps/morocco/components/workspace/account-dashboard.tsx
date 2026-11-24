"use client";

import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Building2,
  ClipboardList,
  HandHeart,
  Plus,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProviderStatusBadge } from "@/components/workspace/provider-status-badge";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { deriveAccountDashboard } from "@/domain/account-activity";
import type { ProviderProfileStatus } from "@/domain/provider-completeness";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

export type AccountDashboardActivity = {
  type: "professional" | "company";
  membershipId: string;
  slug: string;
  displayName: string;
  profileStatus: ProviderProfileStatus;
  role: string;
};

export type AccountDashboardUser = {
  displayName: string;
  email: string;
};

export type AccountDashboardContext = {
  hasAdminAccess: boolean;
  providerActivityCount: number;
};

const discoverCards = [
  {
    label: "findProfessional",
    href: pathnames.professionalsHub,
    icon: Stethoscope,
    accent: "bg-[#e5f4ee] text-[#0d695e]",
  },
  {
    label: "findCompany",
    href: pathnames.companiesHub,
    icon: Building2,
    accent: "bg-[#eaf0fa] text-[#375784]",
  },
  {
    label: "findEquipment",
    href: pathnames.equipmentHub,
    icon: BedDouble,
    accent: "bg-[#fff0dc] text-[#85521e]",
  },
  {
    label: "findHomeCare",
    href: pathnames.homeCareHub,
    icon: HandHeart,
    accent: "bg-[#f8ebeb] text-[#8a494b]",
  },
] as const;

const focusClassName =
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#09645f]";
const textLinkClassName = cn(
  "inline-flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-semibold text-[#09645f] underline-offset-4 hover:underline",
  focusClassName,
);
const iconTileClassName = "grid size-10 shrink-0 place-items-center rounded-xl";
const sectionTitleClassName =
  "ltr:font-['Figtree_Variable','Avenir_Next',sans-serif] text-xl leading-tight font-semibold text-[#142d32]";

export function AccountDashboard({
  currentUser,
  activities,
  accountContext,
}: {
  currentUser: AccountDashboardUser;
  activities: readonly AccountDashboardActivity[];
  accountContext: AccountDashboardContext;
}) {
  const t = useTranslations("provider");
  const { hasActivities, showAdministration } = deriveAccountDashboard(accountContext);

  return (
    <div className="@container grid w-full min-w-0 gap-5 sm:gap-6">
      <header className="relative isolate overflow-hidden rounded-[1.35rem] bg-[#123236] px-5 py-7 text-white sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -end-24 -top-40 size-[26rem] rounded-full border border-[#a0eadb]/15 bg-[#1d494a]/45 shadow-[0_0_0_2rem_#a0eadb0a,0_0_0_4rem_#a0eadb08]" />
          <div className="absolute -end-12 -top-24 size-64 rounded-full border border-[#a0eadb]/20 bg-[#2b6160]/35" />
        </div>
        <h1 className="max-w-3xl ltr:font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,4vw,3rem)] leading-[1.12] font-semibold wrap-anywhere ltr:tracking-tight">
          {t("hubGreeting", { name: `\u2068${currentUser.displayName}\u2069` })}
        </h1>
        <p className="mt-2 max-w-xl text-pretty text-sm leading-relaxed text-[#d6e9e6] sm:text-base">
          {t("overviewLead")}
        </p>
      </header>

      <div className="grid min-w-0 items-start gap-5 sm:gap-6 @3xl:grid-cols-[minmax(0,1fr)_minmax(17rem,0.6fr)] @3xl:grid-rows-[auto_1fr]">
        <section aria-labelledby="quick-access-title" className="grid gap-3">
          <h2 className={sectionTitleClassName} id="quick-access-title">
            {t("quickAccess")}
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {discoverCards.map(({ label, href, icon: Icon, accent }) => (
              <Link
                className={cn("group flex min-w-0 rounded-2xl", focusClassName)}
                href={href}
                key={label}
              >
                <Card className="flex w-full flex-col justify-between gap-4 p-3.5 transition-colors group-hover:border-[#8bc6ba] group-hover:bg-[#f7fcfa] sm:p-4">
                  <div className="flex items-start justify-between gap-1">
                    <span className={cn(iconTileClassName, accent)}>
                      <Icon aria-hidden="true" size={20} strokeWidth={1.75} />
                    </span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="shrink-0 text-[#3c6b6a] rtl:-scale-x-100"
                      size={16}
                    />
                  </div>
                  <span className="text-sm leading-snug font-semibold wrap-anywhere sm:text-base">
                    {t(label)}
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        <div className="grid min-w-0 gap-3.5 @3xl:row-span-2">
          <section aria-labelledby="account-section-title">
            <Card>
              <CardHeader className="flex items-center gap-2.5">
                <UserRound aria-hidden="true" className="shrink-0 text-[#09645f]" size={18} />
                <CardTitle id="account-section-title">{t("accountSectionEyebrow")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 pb-2">
                <p className="leading-snug font-semibold wrap-anywhere"><bdi>{currentUser.displayName}</bdi></p>
                <p className="text-sm wrap-anywhere text-[#50676b]"><bdi>{currentUser.email}</bdi></p>
                <Badge className="mt-1 border-[#cce8dc] bg-[#edf7f2] text-[#14614e]">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-[#168969]" />
                  {t("accountReady")}
                </Badge>
              </CardContent>
              <CardFooter className="pb-2">
                <Link className={textLinkClassName} href={pathnames.workspaceAccount}>
                  <Settings aria-hidden="true" className="shrink-0" size={16} />
                  {t("accountSettings")}
                </Link>
              </CardFooter>
            </Card>
          </section>

          <section aria-labelledby="claim-title">
            <Card>
              <CardHeader className="flex items-center gap-2.5">
                <ClipboardList aria-hidden="true" className="shrink-0 text-[#09645f]" size={18} />
                <CardTitle id="claim-title">{t("myClaims")}</CardTitle>
              </CardHeader>
              <CardContent className="pt-2 pb-1">
                <CardDescription>{t("claimsOverviewLead")}</CardDescription>
              </CardContent>
              <CardFooter className="pb-2">
                <Link className={textLinkClassName} href={pathnames.workspaceClaims}>
                  {t("viewMyClaims")}
                  <ArrowRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
                </Link>
              </CardFooter>
            </Card>
          </section>

          {showAdministration && (
            <Link
              className={cn("group rounded-2xl", focusClassName)}
              href={pathnames.workspace.admin}
            >
              <Card className="flex min-h-12 items-center gap-2.5 px-5 py-2.5 text-sm font-semibold transition-colors group-hover:border-[#8bc6ba] group-hover:bg-[#f7fcfa]">
                <ShieldCheck aria-hidden="true" className="shrink-0 text-[#09645f]" size={18} />
                {t("openAdministration")}
                <ArrowUpRight aria-hidden="true" className="ms-auto shrink-0 text-[#3c6b6a] rtl:-scale-x-100" size={16} />
              </Card>
            </Link>
          )}
        </div>

        <section aria-labelledby="activities-title">
          <Card>
            <CardHeader>
              <CardTitle className={sectionTitleClassName} id="activities-title">
                {t("myActivities")}
              </CardTitle>
            </CardHeader>
            {hasActivities ? (
              <CardContent className="py-2">
                <ul className="divide-y divide-[#e8eeec]">
                  {activities.map((activity) => (
                    <ActivityRow activity={activity} key={activity.membershipId} />
                  ))}
                </ul>
              </CardContent>
            ) : (
              <CardContent className="pt-2">
                <CardDescription>{t("activityOverviewLead")}</CardDescription>
              </CardContent>
            )}
            <CardFooter className={cn("flex-wrap gap-2", hasActivities && "border-t border-[#e8eeec] pt-4")}>
              <Link
                className={cn(secondaryButtonClassName, "px-3.5")}
                href={{ pathname: pathnames.workspaceOnboarding, query: { type: "professional" } }}
              >
                <Plus aria-hidden="true" className="shrink-0" size={16} />
                {t("addProfessionalActivity")}
              </Link>
              <Link
                className={cn(secondaryButtonClassName, "px-3.5")}
                href={{ pathname: pathnames.workspaceOnboarding, query: { type: "company" } }}
              >
                <Plus aria-hidden="true" className="shrink-0" size={16} />
                {t("addCompanyActivity")}
              </Link>
            </CardFooter>
          </Card>
        </section>
      </div>
    </div>
  );
}

function ActivityRow({ activity }: { activity: AccountDashboardActivity }) {
  const t = useTranslations("provider");
  const isProfessional = activity.type === "professional";
  const Icon = isProfessional ? Stethoscope : Building2;
  const href = isProfessional
    ? pathnames.workspaceProfessional(activity.slug)
    : pathnames.workspaceCompany(activity.slug);

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3">
      <span className={cn(iconTileClassName, "bg-[#edf5f3] text-[#09645f]")}>
        <Icon aria-hidden="true" size={18} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 basis-32 grow">
        <p className="text-sm leading-snug font-semibold wrap-anywhere"><bdi>{activity.displayName}</bdi></p>
        <p className="mt-0.5 text-sm leading-snug text-[#50676b]">
          {t(isProfessional ? "typeProfessional" : "typeCompany")} · {t(`role.${activity.role}` as never)}
        </p>
      </div>
      <ProviderStatusBadge status={activity.profileStatus} />
      <Link className={textLinkClassName} href={href}>
        {t("manage")}
        <span className="sr-only"> <bdi>{activity.displayName}</bdi></span>
        <ArrowUpRight aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={15} />
      </Link>
    </li>
  );
}
