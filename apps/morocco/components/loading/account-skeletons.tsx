import type { ReactNode } from "react";

import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton, SkeletonCard, TableSkeleton } from "@/components/loading/skeleton";
import { CardContent, CardHeader } from "@/components/ui/card";
import { resolveProviderEditorSection } from "@/domain/account-navigation";
import { cn } from "@/lib/utils";

function WorkspaceHeadingSkeleton({ eyebrow = false }: { eyebrow?: boolean }) {
  return <HeadingSkeleton className="border-s-4 border-neutral-200 py-1 ps-4 sm:ps-5" eyebrow={eyebrow} />;
}

export function ProviderOverviewSkeleton({ company = false }: { company?: boolean }) {
  return (
    <LoadingRegion className="@container grid w-full gap-5" name={company ? "company-overview" : "professional-overview"}>
      <WorkspaceHeadingSkeleton eyebrow />
      <SkeletonCard className="flex flex-wrap items-center justify-between gap-5 bg-neutral-50 p-5">
        <div className="grid gap-3">
          <Skeleton className="h-6 w-40" /><Skeleton className="h-3.5 w-56" />
        </div>
        <div className="flex flex-wrap gap-2"><Skeleton className="h-10 w-36 rounded-lg" /><Skeleton className="h-10 w-28 rounded-lg" /></div>
      </SkeletonCard>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-3 sm:gap-4">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonCard key={index} className="grid gap-3 p-4">
            <div className="flex items-center gap-2"><Skeleton className="size-8 shrink-0 rounded-lg" /><Skeleton className="h-3.5 w-20" /></div>
            <Skeleton className="h-7 w-10" /><Skeleton className="h-3 w-32" />
          </SkeletonCard>
        ))}
      </div>
      <div className="grid min-w-0 items-start gap-5 @3xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <SkeletonCard className="grid gap-4 p-5">
            <Skeleton className="h-5 w-44" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-20 w-full rounded-xl" />
            </div>
          </SkeletonCard>
          <SkeletonCard className="grid gap-5 p-5">
            <Skeleton className="h-5 w-36" />
            <div className="flex h-28 items-end justify-around gap-3 border-b border-neutral-200 px-3">
              {["h-10", "h-16", "h-14", "h-22", "h-18", "h-24"].map((height) => (
                <Skeleton className={`w-8 rounded-b-none ${height}`} key={height} />
              ))}
            </div>
          </SkeletonCard>
        </div>
        <div className="grid gap-5">
          <SkeletonCard className="grid gap-4 p-5">
            <Skeleton className="h-5 w-36" /><Skeleton className="h-2 w-full rounded-full" />
            {Array.from({ length: company ? 4 : 6 }, (_, index) => (
              <div className="flex items-center gap-3" key={index}>
                <Skeleton className="size-6 rounded-full" />
                <div className="grid gap-1.5"><Skeleton className="h-3 w-28" /><Skeleton className="h-2.5 w-36" /></div>
              </div>
            ))}
          </SkeletonCard>
          <SkeletonCard className="flex flex-wrap items-center justify-between gap-3 p-5">
            <Skeleton className="h-4 w-28" /><Skeleton className="h-7 w-24 rounded-full" />
          </SkeletonCard>
        </div>
      </div>
    </LoadingRegion>
  );
}

export function VerificationPanelSkeleton() {
  return (
    <LoadingRegion name="provider-verification-panel">
      <SkeletonCard className="grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><Skeleton className="size-10 rounded-xl" /><Skeleton className="h-5 w-44" /></div>
          <Skeleton className="h-7 w-28 rounded-full" />
        </div>
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-3 border-t border-neutral-200 pt-4 sm:grid-cols-2">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </SkeletonCard>
    </LoadingRegion>
  );
}

