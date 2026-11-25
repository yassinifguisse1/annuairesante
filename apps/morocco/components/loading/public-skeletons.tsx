import type { ReactNode } from "react";

import { FieldSkeleton, HeadingSkeleton, LoadingRegion, Skeleton } from "@/components/loading/skeleton";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const pageGutter = "px-[clamp(0.75rem,2vw,1.8rem)]";
const directorySpacing = "py-[clamp(2rem,5vw,4.5rem)]";
const warmSurface = "border border-[#f1d8cd] bg-[linear-gradient(120deg,#fff0df_0%,#faeeea_48%,#f8edf5_100%)]";

function PublicLoading({ name, children }: { name: string; children: ReactNode }) {
  return <main id="contenu-principal"><LoadingRegion name={name}>{children}</LoadingRegion></main>;
}

function BreadcrumbSkeleton({ depth = 2 }: { depth?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {Array.from({ length: depth }, (_, index) => (
        <Skeleton className={index === 0 ? "h-3 w-12 bg-[#dfdeda]" : "h-3 w-20 bg-[#dfdeda]"} key={index} />
      ))}
    </div>
  );
}

function DirectoryHeroSkeleton({ depth, title }: { depth: number; title: string }) {
  return (
    <div className={cn(pageGutter, "pt-[clamp(1.5rem,3vw,2.5rem)]")}>
      <div className={cn(warmSurface, "mx-auto grid max-w-[1800px] gap-6 rounded-[clamp(1.4rem,3vw,2.25rem)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4.5vw,4.5rem)]")}>
        <BreadcrumbSkeleton depth={depth} />
        <div className="grid gap-3">
          <Skeleton className="h-3.5 w-24 bg-[#dfdeda]" />
          <Skeleton className={cn("h-[clamp(2.15rem,5vw,4.35rem)] bg-[#deded9]", title)} />
          <Skeleton className="mt-2 h-4 w-[44rem] bg-[#e7e1dd]" />
          <Skeleton className="h-4 w-80 bg-[#e7e1dd]" />
        </div>
      </div>
    </div>
  );
}

function ListingCards({ company = false, count = 3, className }: { company?: boolean; count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4 min-[720px]:grid-cols-2 min-[1180px]:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, index) => (
        <Card className="grid gap-4 rounded-[1.2rem] p-5" key={index}>
          <div className="flex items-start gap-3">
            <Skeleton className="size-12 shrink-0 rounded-2xl" />
            <div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-3.5 w-24" /></div>
          </div>
          <Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-3/4" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-20 rounded-full" /><Skeleton className="h-6 w-16 rounded-full" />
            {company && <Skeleton className="h-6 w-20 rounded-full" />}
          </div>
          <Skeleton className="h-10 w-32 rounded-full" />
        </Card>
      ))}
    </div>
  );
}

const directories = {
  professionals: { depth: 2, title: "w-[34rem]", fields: 5, company: false },
  specialty: { depth: 3, title: "w-[29rem]", fields: 5, company: false },
  "specialty-city": { depth: 4, title: "w-[38rem]", fields: 5, company: false },
  companies: { depth: 2, title: "w-[25rem]", fields: 5, company: true },
  equipment: { depth: 3, title: "w-[29rem]", fields: 5, company: true },
  "equipment-city": { depth: 4, title: "w-[38rem]", fields: 5, company: true },
} as const;

export function DirectorySkeleton({ page }: { page: keyof typeof directories }) {
  const { depth, title, fields, company } = directories[page];
  return (
    <PublicLoading name={`public-${page}`}>
      <DirectoryHeroSkeleton depth={depth} title={title} />
      <div className={cn(pageGutter, directorySpacing)}>
        <div className="mx-auto grid max-w-[1500px] items-start gap-5 min-[1024px]:grid-cols-[18rem_minmax(0,1fr)]">
          <Card className="p-4 min-[1024px]:hidden"><Skeleton className="h-9 w-32" /></Card>
          <Card className="hidden gap-4 p-5 min-[1024px]:grid">
            <Skeleton className="h-5 w-28" />
            {Array.from({ length: fields }, (_, index) => <FieldSkeleton key={index} />)}
            <Skeleton className="h-11 w-full rounded-full" />
          </Card>
          <div className="grid min-w-0 gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-5 w-36" /><Skeleton className="h-4 w-24" />
            </div>
            <ListingCards className="min-[1180px]:grid-cols-2 min-[1280px]:grid-cols-3" company={company} count={6} />
          </div>
        </div>
      </div>
    </PublicLoading>
  );
}

export function CatalogSkeleton({ page }: { page: "equipment-catalog" | "home-care-catalog" | "cities-catalog" }) {
  return (
    <PublicLoading name={`public-${page}`}>
      <DirectoryHeroSkeleton depth={2} title={page === "cities-catalog" ? "w-72" : "w-[30rem]"} />
      <div className={cn(pageGutter, directorySpacing)}>
        <div className="mx-auto grid max-w-[1200px] gap-5">
          <Skeleton className="h-7 w-52" />
          <div className="grid gap-3 sm:grid-cols-2 min-[1024px]:grid-cols-3">
            {Array.from({ length: page === "cities-catalog" ? 12 : 9 }, (_, index) => (
              <Card className="flex min-h-16 items-center justify-between gap-3 px-5 py-3" key={index}>
                <Skeleton className={index % 2 === 0 ? "h-4 w-40" : "h-4 w-28"} /><Skeleton className="size-4" />
              </Card>
            ))}
          </div>
        </div>
      </div>
    </PublicLoading>
  );
}

