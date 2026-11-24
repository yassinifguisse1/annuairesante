"use client";

import { Menu, X } from "lucide-react";
import type { ReactNode } from "react";

export function MobileSiteMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details
      className="group/menu col-start-3 justify-self-end min-[1440px]:hidden"
      onClick={(event) => {
        if (!(event.target instanceof Element) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (event.target.closest("a[href]")) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
      onKeyDown={(event) => {
        const menu = event.currentTarget;
        if (event.key !== "Escape" || !menu.open || !(event.target instanceof Element)) return;
        if (event.target.closest("details") !== menu) return;
        event.preventDefault();
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }}
    >
      <summary
        aria-label={label}
        className="grid size-[46px] cursor-pointer list-none place-items-center rounded-full border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-3 focus-visible:outline-[#087f7875] [&::-webkit-details-marker]:hidden"
      >
        <Menu aria-hidden="true" className="group-open/menu:hidden" size={22} />
        <X aria-hidden="true" className="hidden group-open/menu:block" size={22} />
      </summary>
      <div className="absolute end-3 top-[calc(100%+0.5rem)] max-h-[calc(100dvh-5.75rem)] w-[min(23rem,calc(100%_-_1.5rem))] overflow-y-auto overscroll-contain rounded-[1.25rem] border border-[#142d321c] bg-white p-3 shadow-[0_18px_45px_rgba(35,65,67,0.14)] sm:end-5">
        {children}
      </div>
    </details>
  );
}