export function ProviderVerificationSkeleton() {
  return (
    <div className="grid w-full gap-5">
      <div aria-hidden="true" className="grid gap-5">
        <WorkspaceHeadingSkeleton eyebrow />
        <SkeletonCard className="flex flex-wrap items-center gap-4 bg-neutral-50 p-5">
          <Skeleton className="size-11 rounded-xl" />
          <div className="grid flex-1 gap-2"><Skeleton className="h-5 w-44" /><Skeleton className="h-3.5 w-72" /></div>
          <Skeleton className="h-7 w-28 rounded-full" />
        </SkeletonCard>
      </div>
      <VerificationPanelSkeleton />
    </div>
  );
}

export function CompanyMembersSkeleton() {
  return (
    <LoadingRegion className="grid gap-5" name="company-members">
      <WorkspaceHeadingSkeleton eyebrow />
      <SkeletonCard className="divide-y divide-neutral-200">
        {[0, 1, 2].map((index) => (
          <div className="@container px-4 py-4 sm:px-5" key={index}>
            <div className="grid gap-4 @2xl:grid-cols-[minmax(9rem,1fr)_minmax(0,2fr)]">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 shrink-0 rounded-xl" />
                <div className="grid gap-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div>
              </div>
              <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <FieldSkeleton /><FieldSkeleton /><Skeleton className="h-11 w-24 rounded-lg" />
              </div>
            </div>
          </div>
        ))}
      </SkeletonCard>
    </LoadingRegion>
  );
}

export function AccountSettingsSkeleton({ provider, section }: {
  provider?: "company" | "professional" | undefined;
  section?: string | null | undefined;
}) {
  return (
    <LoadingRegion className="grid w-full gap-5 sm:gap-6" name={provider ? `${provider}-settings` : "account-settings"}>
      {provider && <Skeleton className="h-7 w-36" />}
      <div className="grid gap-2 border-s-4 border-neutral-200 py-1 ps-4 sm:ps-5">
        <HeadingSkeleton title="w-36" />
        <Skeleton className="h-4 w-56 sm:hidden" />
      </div>
      {provider ? (
        <>
          <div className="grid max-w-5xl gap-1 rounded-2xl border border-neutral-200 bg-neutral-100 p-1.5 sm:grid-flow-col sm:auto-cols-fr">
            <Skeleton className="h-11 w-full rounded-xl" /><Skeleton className="h-11 w-full rounded-xl bg-white" />
          </div>
          <ProviderEditorSkeleton provider={provider} section={section} />
        </>
      ) : (
        <PersonalAccountBody />
      )}
    </LoadingRegion>
  );
}

function PersonalAccountBody() {
  return (
    <div className="grid max-w-5xl items-start gap-4 min-[1200px]:grid-cols-[minmax(15rem,0.85fr)_minmax(0,1.6fr)]">
      <SkeletonCard className="overflow-hidden">
        <CardHeader className="gap-3 bg-neutral-50 pb-5">
          <Skeleton className="size-14 rounded-2xl" />
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </CardHeader>
        <CardContent className="grid gap-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-40" /></CardContent>
      </SkeletonCard>
      <SkeletonCard className="grid gap-5 p-5 sm:p-6">
        <Skeleton className="h-5 w-32" />
        <FieldSkeleton /><FieldSkeleton />
        <Skeleton className="h-3.5 w-64" />
        <div className="border-t border-neutral-200 pt-4"><Skeleton className="ms-auto h-11 w-full rounded-full sm:w-32" /></div>
      </SkeletonCard>
    </div>
  );
}

/** Profile card and personal details form, shown under an already rendered settings header. */
export function PersonalAccountSkeleton() {
  return <LoadingRegion name="personal-account-settings"><PersonalAccountBody /></LoadingRegion>;
}

/** Matches `DashboardSection`: one card with a title, a description and its content. */
function DashboardSectionSkeleton({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SkeletonCard className="p-5 sm:p-6">
      <Skeleton className={cn("h-6", title)} />
      <Skeleton className="mt-2.5 h-4 w-full max-w-md" />
      <div className="mt-5 grid gap-4">{children}</div>
    </SkeletonCard>
  );
}

