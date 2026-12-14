"use client";

import { Menu, X } from "lucide-react";
import type { ReactNode } from "react";

import { attachNavigationDisclosure } from "@/lib/navigation-disclosure";
import { cn } from "@/lib/utils";

export function MobileSiteMenu({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <details
      className={cn(
        "group/menu col-start-3 justify-self-end",
        className ?? "min-[1440px]:hidden",
      )}
      ref={attachNavigationDisclosure}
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
