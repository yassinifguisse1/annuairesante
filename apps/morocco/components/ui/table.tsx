import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

// shadcn/ui Table primitives, using the Morocco theme and logical alignment.
export function Table({ className, scrollLabel, ...props }: ComponentProps<"table"> & { scrollLabel: string }) {
  return (
    <div aria-label={scrollLabel} className="relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09645f]" role="region" tabIndex={0}>
      <table data-slot="table" className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr data-slot="table-row" className={cn("border-b border-[#dce6e3] transition-colors hover:bg-[#f4f8f7]", className)} {...props} />;
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return <th data-slot="table-head" className={cn("h-12 px-4 align-middle text-start font-semibold text-[#345459]", className)} {...props} />;
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("px-4 py-3 align-middle", className)} {...props} />;
}