/** Affiliations section: add button above the counterpart / status / actions table. */
export function AffiliationsSkeleton() {
  return (
    <LoadingRegion name="provider-affiliations">
      <DashboardSectionSkeleton title="w-44">
        <Skeleton className="ms-auto h-11 w-44 rounded-full" />
        <TableSkeleton columns={[{ width: "52%" }, { width: "24%" }, { width: "24%" }]} rows={3} />
      </DashboardSectionSkeleton>
    </LoadingRegion>
  );
}

/** Practical details section: profile image, registration fields, weekly hours and fee. */
/** One Practical details card (photo or opening hours) while its own query loads. */
export function SettingsCardSkeleton({ name, rows = 3 }: { name: string; rows?: number }) {
  return (
    <LoadingRegion name={name}>
      <DashboardSectionSkeleton title="w-44">
        {Array.from({ length: rows }, (_, index) => <FieldSkeleton key={index} />)}
      </DashboardSectionSkeleton>
    </LoadingRegion>
  );
}

export function PracticalDetailsSkeleton({ registration = true }: { registration?: boolean }) {
  return (
    <LoadingRegion name="provider-practical-details">
      <DashboardSectionSkeleton title="w-52">
        <div className="grid gap-3">
          <Skeleton className="h-3 w-16" />
          <div className="flex flex-wrap items-center gap-4">
            <Skeleton className="size-16 shrink-0 rounded-2xl" />
            <div className="grid gap-2">
              <div className="flex flex-wrap gap-2"><Skeleton className="h-10 w-32 rounded-full" /><Skeleton className="h-10 w-24 rounded-full" /></div>
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
        </div>
        {registration && (
          <div className="grid gap-4 border-t border-neutral-200 pt-4">
            <Skeleton className="h-5 w-40" />
            <div className="grid gap-4 min-[640px]:grid-cols-2"><FieldSkeleton /><FieldSkeleton /></div>
            <Skeleton className="h-10 w-28 rounded-full" />
          </div>
        )}
        <div className="grid gap-3 border-t border-neutral-200 pt-4">
          <Skeleton className="h-5 w-36" />
          {Array.from({ length: 7 }, (_, index) => (
            <div className="grid gap-3 rounded-xl bg-neutral-50 p-3 min-[720px]:grid-cols-[10rem_minmax(0,1fr)] min-[720px]:items-center" key={index}>
              <Skeleton className={index % 2 === 0 ? "h-4 w-20" : "h-4 w-24"} />
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2">
                <Skeleton className="h-11 w-full rounded-xl" /><Skeleton className="h-11 w-full rounded-xl" /><Skeleton className="size-11 rounded-xl" />
              </div>
            </div>
          ))}
          <Skeleton className="h-4 w-44" />
          <div className="grid gap-3 min-[560px]:grid-cols-2"><FieldSkeleton /><FieldSkeleton /></div>
          <Skeleton className="h-11 w-32 rounded-full" />
        </div>
      </DashboardSectionSkeleton>
    </LoadingRegion>
  );
}

const settingsColumns = {
  affiliations: ["38%", "23%", "19%", "20%"],
  branches: ["30%", "28%", "22%", "20%"],
  categories: ["48%", "27%", "25%"],
  contacts: ["25%", "30%", "20%", "25%"],
  coverage: ["36%", "27%", "17%", "20%"],
  equipment: ["45%", "30%", "25%"],
  languages: ["64%", "36%"],
  locations: ["35%", "29%", "16%", "20%"],
  profession: ["43%", "32%", "25%"],
  services: ["55%", "23%", "22%"],
} as const;

export function ProviderEditorLoading({ provider, section }: {
  provider: "company" | "professional";
  section?: string | null;
}) {
  return <LoadingRegion name="provider-settings-editor"><ProviderEditorSkeleton provider={provider} section={section} /></LoadingRegion>;
}