export function DiscoverySkeleton({ page }: { page: "city" | "home-care-service" | "home-care-service-city" }) {
  return (
    <PublicLoading name={`public-${page}`}>
      <DirectoryHeroSkeleton depth={page === "home-care-service-city" ? 4 : 3} title={page === "city" ? "w-72" : "w-[35rem]"} />
      <div className={cn(pageGutter, directorySpacing, "mx-auto grid max-w-[1500px] gap-12")}>
        <div className="grid gap-5"><Skeleton className="h-7 w-48" /><ListingCards /></div>
        <div className="grid gap-5"><Skeleton className="h-7 w-36" /><ListingCards company /></div>
      </div>
    </PublicLoading>
  );
}

export function PublicProfileSkeleton({ company = false }: { company?: boolean }) {
  return (
    <PublicLoading name={company ? "public-company-profile" : "public-professional-profile"}>
      <div className={cn(pageGutter, "mx-auto max-w-[1800px] pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]")}>
        <BreadcrumbSkeleton depth={3} />
        <div className={cn(warmSurface, "mt-6 grid gap-4 rounded-[1.75rem] px-[clamp(1.25rem,4vw,3.25rem)] py-[clamp(1.75rem,4vw,3.5rem)]")}>
          <div className="flex flex-wrap gap-2"><Skeleton className="h-8 w-32 rounded-full bg-white/65" /><Skeleton className="h-8 w-28 rounded-full bg-white/65" /></div>
          <Skeleton className="h-[clamp(2.25rem,5vw,4.25rem)] w-[31rem] bg-[#deded9]" />
          <Skeleton className="h-4 w-[42rem] bg-[#e7e1dd]" />
          {!company && <Skeleton className="mt-1 h-4 w-52 bg-[#e7e1dd]" />}
        </div>
        <div className="mt-8 grid items-start gap-8 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)]">
          <div className="grid gap-6">
            <Card className="grid gap-4 p-5"><Skeleton className="h-6 w-36" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /></Card>
            <Card className="grid gap-4 p-5">
              <Skeleton className="h-6 w-44" />
              {company ? (
                <div className="grid gap-2 sm:grid-cols-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
              ) : (
                <div className="flex flex-wrap gap-2"><Skeleton className="h-8 w-28 rounded-full" /><Skeleton className="h-8 w-24 rounded-full" /></div>
              )}
            </Card>
          </div>
          <div className="grid gap-6">
            <Card className="grid gap-4 p-5"><Skeleton className="h-6 w-36" /><Skeleton className="h-10 w-full" /><Skeleton className="h-11 w-full rounded-full" /></Card>
            <Card className="grid gap-3 p-5"><Skeleton className="h-5 w-24" /><Skeleton className="h-4 w-52" /></Card>
          </div>
        </div>
      </div>
    </PublicLoading>
  );
}

function GuideCards() {
  return (
    <div className="grid gap-5 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
      {[0, 1, 2].map((index) => (
        <Card className="overflow-hidden" key={index}>
          <Skeleton className="aspect-[16/9] w-full rounded-none bg-[#e6eeeb]" />
          <div className="grid gap-3 p-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-3/4" /></div>
        </Card>
      ))}
    </div>
  );
}

export function GuidesSkeleton({ showFeatured }: { showFeatured: boolean }) {
  return (
    <PublicLoading name="public-guides">
      <DirectoryHeroSkeleton depth={2} title="w-[27rem]" />
      <div className={cn(pageGutter, directorySpacing, "mx-auto grid max-w-[1500px] gap-12")}>
        {showFeatured && (
          <Card className="grid overflow-hidden rounded-[1.75rem] min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
            <Skeleton className="aspect-[16/9] h-full min-h-56 w-full rounded-none bg-[#e6eeeb]" />
            <div className="grid content-center gap-4 p-6 sm:p-9"><Skeleton className="h-4 w-32" /><Skeleton className="h-7 w-64" /><Skeleton className="h-4 w-full" /><Skeleton className="h-10 w-28 rounded-full" /></div>
          </Card>
        )}
        <div className="grid gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3"><Skeleton className="h-7 w-48" /><FieldSkeleton className="w-72" /></div>
          <div className="flex flex-wrap gap-2"><Skeleton className="h-8 w-24 rounded-full" /><Skeleton className="h-8 w-28 rounded-full" /><Skeleton className="h-8 w-20 rounded-full" /></div>
          <GuideCards />
        </div>
      </div>
    </PublicLoading>
  );
}

