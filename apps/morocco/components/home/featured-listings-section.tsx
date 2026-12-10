import { ArrowRight, Building2, Stethoscope } from "lucide-react";
import type { ReactNode } from "react";

import { AddActivityLink } from "@/components/workspace/add-activity-link";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Columns the grid shows at its widest breakpoint. */
const FULL_ROW = 4;

// Static class maps so Tailwind can see every span it needs.
const TABLET_SPAN = { 1: "", 2: "min-[768px]:col-span-2" } as const;
const DESKTOP_SPAN = {
  1: "min-[1180px]:col-span-1",
  2: "min-[1180px]:col-span-2",
  3: "min-[1180px]:col-span-3",
  4: "min-[1180px]:col-span-4",
} as const;

export type FeaturedListingsCopy = {
  eyebrow: string;
  title: string;
  description: string;
  viewAll: string;
  emptyTitle: string;
  emptyDescription: string;
  joinTitle: string;
  joinDescription: string;
};

export function FeaturedListingsSection({
  id,
  kind,
  copy,
  viewAllHref,
  count,
  children,
}: {
  id: string;
  kind: "professional" | "company";
  copy: FeaturedListingsCopy;
  viewAllHref: string;
  count: number;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  const openSlots = count > 0 && count < FULL_ROW ? FULL_ROW - count : 0;

  return (
    <section
      aria-labelledby={headingId}
      className="scroll-mt-[5.5rem] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3.2vw,2.25rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      id={id}
    >
      <div className="mx-auto max-w-[1800px]">
        <header className="mb-[clamp(1.5rem,3vw,2.25rem)] flex flex-col gap-4 min-[1025px]:flex-row min-[1025px]:items-end min-[1025px]:justify-between min-[1025px]:gap-8">
          <div className="min-w-0">
            <p className="mb-3 inline-flex items-center gap-2 text-[0.8rem] font-[740] tracking-[0.02em] text-[#087f78]">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[#087f78]"
              />
              {copy.eyebrow}
            </p>
            <h2
              className="max-w-[22ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,2.7vw,2.35rem)] leading-[1.12] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]"
              id={headingId}
            >
              {copy.title}
            </h2>
            <p className="mt-3 max-w-[42rem] text-[clamp(0.94rem,1.1vw,1.02rem)] leading-[1.65] text-[#29464b] [text-wrap:pretty]">
              {copy.description}
            </p>
          </div>
          {count > 0 ? (
            <ViewAllLink
              className="hidden min-[1025px]:inline-flex"
              href={viewAllHref}
              label={copy.viewAll}
            />
          ) : null}
        </header>

        {count === 0 ? (
          <EmptyPanel copy={copy} kind={kind} viewAllHref={viewAllHref} />
        ) : (
          <>
            <ul
              aria-label={copy.eyebrow}
              className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[768px]:grid-cols-2 min-[1180px]:grid-cols-4 min-[1180px]:gap-[1.15rem]"
              role="list"
            >
              {children}
              {openSlots > 0 ? (
                <li
                  className={cn(
                    "min-w-0",
                    TABLET_SPAN[count % 2 === 0 ? 2 : 1],
                    DESKTOP_SPAN[openSlots as keyof typeof DESKTOP_SPAN],
                  )}
                >
                  <JoinTile copy={copy} kind={kind} />
                </li>
              ) : null}
            </ul>
            <ViewAllLink
              className="mt-5 flex w-full justify-center rounded-full bg-white shadow-[0_0_0_1px_rgba(20,45,50,0.1)] min-[1025px]:hidden"
              href={viewAllHref}
              label={copy.viewAll}
            />
          </>
        )}
      </div>
    </section>
  );
}

function ViewAllLink({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      className={cn(
        "group/view min-h-11 shrink-0 items-center gap-1.5 px-1 text-[0.88rem] font-[680] text-[#087f78] no-underline transition-colors duration-150 hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]",
        className,
      )}
      href={href}
    >
      {label}
      <ArrowRight
        aria-hidden="true"
        className="transition-transform duration-200 ease-out group-hover/view:translate-x-0.5 rtl:rotate-180 rtl:group-hover/view:-translate-x-0.5 motion-reduce:transition-none"
        size={16}
        strokeWidth={2}
      />
    </Link>
  );
}

function KindIcon({ kind, size }: { kind: "professional" | "company"; size: number }) {
  const Icon = kind === "professional" ? Stethoscope : Building2;
  return <Icon aria-hidden="true" size={size} strokeWidth={1.75} />;
}

function JoinTile({
  kind,
  copy,
}: {
  kind: "professional" | "company";
  copy: FeaturedListingsCopy;
}) {
  return (
    <div className="@container flex h-full min-h-[15rem] rounded-[1.25rem] border border-dashed border-[#087f7840] bg-[linear-gradient(135deg,#f3fbf9_0%,#fbf7f2_100%)] p-5">
      <div className="flex w-full flex-col justify-between gap-5 @[34rem]:flex-row @[34rem]:items-center @[34rem]:gap-8 @[34rem]:px-4">
        <div className="flex flex-col gap-4 @[34rem]:flex-row @[34rem]:items-center @[34rem]:gap-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-[0.9rem] bg-white text-[#087f78] shadow-[0_0_0_1px_rgba(8,127,120,0.12),0_6px_16px_-8px_rgba(8,127,120,0.35)]">
            <KindIcon kind={kind} size={22} />
          </span>
          <div className="min-w-0">
            <h3 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.12rem] leading-snug font-semibold tracking-[-0.03em] text-[#171d1f] [text-wrap:balance]">
              {copy.joinTitle}
            </h3>
            <p className="mt-1.5 max-w-[34rem] text-sm leading-6 text-[#29464b] [text-wrap:pretty]">
              {copy.joinDescription}
            </p>
          </div>
        </div>
        <AddActivityLink className="self-start @[34rem]:self-center" />
      </div>
    </div>
  );
}

function EmptyPanel({
  kind,
  copy,
  viewAllHref,
}: {
  kind: "professional" | "company";
  copy: FeaturedListingsCopy;
  viewAllHref: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-[1.5rem] bg-white px-6 py-10 text-center shadow-[0_0_0_1px_rgba(20,45,50,0.07),0_10px_28px_-16px_rgba(20,45,50,0.14)] min-[768px]:px-10 min-[768px]:py-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,rgba(8,127,120,0.08),transparent_70%)]"
      />
      <span className="relative mx-auto grid size-14 place-items-center rounded-2xl bg-[#eefaf7] text-[#087f78]">
        <KindIcon kind={kind} size={26} />
      </span>
      <h3 className="relative mx-auto mt-5 max-w-[28ch] font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.25rem,1.8vw,1.5rem)] leading-tight font-semibold tracking-[-0.035em] text-[#171d1f] [text-wrap:balance]">
        {copy.emptyTitle}
      </h3>
      <p className="relative mx-auto mt-2.5 max-w-[46ch] text-[0.95rem] leading-relaxed text-[#29464b] [text-wrap:pretty]">
        {copy.emptyDescription}
      </p>
      <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-[0.85rem] font-bold text-[#142d32] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.16)] transition-[background-color,box-shadow,scale] duration-150 hover:bg-[#f5f8f7] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.4)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] active:scale-[0.96] motion-reduce:transition-none"
          href={viewAllHref}
        >
          {copy.viewAll}
          <ArrowRight
            aria-hidden="true"
            className="rtl:rotate-180"
            size={16}
            strokeWidth={2}
          />
        </Link>
        <AddActivityLink />
      </div>
    </div>
  );
}
