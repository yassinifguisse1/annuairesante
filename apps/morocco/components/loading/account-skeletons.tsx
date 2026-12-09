import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton, TableSkeleton } from "@/components/loading/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { resolveProviderEditorSection } from "@/domain/account-navigation";

function WorkspaceHeadingSkeleton({ eyebrow = false }: { eyebrow?: boolean }) {
  return <HeadingSkeleton className="border-s-4 border-[#c5ded5] py-1 ps-4 sm:ps-5" eyebrow={eyebrow} />;
}

export function ProviderOverviewSkeleton({ company = false }: { company?: boolean }) {
  return (
    <LoadingRegion className="@container grid w-full gap-5" name={company ? "company-overview" : "professional-overview"}>
      <WorkspaceHeadingSkeleton eyebrow />
      <Card className="flex flex-wrap items-center justify-between gap-5 bg-[#f6faf8] p-5">
        <div className="grid gap-3">
          <Skeleton className="h-6 w-40" /><Skeleton className="h-3.5 w-56" />
        </div>
        <div className="flex flex-wrap gap-2"><Skeleton className="h-10 w-36 rounded-lg" /><Skeleton className="h-10 w-28 rounded-lg" /></div>
      </Card>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-3 sm:gap-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index} className="grid gap-3 p-4">
            <div className="flex items-center gap-2"><Skeleton className="size-8 shrink-0 rounded-lg" /><Skeleton className="h-3.5 w-20" /></div>
            <Skeleton className="h-7 w-10" /><Skeleton className="h-3 w-32" />
          </Card>
        ))}
      </div>
      <div className="grid min-w-0 items-start gap-5 @3xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <Card className="grid gap-4 p-5">
            <Skeleton className="h-5 w-44" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-20 w-full rounded-xl bg-[#edf3f0]" /><Skeleton className="h-20 w-full rounded-xl bg-[#edf3f0]" />
            </div>
          </Card>
          <Card className="grid gap-5 p-5">
            <Skeleton className="h-5 w-36" />
            <div className="flex h-28 items-end justify-around gap-3 border-b border-[#e3ece8] px-3">
              {["h-10", "h-16", "h-14", "h-22", "h-18", "h-24"].map((height) => (
                <Skeleton className={`w-8 rounded-b-none bg-[#d8e8e1] ${height}`} key={height} />
              ))}
            </div>
          </Card>
        </div>
        <div className="grid gap-5">
          <Card className="grid gap-4 p-5">
            <Skeleton className="h-5 w-36" /><Skeleton className="h-2 w-full rounded-full" />
            {Array.from({ length: company ? 4 : 6 }, (_, index) => (
              <div className="flex items-center gap-3" key={index}>
                <Skeleton className="size-6 rounded-full" />
                <div className="grid gap-1.5"><Skeleton className="h-3 w-28" /><Skeleton className="h-2.5 w-36" /></div>
              </div>
            ))}
          </Card>
          <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
            <Skeleton className="h-4 w-28" /><Skeleton className="h-7 w-24 rounded-full" />
          </Card>
        </div>
      </div>
    </LoadingRegion>
  );
}