export function GuideArticleSkeleton() {
  return (
    <PublicLoading name="public-guide-article">
      <div className={cn(pageGutter, "mx-auto max-w-[1280px] pt-[clamp(1.75rem,4vw,3.5rem)]")}>
        <BreadcrumbSkeleton depth={3} />
        <div className="mx-auto mt-[clamp(2rem,5vw,4.5rem)] grid max-w-[920px] justify-items-center gap-4">
          <Skeleton className="h-3 w-24" /><Skeleton className="h-[clamp(2.25rem,5.5vw,5rem)] w-[80%]" /><Skeleton className="h-5 w-[66%]" />
          <div className="flex flex-wrap justify-center gap-4"><Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-24" /></div>
        </div>
        <Skeleton className="mt-[clamp(2rem,5vw,4rem)] aspect-[16/9] max-h-[680px] w-full rounded-[clamp(1.25rem,3vw,2rem)] bg-[#e6eeeb]" />
      </div>
      <div className={cn(pageGutter, "mx-auto grid max-w-[1180px] gap-7 py-[clamp(2.5rem,6vw,5rem)] min-[1024px]:grid-cols-[14rem_minmax(0,47rem)] min-[1024px]:gap-12")}>
        <Card className="grid content-start gap-3 self-start p-4"><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-24" /></Card>
        <div className="grid content-start gap-4"><Skeleton className="h-7 w-52" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /></div>
      </div>
    </PublicLoading>
  );
}

export function AuthorSkeleton() {
  return (
    <PublicLoading name="public-author">
      <div className={cn(pageGutter, "mx-auto max-w-[1500px] pt-[clamp(1.75rem,4vw,3.5rem)] pb-12")}>
        <BreadcrumbSkeleton depth={3} />
        <div className={cn(warmSurface, "mt-8 grid items-center gap-7 rounded-[clamp(1.4rem,3vw,2.25rem)] p-[clamp(1.25rem,5vw,4rem)] min-[760px]:grid-cols-[13rem_minmax(0,1fr)]")}>
          <Skeleton className="aspect-square w-full rounded-[2rem] bg-white/65" />
          <div className="grid gap-4">
            <Skeleton className="h-3 w-24 bg-[#dfdeda]" /><Skeleton className="h-12 w-[24rem] bg-[#deded9]" /><Skeleton className="h-4 w-36 bg-[#e7e1dd]" />
            <Skeleton className="h-4 w-[38rem] bg-[#e7e1dd]" />
            <div className="flex flex-wrap gap-2"><Skeleton className="h-7 w-24 rounded-full bg-white/65" /><Skeleton className="h-7 w-28 rounded-full bg-white/65" /></div>
          </div>
        </div>
        <div className="mt-[clamp(2.75rem,6vw,5rem)] grid gap-5"><Skeleton className="h-8 w-60" /><Skeleton className="h-4 w-96" /><GuideCards /></div>
      </div>
    </PublicLoading>
  );
}

export function SearchSkeleton() {
  return (
    <PublicLoading name="public-search">
      <div className={cn(pageGutter, "mx-auto grid max-w-[1800px] gap-5 pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3.25rem,6vw,5.5rem)]")}>
        <BreadcrumbSkeleton /><HeadingSkeleton title="w-44" />
      </div>
    </PublicLoading>
  );
}

export function HomeSkeleton() {
  return (
    <PublicLoading name="public-home">
      <div className={cn(pageGutter, "pt-[clamp(0.55rem,2vw,1.8rem)] pb-12")}>
        <div className="mx-auto grid max-w-[1800px] items-center gap-8 overflow-hidden rounded-[2rem] border border-[#9a6a5e17] bg-[linear-gradient(145deg,#fff1df_0%,#f5e7e4_48%,#f3e4f2_100%)] p-[clamp(1.5rem,3.4vw,3.25rem)] min-[1025px]:min-h-[46rem] min-[1025px]:grid-cols-[minmax(0,1.08fr)_minmax(24rem,0.92fr)]">
          <div className="grid min-w-0 gap-5">
            <Skeleton className="h-7 w-44 rounded-full bg-white/65" />
            <Skeleton className="h-[clamp(2.5rem,6vw,5.25rem)] w-full bg-[#deded9]" />
            <Skeleton className="h-[clamp(2.5rem,6vw,5.25rem)] w-3/4 bg-[#deded9]" />
            <Skeleton className="h-4 w-4/5 bg-[#e7e1dd]" /><Skeleton className="h-4 w-3/5 bg-[#e7e1dd]" />
            <div className="flex flex-wrap gap-3"><Skeleton className="h-11 w-44 rounded-full bg-white/65" /><Skeleton className="h-11 w-36 rounded-full bg-white/65" /></div>
          </div>
          <div className="mx-auto grid aspect-square w-full max-w-[33rem] place-items-center rounded-full border border-white/70 bg-white/25">
            <Skeleton className="aspect-[4/5] w-[62%] rounded-[2rem] bg-white/35" />
          </div>
        </div>
      </div>
      <div className={cn(pageGutter, "mx-auto grid max-w-[1500px] gap-4 pb-12")}>
        <Skeleton className="h-7 w-56" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 min-[1180px]:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => <Skeleton className="h-24 w-full rounded-2xl" key={index} />)}
        </div>
      </div>
    </PublicLoading>
  );
}
