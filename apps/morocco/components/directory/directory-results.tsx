"use client";

import type { ReactNode } from "react";

import { useDirectoryView } from "@/components/directory/use-directory-view";
import { cn } from "@/lib/utils";

export const DIRECTORY_GRID_CLASS =
  "m-0 grid list-none grid-cols-1 items-stretch gap-3.5 p-0 min-[720px]:grid-cols-2 min-[720px]:gap-4 min-[1280px]:grid-cols-3";

export type DirectoryResultsProps = {
  list: ReactNode;
  grid: ReactNode;
};

export function DirectoryResults({ list, grid }: DirectoryResultsProps) {
  const [view] = useDirectoryView();

  return (
    <div
      className={cn(
        "min-w-0",
        "motion-safe:transition-opacity motion-safe:duration-150",
      )}
    >
      {view === "grid" ? grid : list}
    </div>
  );
}