function ProviderEditorSkeleton({ provider, section }: {
  provider: "company" | "professional";
  section?: string | null | undefined;
}) {
  const activeSection = resolveProviderEditorSection(provider, section) ?? "profile";
  const columns = activeSection in settingsColumns ? settingsColumns[activeSection as keyof typeof settingsColumns] : null;
  return (
    <div className="grid gap-4">
      <Skeleton className="h-6 w-48" />
      <div className="flex flex-wrap gap-2 rounded-2xl border border-neutral-200 bg-white p-1.5">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton className={index === 1 ? "h-10 w-32 rounded-lg" : "h-10 w-20 rounded-lg"} key={index} />
        ))}
      </div>
      <SkeletonCard className="grid gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-5 w-48" />
          {columns && <Skeleton className="h-10 w-28 rounded-full" />}
        </div>
        {columns
          ? (
            <>
              <Skeleton className="h-4 w-64" />
              <TableSkeleton columns={columns.map((width) => ({ width }))} rows={3} />
            </>
          )
          : (
            <>
              <Skeleton className="h-4 w-80" />
              <FieldSkeleton />
              <div className="grid grid-cols-3 gap-2 rounded-full bg-neutral-100 p-1">
                <Skeleton className="h-9 w-full rounded-full" /><Skeleton className="h-9 w-full rounded-full" /><Skeleton className="h-9 w-full rounded-full" />
              </div>
              <FieldSkeleton /><FieldSkeleton control="h-28" />
              <Skeleton className="h-11 w-full rounded-full" />
            </>
          )}
      </SkeletonCard>
    </div>
  );
}

export function OnboardingSkeleton({ form = false }: { form?: boolean }) {
  return (
    <LoadingRegion className={form ? "mx-auto grid max-w-[34rem] gap-5" : "mx-auto grid max-w-[52rem] gap-6"} name={form ? "provider-onboarding-form" : "provider-onboarding"}>
      {form ? (
        <>
          <Skeleton className="h-4 w-28" />
          <SkeletonCard className="grid gap-4 p-6">
            <HeadingSkeleton title="w-56" />
            <FieldSkeleton /><FieldSkeleton />
            <Skeleton className="h-3 w-56" /><Skeleton className="h-11 w-full rounded-full" />
          </SkeletonCard>
        </>
      ) : (
        <>
          <HeadingSkeleton eyebrow title="w-72" />
          <div className="grid gap-4 min-[720px]:grid-cols-2">
            {[0, 1].map((index) => (
              <SkeletonCard className="grid gap-3 p-6" key={index}>
                <Skeleton className="h-6 w-44" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="mt-2 h-11 w-28 rounded-full" />
              </SkeletonCard>
            ))}
          </div>
        </>
      )}
    </LoadingRegion>
  );
}

function ClaimRequestCards() {
  return (
    <div className="grid gap-3">
      {[0, 1].map((index) => (
        <SkeletonCard className="flex flex-wrap items-center justify-between gap-4 p-5" key={index}>
          <div className="flex items-start gap-3">
            <Skeleton className="size-10 rounded-lg" />
            <div className="grid gap-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3.5 w-28" /></div>
          </div>
          <Skeleton className="h-7 w-24 rounded-full" />
        </SkeletonCard>
      ))}
    </div>
  );
}

export function ClaimRequestsSkeleton() {
  return <LoadingRegion name="claim-requests"><ClaimRequestCards /></LoadingRegion>;
}

export function ClaimsSkeleton() {
  return (
    <LoadingRegion className="grid w-full gap-7 md:gap-9" name="my-claims">
      <HeadingSkeleton title="w-44" />
      <SkeletonCard className="grid gap-4 p-5">
        <Skeleton className="h-5 w-36" /><Skeleton className="h-4 w-72" />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_auto] xl:items-end">
          <FieldSkeleton /><FieldSkeleton /><Skeleton className="h-11 w-32 rounded-full" />
        </div>
      </SkeletonCard>
      <div className="grid gap-4"><Skeleton className="h-5 w-36" /><ClaimRequestCards /></div>
    </LoadingRegion>
  );
}
