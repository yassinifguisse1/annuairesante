"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useRef, type MouseEvent, type ReactNode } from "react";

export type MobileFiltersProps = {
  children: ReactNode;
  title: string;
  openLabel: string;
  closeLabel: string;
  activeLabel: string;
  activeCount: number;
  desktopBreakpoint?: "standard" | "wide";
};

const RESPONSIVE_VISIBILITY = {
  standard: "min-[1024px]:hidden",
  wide: "min-[1180px]:hidden",
} as const;

export function MobileFilters({
  children,
  title,
  openLabel,
  closeLabel,
  activeLabel,
  activeCount,
  desktopBreakpoint = "standard",
}: MobileFiltersProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  function closeFromBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      dialogRef.current?.close();
    }
  }

  return (
    <div className={RESPONSIVE_VISIBILITY[desktopBreakpoint]}>
      <button
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#142d3224] bg-white px-4 text-sm font-bold text-[#142d32] shadow-sm transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
        data-mobile-filter-trigger=""
        onClick={() => dialogRef.current?.showModal()}
        type="button"
      >
        <SlidersHorizontal aria-hidden="true" size={18} />
        {openLabel}
        {activeCount > 0 ? (
          <span className="grid size-6 place-items-center rounded-full bg-[#087f78] text-xs text-white">
            {activeCount}
          </span>
        ) : null}
        <span className="sr-only">{activeLabel}</span>
      </button>

      <dialog
        className="m-0 h-dvh max-h-none w-full max-w-none overscroll-contain border-0 bg-transparent p-0 backdrop:bg-[#142d32]/45 open:grid open:items-end"
        onClick={closeFromBackdrop}
        ref={dialogRef}
        aria-labelledby="mobile-filter-title"
      >
        <div className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[1.6rem] bg-[#fcfcfa] px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-20px_50px_rgba(20,45,50,0.2)]">
          <div className="sticky top-0 z-10 mb-4 flex items-center justify-between gap-4 border-b border-[#142d3214] bg-[#fcfcfa]/95 pb-3 backdrop-blur">
            <div>
              <h2
                className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-lg font-semibold tracking-[-0.03em] text-[#171d1f]"
                id="mobile-filter-title"
              >
                {title}
              </h2>
              <p className="mt-0.5 text-xs text-[#567176]">{activeLabel}</p>
            </div>
            <button
              className="grid size-11 place-items-center rounded-full border border-[#142d3224] bg-white text-[#142d32] transition-colors hover:border-[#087f7859] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
              onClick={() => dialogRef.current?.close()}
              type="button"
              aria-label={closeLabel}
            >
              <X aria-hidden="true" size={20} />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </div>
  );
}