export function VerificationPanelSkeleton() {
  return (
    <LoadingRegion name="provider-verification-panel">
      <Card className="grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><Skeleton className="size-10 rounded-xl" /><Skeleton className="h-5 w-44" /></div>
          <Skeleton className="h-7 w-28 rounded-full" />
        </div>
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-3 border-t border-[#e4ede8] pt-4 sm:grid-cols-2">
          <Skeleton className="h-24 w-full rounded-xl bg-[#edf3f0]" />
          <Skeleton className="h-24 w-full rounded-xl bg-[#edf3f0]" />
        </div>
      </Card>
    </LoadingRegion>
  );
}

export function ProviderVerificationSkeleton() {
  return (
    <div className="grid w-full gap-5">
      <div aria-hidden="true" className="grid gap-5">
        <WorkspaceHeadingSkeleton eyebrow />
        <Card className="flex flex-wrap items-center gap-4 border-transparent bg-[#173d39] p-5">
          <Skeleton className="size-11 rounded-xl bg-white/15" />
          <div className="grid flex-1 gap-2"><Skeleton className="h-5 w-44 bg-white/20" /><Skeleton className="h-3.5 w-72 bg-white/15" /></div>
          <Skeleton className="h-7 w-28 rounded-full bg-white/15" />
        </Card>
      </div>
      <VerificationPanelSkeleton />
    </div>
  );
}

export function CompanyMembersSkeleton() {
  return (
    <LoadingRegion className="grid gap-5" name="company-members">
      <WorkspaceHeadingSkeleton eyebrow />
      <Card className="divide-y divide-[#e4ede8]">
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
      </Card>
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
      <div className="grid gap-2 border-s-4 border-[#c5ded5] py-1 ps-4 sm:ps-5">
        <HeadingSkeleton title="w-36" />
        <Skeleton className="h-4 w-56 sm:hidden" />
      </div>
      {provider ? (
        <>
          <div className="grid max-w-5xl gap-1 rounded-2xl border border-[#dce6e3] bg-[#edf3f1] p-1.5 sm:grid-flow-col sm:auto-cols-fr">
            <Skeleton className="h-11 w-full rounded-xl" /><Skeleton className="h-11 w-full rounded-xl bg-white" />
          </div>
          <ProviderEditorSkeleton provider={provider} section={section} />
        </>
      ) : (
        <div className="grid max-w-5xl items-start gap-4 min-[1200px]:grid-cols-[minmax(15rem,0.85fr)_minmax(0,1.6fr)]">
          <Card className="overflow-hidden">
            <CardHeader className="gap-3 bg-linear-to-br from-[#e7f5f1] to-[#f8faf8] pb-5">
              <Skeleton className="size-14 rounded-2xl" />
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </CardHeader>
            <CardContent className="grid gap-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-40" /></CardContent>
          </Card>
          <Card className="grid gap-5 p-5 sm:p-6">
            <Skeleton className="h-5 w-32" />
            <FieldSkeleton /><FieldSkeleton />
            <Skeleton className="h-3.5 w-64" />
            <div className="border-t border-[#e4ede8] pt-4"><Skeleton className="ms-auto h-11 w-full rounded-full sm:w-32" /></div>
          </Card>
        </div>
      )}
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
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#dce6e3] bg-white p-1.5">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton className={index === 1 ? "h-10 w-32 rounded-lg" : "h-10 w-20 rounded-lg"} key={index} />
        ))}
      </div>
      <Card className="grid gap-4 p-4 sm:p-6">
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
              <div className="grid grid-cols-3 gap-2 rounded-full bg-[#edf3f1] p-1">
                <Skeleton className="h-9 w-full rounded-full" /><Skeleton className="h-9 w-full rounded-full" /><Skeleton className="h-9 w-full rounded-full" />
              </div>
              <FieldSkeleton /><FieldSkeleton control="h-28" />
              <Skeleton className="h-11 w-full rounded-full" />
            </>
          )}
      </Card>
    </div>
  );
}

export function OnboardingSkeleton({ form = false }: { form?: boolean }) {
  return (
    <LoadingRegion className={form ? "mx-auto grid max-w-[34rem] gap-5" : "mx-auto grid max-w-[52rem] gap-6"} name={form ? "provider-onboarding-form" : "provider-onboarding"}>
      {form ? (
        <>
          <Skeleton className="h-4 w-28" />
          <Card className="grid gap-4 p-6">
            <HeadingSkeleton title="w-56" />
            <FieldSkeleton /><FieldSkeleton />
            <Skeleton className="h-3 w-56" /><Skeleton className="h-11 w-full rounded-full" />
          </Card>
        </>
      ) : (
        <>
          <HeadingSkeleton eyebrow title="w-72" />
          <div className="grid gap-4 min-[720px]:grid-cols-2">
            {[0, 1].map((index) => (
              <Card className="grid gap-3 p-6" key={index}>
                <Skeleton className="h-6 w-44" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="mt-2 h-11 w-28 rounded-full" />
              </Card>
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
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5" key={index}>
          <div className="flex items-start gap-3">
            <Skeleton className="size-10 rounded-lg" />
            <div className="grid gap-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3.5 w-28" /></div>
          </div>
          <Skeleton className="h-7 w-24 rounded-full" />
        </Card>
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
      <Card className="grid gap-4 p-5">
        <Skeleton className="h-5 w-36" /><Skeleton className="h-4 w-72" />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_auto] xl:items-end">
          <FieldSkeleton /><FieldSkeleton /><Skeleton className="h-11 w-32 rounded-full" />
        </div>
      </Card>
      <div className="grid gap-4"><Skeleton className="h-5 w-36" /><ClaimRequestCards /></div>
    </LoadingRegion>
  );
}
