import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

// shadcn/ui Badge with an outline suited to inline account status.
export function Badge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="badge"
      className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs leading-none font-medium", className)}
      {...props}
    />
  );
}
