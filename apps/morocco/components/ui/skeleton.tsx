import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

// shadcn/ui Skeleton. The app theme defines no shadcn color tokens, so the
// placeholder uses the neutral base color from components.json instead of
// `bg-accent`: loading states stay colorless.
function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-neutral-200/70 motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

export { Skeleton };
